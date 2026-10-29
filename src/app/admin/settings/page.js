'use client';

import { useEffect, useState } from 'react';
import AdminShell, { AdminPageHeader } from '@/app/admin/AdminShell';
import { Loader2 } from 'lucide-react';

const inputClass = 'mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-orange-400';

export default function AdminSettingsPage() {
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/admin/settings', { cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || 'Could not load settings.');
        if (active) setForm(data.settings);
      })
      .catch((e) => active && setError(e.message));
    return () => { active = false; };
  }, []);

  function change(event) {
    const { name, value, type, checked } = event.target;
    setForm((f) => ({ ...f, [name]: type === 'checkbox' ? checked : value }));
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Could not save settings.');
      setForm(data.settings);
      setMessage('Settings saved.');
    } catch (e) {
      setError(e.message || 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell>
      <div className="max-w-3xl space-y-6">
        <AdminPageHeader eyebrow="Configuration" title="Settings" description="Restaurant details, delivery fees and order policy. Changes apply to new orders immediately." />
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {message && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}

        {!form ? (
          !error && <div className="flex justify-center p-12"><Loader2 className="animate-spin text-orange-600" /></div>
        ) : (
          <form onSubmit={save} className="space-y-6">
            <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h2 className="font-bold text-stone-900">Restaurant</h2>
              <label className="block text-sm font-semibold text-stone-700">Name<input name="restaurantName" value={form.restaurantName} onChange={change} required maxLength={100} className={inputClass} /></label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-semibold text-stone-700">Phone<input name="phone" value={form.phone} onChange={change} maxLength={30} className={inputClass} /></label>
                <label className="block text-sm font-semibold text-stone-700">Address<input name="address" value={form.address} onChange={change} maxLength={300} className={inputClass} /></label>
              </div>
              <label className="block text-sm font-semibold text-stone-700">Receipt footer<input name="receiptFooter" value={form.receiptFooter} onChange={change} maxLength={200} className={inputClass} /></label>
            </section>

            <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h2 className="font-bold text-stone-900">Delivery and ordering</h2>
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block text-sm font-semibold text-stone-700">Delivery fee (৳)<input name="deliveryFee" type="number" min="0" max="10000" step="1" value={form.deliveryFee} onChange={change} className={inputClass} /></label>
                <label className="block text-sm font-semibold text-stone-700">Free delivery above (৳)<input name="freeDeliveryAbove" type="number" min="0" step="1" value={form.freeDeliveryAbove} onChange={change} className={inputClass} /><span className="mt-1 block text-xs font-normal text-stone-500">0 = never free</span></label>
                <label className="block text-sm font-semibold text-stone-700">Minimum online order (৳)<input name="minimumOrder" type="number" min="0" step="1" value={form.minimumOrder} onChange={change} className={inputClass} /><span className="mt-1 block text-xs font-normal text-stone-500">0 = no minimum</span></label>
              </div>
              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-stone-200 p-3 text-sm font-semibold text-stone-800">
                <input type="checkbox" name="acceptingOrders" checked={form.acceptingOrders} onChange={change} className="h-4 w-4 accent-orange-600" />
                Accept online orders from the website
              </label>
              {!form.acceptingOrders && <p className="text-sm text-amber-700">Online ordering is paused: customers will see a message when they try to order. POS and manual orders still work.</p>}
            </section>

            <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h2 className="font-bold text-stone-900">Order policy</h2>
              <label className="block text-sm font-semibold text-stone-700">Policy text (cancellation, refunds, delivery times)<textarea name="orderPolicy" value={form.orderPolicy} onChange={change} rows={4} maxLength={1000} className={inputClass} /></label>
            </section>

            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-6 py-3 text-sm font-extrabold text-white shadow-lg shadow-orange-600/15 hover:bg-orange-700 disabled:opacity-60">
              {saving && <Loader2 size={16} className="animate-spin" />} Save settings
            </button>
          </form>
        )}
      </div>
    </AdminShell>
  );
}
