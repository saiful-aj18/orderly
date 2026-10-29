'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Printer } from 'lucide-react';

const money = (value) => `৳${Number(value || 0).toLocaleString('en-BD')}`;
const label = (value = '') => String(value).replaceAll('_', ' ').replaceAll('-', ' ');

// Printable receipt (80 mm thermal paper or a normal printer). Admin sign-in is required to load it.
export default function ReceiptPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch(`/api/admin/orders/${encodeURIComponent(id)}`, { cache: 'no-store' }),
      fetch('/api/admin/settings', { cache: 'no-store' }),
    ])
      .then(async ([orderResponse, settingsResponse]) => {
        if (orderResponse.status === 401) { window.location.href = '/admin/login'; return; }
        const orderData = await orderResponse.json().catch(() => ({}));
        if (!orderResponse.ok) throw new Error(orderData.message || 'Could not load the order.');
        const settingsData = settingsResponse.ok ? await settingsResponse.json().catch(() => ({})) : {};
        if (!active) return;
        setOrder(orderData.order);
        setSettings(settingsData.settings || {});
        if (new URLSearchParams(window.location.search).get('print') === '1') setTimeout(() => window.print(), 400);
      })
      .catch((e) => active && setError(e.message || 'Could not load the receipt.'));
    return () => { active = false; };
  }, [id]);

  if (error) return <main className="p-8 text-center text-red-700" role="alert">{error}</main>;
  if (!order) return <main className="p-8 text-center text-stone-500">Loading receipt…</main>;

  return (
    <main className="min-h-screen bg-stone-100 p-4 print:bg-white print:p-0">
      <style>{`@media print { @page { size: 80mm auto; margin: 4mm; } .no-print { display: none !important; } }`}</style>

      <div className="no-print mx-auto mb-4 flex max-w-[80mm] justify-end">
        <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-lg bg-stone-900 px-4 py-2 text-sm font-bold text-white"><Printer size={15} /> Print</button>
      </div>

      <article className="mx-auto w-full max-w-[80mm] bg-white p-4 font-mono text-[12px] leading-5 text-black shadow print:shadow-none">
        <header className="text-center">
          <h1 className="text-base font-bold">{settings?.restaurantName || 'Orderly Kitchen'}</h1>
          {settings?.address && <p>{settings.address}</p>}
          {settings?.phone && <p>Tel: {settings.phone}</p>}
        </header>

        <hr className="my-2 border-dashed border-black" />
        <p>Order: <strong>{order.orderNumber}</strong></p>
        <p>Date: {new Date(order.createdAt).toLocaleString()}</p>
        <p className="capitalize">Type: {label(order.orderType)}{order.tableNumber ? ` · Table ${order.tableNumber}` : ''}</p>
        {order.cashier && <p>Cashier: {order.cashier}</p>}
        {order.customer?.name && order.customer.name !== 'Walk-in customer' && <p>Customer: {order.customer.name}{order.customer.phone && order.customer.phone !== '-' ? ` (${order.customer.phone})` : ''}</p>}
        {order.orderType === 'delivery' && order.customer?.address && <p>Address: {order.customer.address}</p>}

        <hr className="my-2 border-dashed border-black" />
        <table className="w-full">
          <tbody>
            {order.items.map((item, index) => (
              <tr key={`${item.name}-${index}`} className="align-top">
                <td className="pr-2">{item.quantity} × {item.name}</td>
                <td className="text-right">{money(item.price * item.quantity)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <hr className="my-2 border-dashed border-black" />
        <dl className="space-y-0.5">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{money(order.subtotal)}</dd></div>
          {order.discount > 0 && <div className="flex justify-between"><dt>Discount</dt><dd>-{money(order.discount)}</dd></div>}
          {order.deliveryFee > 0 && <div className="flex justify-between"><dt>Delivery</dt><dd>{money(order.deliveryFee)}</dd></div>}
          <div className="flex justify-between text-sm font-bold"><dt>TOTAL</dt><dd>{money(order.total)}</dd></div>
          <div className="flex justify-between"><dt>Payment</dt><dd className="capitalize">{label(order.paymentMethod)} · {order.paymentStatus}</dd></div>
          {order.amountTendered > 0 && <div className="flex justify-between"><dt>Cash received</dt><dd>{money(order.amountTendered)}</dd></div>}
          {order.changeDue > 0 && <div className="flex justify-between"><dt>Change</dt><dd>{money(order.changeDue)}</dd></div>}
        </dl>

        <hr className="my-2 border-dashed border-black" />
        <p className="text-center">{settings?.receiptFooter || 'Thank you for your order!'}</p>
      </article>
    </main>
  );
}
