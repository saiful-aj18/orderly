'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AdminShell, { AdminPageHeader } from '@/app/admin/AdminShell';
import { Loader2, Minus, Plus, Printer, RotateCcw, Search, Trash2 } from 'lucide-react';
import { getFinalPrice } from '@/lib/pricing';
import { calculateChange, calculateTotals } from '@/lib/order-totals.mjs';

const money = (value) => `৳${Number(value || 0).toLocaleString('en-BD')}`;
const SOURCES = [['pos', 'Counter'], ['facebook', 'Facebook'], ['phone', 'Phone'], ['whatsapp', 'WhatsApp']];
const TYPES = [['dine-in', 'Dine-in'], ['takeaway', 'Takeaway'], ['delivery', 'Delivery']];
const METHODS = [['cash', 'Cash'], ['card', 'Card'], ['mobile_banking', 'bKash / Nagad'], ['other', 'Other']];
const sellable = (product) => product.isAvailable !== false && product.inStock !== false;
const inputClass = 'mt-1 w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-orange-400';

export default function PosPage() {
  const [products, setProducts] = useState([]);
  const [settings, setSettings] = useState({ deliveryFee: 0, freeDeliveryAbove: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [cart, setCart] = useState({}); // productId -> quantity
  const [source, setSource] = useState('pos');
  const [orderType, setOrderType] = useState('dine-in');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [customer, setCustomer] = useState({ name: '', phone: '', address: '', notes: '' });
  const [tableNumber, setTableNumber] = useState('');
  const [discount, setDiscount] = useState('');
  const [tendered, setTendered] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [placed, setPlaced] = useState(null);
  const idempotencyRef = useRef(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/products', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
      fetch('/api/admin/settings', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([menu, config]) => {
        if (!active) return;
        if (menu?.mode === 'database') setProducts(menu.products || []);
        if (menu && menu.mode !== 'database') setError('The database is not connected, so the POS has no real products.');
        if (config?.settings) setSettings(config.settings);
      })
      .catch(() => active && setError('Could not load the menu.'))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  const categories = useMemo(() => ['All', ...new Set(products.map((p) => p.category).filter(Boolean))], [products]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter((p) => (category === 'All' || p.category === category) && (!term || p.name.toLowerCase().includes(term)));
  }, [products, search, category]);

  const lines = useMemo(
    () => Object.entries(cart).map(([id, quantity]) => {
      const product = products.find((p) => p._id === id);
      return product ? { id, product, quantity, price: getFinalPrice(product) } : null;
    }).filter(Boolean),
    [cart, products]
  );

  // Preview only. The server calculates the real total again from the database.
  const totals = useMemo(
    () => calculateTotals({ items: lines, orderType, discount: Number(discount) || 0, settings }),
    [lines, orderType, discount, settings]
  );
  const change = paymentMethod === 'cash' && tendered !== '' ? calculateChange(totals.total, Number(tendered)) : null;

  const add = useCallback((product) => {
    if (!sellable(product)) return;
    setCart((c) => ({ ...c, [product._id]: Math.min(99, (c[product._id] || 0) + 1) }));
  }, []);

  function setQuantity(id, quantity) {
    setCart((c) => {
      const next = { ...c };
      if (quantity < 1) delete next[id];
      else next[id] = Math.min(99, quantity);
      return next;
    });
  }

  function resetSale() {
    setCart({}); setCustomer({ name: '', phone: '', address: '', notes: '' });
    setTableNumber(''); setDiscount(''); setTendered(''); setError(''); setPlaced(null); setSource('pos');
    idempotencyRef.current = null;
  }

  async function placeOrder() {
    setError('');
    if (lines.length === 0) return setError('Add at least one item.');
    if (orderType === 'delivery' && (customer.name.trim().length < 2 || customer.phone.trim().length < 7 || customer.address.trim().length < 5)) {
      return setError('Delivery orders need the customer name, phone and address.');
    }
    if (paymentMethod === 'cash' && tendered !== '' && !calculateChange(totals.total, Number(tendered)).ok) {
      return setError('The cash received is less than the total.');
    }

    // Same sale + same details = same key, so a double click cannot create two orders.
    const signature = JSON.stringify([lines.map((l) => [l.id, l.quantity]), source, orderType, paymentMethod, customer, tableNumber, discount, tendered]);
    if (!idempotencyRef.current || idempotencyRef.current.signature !== signature) {
      const key = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      idempotencyRef.current = { signature, key };
    }

    setBusy(true);
    try {
      const response = await fetch('/api/admin/pos/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyRef.current.key },
        body: JSON.stringify({
          items: lines.map((l) => ({ productId: l.id, quantity: l.quantity })),
          source,
          orderType,
          paymentMethod,
          customer,
          tableNumber,
          discount: discount === '' ? 0 : Number(discount),
          ...(paymentMethod === 'cash' && tendered !== '' ? { amountTendered: Number(tendered) } : {}),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Could not place the order.');
      setPlaced(data);
      idempotencyRef.current = null;
      // Refresh stock levels on the tiles.
      fetch('/api/products', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((menu) => menu?.products && setProducts(menu.products)).catch(() => {});
    } catch (e) {
      setError(e.message || 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminShell>
      <div className="space-y-5">
        <AdminPageHeader eyebrow="Counter & manual orders" title="POS / Manual order" description="Take counter orders, or type in an order that came by Facebook, phone or WhatsApp. Totals are calculated by the server." />

        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

        <div className="grid gap-5 lg:grid-cols-[1fr_24rem]">
          {/* Products */}
          <section className="min-w-0 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap gap-3">
              <label className="relative min-w-48 flex-1">
                <span className="sr-only">Search products</span>
                <Search className="absolute left-3 top-3 text-stone-400" size={17} />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search menu" className="w-full rounded-xl border border-stone-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-orange-400" />
              </label>
              <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl border border-stone-200 px-3 py-2.5 text-sm">
                {categories.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>

            {loading ? (
              <div className="flex justify-center p-12"><Loader2 className="animate-spin text-orange-600" /></div>
            ) : visible.length === 0 ? (
              <p className="p-10 text-center text-sm text-stone-500">No products found.</p>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {visible.map((product) => {
                  const ok = sellable(product);
                  return (
                    <button key={product._id} type="button" disabled={!ok} onClick={() => add(product)} className="rounded-xl border border-stone-200 p-3 text-left transition hover:border-orange-400 hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-45">
                      <p className="line-clamp-2 min-h-10 text-sm font-bold text-stone-900">{product.name}</p>
                      <p className="mt-1 text-sm font-black text-orange-700">{money(getFinalPrice(product))}</p>
                      <p className="mt-0.5 text-xs text-stone-500">{!ok ? 'Unavailable' : product.trackStock ? `${product.stock} left` : product.category}</p>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Order panel */}
          <aside className="h-fit rounded-2xl border border-stone-200 bg-white p-4 shadow-sm lg:sticky lg:top-24">
            {placed ? (
              <div className="space-y-4 text-center" role="status">
                <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">Order placed</p>
                <p className="text-2xl font-black text-stone-900">{placed.orderNumber}</p>
                <p className="text-lg font-bold">{money(placed.total)}</p>
                {placed.changeDue > 0 && <p className="rounded-xl bg-amber-50 p-3 text-lg font-black text-amber-800">Change: {money(placed.changeDue)}</p>}
                <div className="flex flex-col gap-2">
                  <button type="button" onClick={() => window.open(`/admin/pos/receipt/${placed.orderId}?print=1`, '_blank')} className="inline-flex items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 py-3 text-sm font-bold text-white hover:bg-orange-700"><Printer size={16} /> Print receipt</button>
                  <button type="button" onClick={resetSale} className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-200 px-4 py-3 text-sm font-bold hover:bg-stone-50"><RotateCcw size={16} /> New order</button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <label className="block text-xs font-bold uppercase tracking-wide text-stone-500">Order source
                  <select value={source} onChange={(e) => setSource(e.target.value)} className={inputClass}>
                    {SOURCES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>

                <div role="tablist" aria-label="Order type" className="grid grid-cols-3 gap-1 rounded-xl bg-stone-100 p-1">
                  {TYPES.map(([value, label]) => (
                    <button key={value} type="button" role="tab" aria-selected={orderType === value} onClick={() => { setOrderType(value); if (value !== 'delivery' && paymentMethod === 'cod') setPaymentMethod('cash'); }} className={`rounded-lg px-2 py-2 text-xs font-bold ${orderType === value ? 'bg-white text-orange-700 shadow' : 'text-stone-600'}`}>{label}</button>
                  ))}
                </div>

                <div className="max-h-72 space-y-2 overflow-y-auto">
                  {lines.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-stone-300 p-6 text-center text-sm text-stone-500">Tap a product to add it.</p>
                  ) : lines.map((line) => (
                    <div key={line.id} className="flex items-center gap-2 rounded-xl bg-stone-50 p-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-stone-900">{line.product.name}</p>
                        <p className="text-xs text-stone-500">{money(line.price)} each</p>
                      </div>
                      <button type="button" aria-label={`Decrease ${line.product.name}`} onClick={() => setQuantity(line.id, line.quantity - 1)} className="rounded-lg border border-stone-200 bg-white p-1.5"><Minus size={14} /></button>
                      <span className="w-6 text-center text-sm font-bold">{line.quantity}</span>
                      <button type="button" aria-label={`Increase ${line.product.name}`} onClick={() => setQuantity(line.id, line.quantity + 1)} className="rounded-lg border border-stone-200 bg-white p-1.5"><Plus size={14} /></button>
                      <button type="button" aria-label={`Remove ${line.product.name}`} onClick={() => setQuantity(line.id, 0)} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"><Trash2 size={15} /></button>
                    </div>
                  ))}
                </div>

                {orderType === 'dine-in' && (
                  <label className="block text-xs font-bold uppercase tracking-wide text-stone-500">Table
                    <input value={tableNumber} onChange={(e) => setTableNumber(e.target.value)} maxLength={20} className={inputClass} />
                  </label>
                )}

                {orderType === 'delivery' && (
                  <div className="space-y-2">
                    <label className="block text-xs font-bold uppercase tracking-wide text-stone-500">Customer name<input value={customer.name} onChange={(e) => setCustomer((c) => ({ ...c, name: e.target.value }))} maxLength={100} className={inputClass} /></label>
                    <label className="block text-xs font-bold uppercase tracking-wide text-stone-500">Phone<input value={customer.phone} onChange={(e) => setCustomer((c) => ({ ...c, phone: e.target.value }))} maxLength={30} inputMode="tel" className={inputClass} /></label>
                    <label className="block text-xs font-bold uppercase tracking-wide text-stone-500">Address<input value={customer.address} onChange={(e) => setCustomer((c) => ({ ...c, address: e.target.value }))} maxLength={500} className={inputClass} /></label>
                  </div>
                )}

                <label className="block text-xs font-bold uppercase tracking-wide text-stone-500">Note<input value={customer.notes} onChange={(e) => setCustomer((c) => ({ ...c, notes: e.target.value }))} maxLength={1000} className={inputClass} /></label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-xs font-bold uppercase tracking-wide text-stone-500">Payment
                    <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className={inputClass}>
                      {METHODS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      {orderType === 'delivery' && <option value="cod">Pay on delivery</option>}
                    </select>
                  </label>
                  <label className="block text-xs font-bold uppercase tracking-wide text-stone-500">Discount (৳)
                    <input type="number" min="0" step="1" inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} className={inputClass} />
                  </label>
                </div>

                {paymentMethod === 'cash' && (
                  <label className="block text-xs font-bold uppercase tracking-wide text-stone-500">Cash received (৳)
                    <input type="number" min="0" step="1" inputMode="decimal" value={tendered} onChange={(e) => setTendered(e.target.value)} placeholder={String(totals.total)} className={inputClass} />
                    {change && <span className={`mt-1 block text-sm font-bold normal-case ${change.ok ? 'text-emerald-700' : 'text-red-600'}`}>{change.ok ? `Change: ${money(change.change)}` : 'Not enough cash'}</span>}
                  </label>
                )}

                <dl className="space-y-1 border-t border-stone-100 pt-3 text-sm">
                  <div className="flex justify-between"><dt className="text-stone-500">Subtotal</dt><dd>{money(totals.subtotal)}</dd></div>
                  {totals.discount > 0 && <div className="flex justify-between"><dt className="text-stone-500">Discount</dt><dd>-{money(totals.discount)}</dd></div>}
                  {orderType === 'delivery' && <div className="flex justify-between"><dt className="text-stone-500">Delivery fee</dt><dd>{money(totals.deliveryFee)}</dd></div>}
                  <div className="flex justify-between text-lg font-black"><dt>Total</dt><dd>{money(totals.total)}</dd></div>
                </dl>

                <button type="button" disabled={busy || lines.length === 0} onClick={placeOrder} className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-orange-600/15 transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50">
                  {busy && <Loader2 size={16} className="animate-spin" />} Place order
                </button>
              </div>
            )}
          </aside>
        </div>
      </div>
    </AdminShell>
  );
}
