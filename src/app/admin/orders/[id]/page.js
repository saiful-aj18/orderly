'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import AdminShell, { AdminPageHeader } from '@/app/admin/AdminShell';
import { ArrowLeft, Loader2, Printer } from 'lucide-react';

const money = (value) => `৳${Number(value || 0).toLocaleString('en-BD')}`;
const label = (value = '') => String(value).replaceAll('_', ' ').replaceAll('-', ' ');
const when = (value) => (value ? new Date(value).toLocaleString() : '—');

function Card({ title, children }) {
  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
      <h2 className="text-sm font-bold uppercase tracking-wide text-stone-500">{title}</h2>
      <div className="mt-3 space-y-1.5 text-sm text-stone-800">{children}</div>
    </section>
  );
}

function Row({ name, value }) {
  return <p className="flex justify-between gap-4"><span className="text-stone-500">{name}</span><span className="text-right font-medium capitalize">{value}</span></p>;
}

export default function AdminOrderDetailPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch(`/api/admin/orders/${encodeURIComponent(id)}`, { cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || 'Could not load the order.');
        if (active) setOrder(data.order);
      })
      .catch((e) => active && setError(e.message));
    return () => { active = false; };
  }, [id]);

  return (
    <AdminShell>
      <div className="space-y-6">
        <Link href="/admin/orders" className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-600 hover:text-orange-700"><ArrowLeft size={15} /> All orders</Link>
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {!order ? (
          !error && <div className="flex justify-center p-12"><Loader2 className="animate-spin text-orange-600" /></div>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <AdminPageHeader eyebrow={`${label(order.source)} · ${label(order.orderType)}`} title={order.orderNumber} description={`Placed ${when(order.createdAt)}`} />
              <Link href={`/admin/pos/receipt/${order._id}?print=1`} target="_blank" className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-bold hover:bg-stone-50"><Printer size={15} /> Print receipt</Link>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card title="Customer">
                <Row name="Name" value={order.customer?.name} />
                <Row name="Phone" value={order.customer?.phone} />
                <Row name="Address" value={order.customer?.address} />
                {order.customer?.notes && <p className="rounded-lg bg-amber-50 p-2 text-amber-900"><strong>Note:</strong> {order.customer.notes}</p>}
                {order.customerId && <p className="text-xs text-stone-500">Linked to a registered account.</p>}
              </Card>

              <Card title="Payment">
                <Row name="Method" value={label(order.paymentMethod)} />
                <Row name="Status" value={order.paymentStatus} />
                <Row name="Order status" value={label(order.status)} />
                {order.transactionId && <Row name="Transaction" value={<span className="font-mono text-xs normal-case">{order.transactionId}</span>} />}
                <Row name="Paid at" value={when(order.paidAt)} />
                {order.codCollectedAmount > 0 && <Row name="COD collected" value={`${money(order.codCollectedAmount)} · ${when(order.codCollectedAt)}`} />}
                {order.cashier && <Row name="Cashier" value={<span className="normal-case">{order.cashier}</span>} />}
                {order.tableNumber && <Row name="Table" value={order.tableNumber} />}
                {order.amountTendered > 0 && <Row name="Cash received" value={`${money(order.amountTendered)} (change ${money(order.changeDue)})`} />}
              </Card>
            </div>

            <Card title="Items">
              <ul className="divide-y divide-stone-100">
                {order.items.map((item, index) => (
                  <li key={`${item.name}-${index}`} className="flex justify-between gap-4 py-2"><span>{item.quantity} × {item.name} <span className="text-stone-400">@ {money(item.price)}</span></span><span className="font-semibold">{money(item.price * item.quantity)}</span></li>
                ))}
              </ul>
              <div className="space-y-1 border-t border-stone-100 pt-3">
                <Row name="Subtotal" value={money(order.subtotal)} />
                {order.discount > 0 && <Row name="Discount" value={`-${money(order.discount)}`} />}
                {order.deliveryFee > 0 && <Row name="Delivery fee" value={money(order.deliveryFee)} />}
                <p className="flex justify-between text-base font-black"><span>Total</span><span>{money(order.total)}</span></p>
              </div>
            </Card>

            {order.orderType === 'delivery' && (
              <Card title="Delivery">
                <Row name="Rider" value={order.deliveryManId ? `${order.deliveryManId.name} · ${order.deliveryManId.phone}` : 'Unassigned'} />
                <Row name="Delivery status" value={label(order.deliveryStatus)} />
                <Row name="Assigned" value={when(order.deliveryTimestamps?.assignedAt)} />
                <Row name="Picked up" value={when(order.deliveryTimestamps?.pickedUpAt)} />
                <Row name="Delivered" value={when(order.deliveryTimestamps?.deliveredAt)} />
                {order.deliveryFailureReason && <p className="rounded-lg bg-red-50 p-2 text-red-700"><strong>Failed:</strong> {order.deliveryFailureReason}</p>}
              </Card>
            )}

            <Card title="History">
              <ol className="space-y-2">
                {[...(order.statusHistory || [])].reverse().map((entry, index) => (
                  <li key={index} className="flex flex-wrap justify-between gap-2 border-l-2 border-orange-300 pl-3">
                    <span><strong className="capitalize">{label(entry.status)}</strong>{entry.note ? <span className="text-stone-500"> — {entry.note}</span> : null}</span>
                    <span className="text-xs text-stone-500">{when(entry.changedAt)} · {entry.changedBy}</span>
                  </li>
                ))}
              </ol>
            </Card>
          </>
        )}
      </div>
    </AdminShell>
  );
}
