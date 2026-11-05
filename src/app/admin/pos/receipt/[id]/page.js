'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Loader2, Printer } from 'lucide-react';

const money = (value) => `৳${Number(value || 0).toLocaleString('en-BD')}`;
const label = (value = '') => String(value).replaceAll('_', ' ').replaceAll('-', ' ');

// Receipt preview (80 mm thermal paper or a normal printer / "Save as PDF").
// The receipt is shown on screen first. With ?print=1 the print dialog opens
// automatically AFTER the receipt has rendered, so you can see it and print it.
export default function ReceiptPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch(`/api/admin/orders/${encodeURIComponent(id)}`, { cache: 'no-store', credentials: 'same-origin' }),
      fetch('/api/admin/settings', { cache: 'no-store', credentials: 'same-origin' }),
    ])
      .then(async ([orderResponse, settingsResponse]) => {
        if (orderResponse.status === 401) { window.location.href = '/admin/login'; return; }
        const orderData = await orderResponse.json().catch(() => ({}));
        if (!orderResponse.ok) throw new Error(orderData.message || 'Could not load the order.');
        const settingsData = settingsResponse.ok ? await settingsResponse.json().catch(() => ({})) : {};
        if (!active) return;
        setOrder(orderData.order);
        setSettings(settingsData.settings || {});
      })
      .catch((e) => active && setError(e.message || 'Could not load the receipt.'));
    return () => { active = false; };
  }, [id]);

  // Open the print dialog only after the receipt is really on screen.
  useEffect(() => {
    if (!order) return undefined;
    if (new URLSearchParams(window.location.search).get('print') !== '1') return undefined;
    const timer = setTimeout(() => window.print(), 700);
    return () => clearTimeout(timer);
  }, [order]);

  if (error) {
    return (
      <main className="mx-auto max-w-md px-4 pt-32 pb-16 text-center">
        <p className="text-red-700" role="alert">{error}</p>
        <Link href="/admin/pos" className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-orange-700"><ArrowLeft size={15} /> Back to POS</Link>
      </main>
    );
  }
  if (!order) {
    return <main className="flex min-h-[60vh] items-center justify-center pt-24 text-stone-500"><Loader2 className="mr-2 animate-spin" size={18} /> Loading receipt…</main>;
  }

  return (
    <main className="min-h-screen bg-stone-100 px-4 pb-16 pt-8 print:bg-white print:p-0">
      <style>{`
        @media print {
          @page { size: 80mm auto; margin: 4mm; }
          body * { visibility: hidden !important; }
          #receipt, #receipt * { visibility: visible !important; }
          #receipt { position: absolute; left: 0; top: 0; width: 100%; max-width: none; box-shadow: none !important; }
          .no-print { display: none !important; }
        }
      `}</style>

      <div className="no-print mx-auto mb-4 flex max-w-[80mm] items-center justify-between gap-2">
        <Link href="/admin/pos" className="inline-flex items-center gap-1.5 text-sm font-bold text-stone-600 hover:text-orange-700"><ArrowLeft size={15} /> POS</Link>
        <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-lg bg-stone-900 px-4 py-2 text-sm font-bold text-white hover:bg-orange-700"><Printer size={15} /> Print / Save PDF</button>
      </div>

      <article id="receipt" className="mx-auto w-full max-w-[80mm] bg-white p-4 font-mono text-[12px] leading-5 text-black shadow">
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
            {(order.items || []).map((item, index) => (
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
