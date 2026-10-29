'use client';

import { useCallback, useEffect, useState } from 'react';
import AdminShell, { AdminPageHeader } from '@/app/admin/AdminShell';
import { Download, Loader2, RefreshCw } from 'lucide-react';
import { toCsv } from '@/lib/csv.mjs';

const money = (value) => `৳${Number(value || 0).toLocaleString('en-BD')}`;
const label = (value = '') => String(value).replaceAll('_', ' ').replaceAll('-', ' ');

// Bangladesh calendar day (UTC+6), the same one the server uses.
function dhakaDate(offsetDays = 0) {
  return new Date(Date.now() + 6 * 3600 * 1000 + offsetDays * 86400000).toISOString().slice(0, 10);
}

function Stat({ title, value, hint }) {
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-wide text-stone-500">{title}</p>
      <p className="mt-1 text-2xl font-black text-stone-900">{value}</p>
      {hint && <p className="text-xs text-stone-500">{hint}</p>}
    </div>
  );
}

function Breakdown({ title, rows }) {
  const max = Math.max(1, ...rows.map((row) => row.sales));
  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
      <h2 className="text-sm font-bold text-stone-900">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-stone-500">No data in this period.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {rows.map((row) => (
            <li key={row.key}>
              <div className="flex justify-between text-sm"><span className="font-semibold capitalize">{label(row.key)}</span><span>{money(row.sales)} <span className="text-stone-400">· {row.orders} order{row.orders === 1 ? '' : 's'}</span></span></div>
              <div className="mt-1 h-2 rounded-full bg-stone-100" aria-hidden="true"><div className="h-2 rounded-full bg-orange-500" style={{ width: `${Math.max(2, (row.sales / max) * 100)}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function AdminReportsPage() {
  const [range, setRange] = useState({ from: dhakaDate(-29), to: dhakaDate(0) });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (next) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ from: next.from, to: next.to });
      const response = await fetch(`/api/admin/reports?${params}`, { cache: 'no-store' });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.message || 'Could not build the report.');
      setData(body);
    } catch (e) {
      setError(e.message || 'Could not build the report.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load({ from: dhakaDate(-29), to: dhakaDate(0) }); }, [load]);

  function preset(days) {
    const next = { from: dhakaDate(-(days - 1)), to: dhakaDate(0) };
    setRange(next);
    load(next);
  }

  function exportCsv() {
    if (!data) return;
    const rows = [
      ['Orderly sales report', `${data.range.from} to ${data.range.to}`],
      [],
      ['Orders', 'Sales', 'Collected', 'Outstanding', 'Discounts', 'Delivery fees', 'Average order'],
      [data.totals.orders, data.totals.sales, data.totals.collected, data.totals.outstanding, data.totals.discounts, data.totals.deliveryFees, data.totals.averageOrder],
      [],
      ['Source', 'Orders', 'Sales'],
      ...data.bySource.map((r) => [r.key, r.orders, r.sales]),
      [],
      ['Payment method', 'Orders', 'Sales'],
      ...data.byPayment.map((r) => [r.key, r.orders, r.sales]),
      [],
      ['Date', 'Orders', 'Sales'],
      ...data.daily.map((r) => [r.date, r.orders, r.sales]),
      [],
      ['Top products', 'Quantity', 'Revenue'],
      ...data.topProducts.map((r) => [r.name, r.quantity, r.revenue]),
    ];
    // BOM so Excel reads the taka sign and Bangla names correctly.
    const blob = new Blob([`\uFEFF${toCsv(rows)}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `orderly-report-${data.range.from}-to-${data.range.to}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  const maxDaily = data ? Math.max(1, ...data.daily.map((d) => d.sales)) : 1;

  return (
    <AdminShell>
      <div className="space-y-6">
        <AdminPageHeader eyebrow="Insights" title="Sales Reports" description="Sales exclude cancelled and rejected orders. Dates use Bangladesh time." />
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
          <form onSubmit={(e) => { e.preventDefault(); load(range); }} className="flex flex-wrap items-end gap-3">
            <label className="text-sm font-semibold text-stone-700">From<input type="date" value={range.from} max={range.to} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} required className="mt-1 block rounded-xl border border-stone-200 px-3 py-2.5 text-sm" /></label>
            <label className="text-sm font-semibold text-stone-700">To<input type="date" value={range.to} min={range.from} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} required className="mt-1 block rounded-xl border border-stone-200 px-3 py-2.5 text-sm" /></label>
            <button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-orange-700"><RefreshCw size={15} /> Run</button>
            <div className="flex gap-2">
              {[[1, 'Today'], [7, '7 days'], [30, '30 days'], [90, '90 days']].map(([days, text]) => (
                <button key={days} type="button" onClick={() => preset(days)} className="rounded-xl border border-stone-200 px-3 py-2.5 text-sm font-semibold hover:bg-stone-50">{text}</button>
              ))}
            </div>
            <button type="button" onClick={exportCsv} disabled={!data || loading} className="ml-auto inline-flex items-center gap-2 rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-bold hover:bg-stone-50 disabled:opacity-40"><Download size={15} /> Export CSV</button>
          </form>
        </section>

        {loading && !data ? (
          <div className="flex justify-center p-12"><Loader2 className="animate-spin text-orange-600" /></div>
        ) : data && (
          <div className={`space-y-6 ${loading ? 'opacity-60' : ''}`}>
            <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <Stat title="Sales" value={money(data.totals.sales)} hint={`${data.totals.orders} order${data.totals.orders === 1 ? '' : 's'}`} />
              <Stat title="Collected" value={money(data.totals.collected)} hint="Paid orders" />
              <Stat title="Outstanding" value={money(data.totals.outstanding)} hint="Not paid yet" />
              <Stat title="Average order" value={money(data.totals.averageOrder)} />
              <Stat title="Discounts given" value={money(data.totals.discounts)} />
              <Stat title="Delivery fees" value={money(data.totals.deliveryFees)} />
            </section>

            <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
              <h2 className="text-sm font-bold text-stone-900">Daily sales</h2>
              <div className="mt-4 overflow-x-auto">
                <div className="flex h-44 items-end gap-1" style={{ minWidth: `${Math.max(100, data.daily.length * 14)}px` }}>
                  {data.daily.map((day) => (
                    <div key={day.date} className="flex h-full flex-1 flex-col justify-end" title={`${day.date}: ${money(day.sales)} (${day.orders} orders)`}>
                      <div className="w-full rounded-t bg-orange-500" style={{ height: `${day.sales > 0 ? Math.max(3, (day.sales / maxDaily) * 100) : 0}%` }} />
                    </div>
                  ))}
                </div>
              </div>
              <p className="mt-2 text-xs text-stone-500">{data.range.from} → {data.range.to}. Hover a bar for the day’s figures.</p>
            </section>

            <div className="grid gap-4 lg:grid-cols-3">
              <Breakdown title="By order source" rows={data.bySource} />
              <Breakdown title="By payment method" rows={data.byPayment} />
              <Breakdown title="By order type" rows={data.byType} />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
                <h2 className="text-sm font-bold text-stone-900">Best-selling products</h2>
                {data.topProducts.length === 0 ? (
                  <p className="mt-3 text-sm text-stone-500">No sales in this period.</p>
                ) : (
                  <ol className="mt-3 divide-y divide-stone-100 text-sm">
                    {data.topProducts.map((product, index) => (
                      <li key={`${product.name}-${index}`} className="flex items-center justify-between gap-3 py-2"><span><span className="mr-2 text-stone-400">{index + 1}.</span>{product.name}</span><span className="shrink-0 text-right"><strong>{product.quantity}</strong> sold · {money(product.revenue)}</span></li>
                    ))}
                  </ol>
                )}
              </section>
              <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
                <h2 className="text-sm font-bold text-stone-900">Orders by status</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {data.byStatus.length === 0 ? <p className="text-sm text-stone-500">No orders in this period.</p> : data.byStatus.map((row) => (
                    <span key={row.key} className="rounded-lg bg-stone-50 px-3 py-2 text-sm"><span className="font-semibold capitalize">{label(row.key)}</span> · {row.count}</span>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
