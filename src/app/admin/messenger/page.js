'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import AdminShell, { AdminPageHeader } from '@/app/admin/AdminShell';
import { CheckCircle2, Loader2, RefreshCw, XCircle } from 'lucide-react';

const VARIABLES = [
  ['FACEBOOK_APP_SECRET', 'App Secret (Meta App Dashboard > App settings > Basic)'],
  ['FACEBOOK_PAGE_ACCESS_TOKEN', 'Page access token (Messenger > API setup > Generate token)'],
  ['FACEBOOK_VERIFY_TOKEN', 'Any long random text you choose; paste the same text in the webhook settings'],
  ['FACEBOOK_PAGE_ID', 'Optional: your Page ID (ignores events from other Pages)'],
  ['NEXT_PUBLIC_SITE_URL', 'Your public website address (https://...)'],
];

export default function AdminMessengerPage() {
  const [status, setStatus] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [waitingOnly, setWaitingOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async ({ check = false } = {}) => {
    if (check) setChecking(true);
    else setLoading(true);
    setError('');
    try {
      const [statusResponse, conversationResponse] = await Promise.all([
        fetch(`/api/admin/messenger/status${check ? '?check=1' : ''}`, { cache: 'no-store' }),
        fetch(`/api/admin/messenger/conversations${waitingOnly ? '?waiting=1' : ''}`, { cache: 'no-store' }),
      ]);
      const statusData = await statusResponse.json().catch(() => ({}));
      const conversationData = await conversationResponse.json().catch(() => ({}));
      if (!statusResponse.ok) throw new Error(statusData.message || 'Could not load status.');
      if (!conversationResponse.ok) throw new Error(conversationData.message || 'Could not load conversations.');
      setStatus((old) => ({ ...statusData, connection: check ? statusData.connection : old?.connection ?? null }));
      setConversations(conversationData.conversations || []);
    } catch (e) {
      setError(e.message || 'Something went wrong.');
    } finally {
      setLoading(false);
      setChecking(false);
    }
  }, [waitingOnly]);

  useEffect(() => { load(); }, [load]);

  async function applyProfile() {
    setBusy('setup'); setError(''); setMessage('');
    try {
      const response = await fetch('/api/admin/messenger/setup', { method: 'POST' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Meta rejected the request.');
      setMessage('Get Started button, greeting and menu were set on your Page.');
    } catch (e) { setError(e.message); } finally { setBusy(''); }
  }

  async function markHandled(conversation) {
    setBusy(conversation.id); setError('');
    try {
      const response = await fetch(`/api/admin/messenger/conversations/${conversation.id}`, { method: 'PATCH' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Update failed.');
      await load();
    } catch (e) { setError(e.message); } finally { setBusy(''); }
  }

  const allSet = status && ['FACEBOOK_APP_SECRET', 'FACEBOOK_PAGE_ACCESS_TOKEN', 'FACEBOOK_VERIFY_TOKEN'].every((key) => status.configured[key]);

  return (
    <AdminShell>
      <div className="space-y-6">
        <AdminPageHeader eyebrow="Facebook" title="Messenger orders" description="Customers can order from your Facebook Page chat. Confirmed orders appear in Orders with source “facebook”." />
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {message && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}

        {loading && !status ? (
          <div className="flex justify-center p-12"><Loader2 className="animate-spin text-orange-600" /></div>
        ) : status && (
          <>
            <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h2 className="font-bold text-stone-900">Connection</h2>
              <ul className="space-y-2 text-sm">
                {VARIABLES.map(([key, help]) => (
                  <li key={key} className="flex items-start gap-2">
                    {status.configured[key] ? <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-emerald-600" /> : <XCircle size={17} className="mt-0.5 shrink-0 text-stone-400" />}
                    <span><code className="font-mono text-xs font-bold">{key}</code> <span className="text-stone-500">— {help}</span></span>
                  </li>
                ))}
              </ul>

              {status.webhookUrl && (
                <p className="rounded-xl bg-stone-50 p-3 text-sm">Webhook URL for Meta: <code className="break-all font-mono text-xs font-bold">{status.webhookUrl}</code></p>
              )}

              <div className="flex flex-wrap gap-3">
                <button type="button" disabled={!allSet || checking} onClick={() => load({ check: true })} className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-40">
                  {checking ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />} Check connection with Meta
                </button>
                <button type="button" disabled={!allSet || busy === 'setup'} onClick={applyProfile} className="rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-bold hover:bg-stone-50 disabled:opacity-40">Set Get Started button &amp; menu</button>
              </div>

              {status.connection && (
                status.connection.ok ? (
                  <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
                    Connected to the Page <strong>{status.connection.pageName}</strong> (ID {status.connection.pageId}).
                    {status.connection.subscribedFields === null ? ' Webhook subscription could not be read (that is OK).' : status.connection.subscribedFields.includes('messages') ? ' The app is subscribed to “messages”.' : ' The app is NOT subscribed to “messages” yet: subscribe it in the Meta App Dashboard (Webhooks > Page).'}
                  </div>
                ) : (
                  <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">Meta rejected the Page token: {status.connection.message}</p>
                )
              )}
              {!allSet && <p className="text-sm text-amber-700">Add the missing variables in your hosting settings (Vercel &gt; Settings &gt; Environment Variables) and redeploy. See <code>MESSENGER-SETUP.md</code>.</p>}
            </section>

            <section className="grid gap-3 sm:grid-cols-3">
              {[['Conversations', status.stats?.conversations], ['Waiting for a person', status.stats?.waiting], ['Orders from Messenger', status.stats?.orders]].map(([title, value]) => (
                <div key={title} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"><p className="text-xs font-bold uppercase tracking-wide text-stone-500">{title}</p><p className="mt-1 text-2xl font-black text-stone-900">{value ?? 0}</p></div>
              ))}
            </section>

            <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-bold text-stone-900">Conversations</h2>
                <label className="flex items-center gap-2 text-sm font-semibold text-stone-700"><input type="checkbox" checked={waitingOnly} onChange={(e) => setWaitingOnly(e.target.checked)} className="h-4 w-4 accent-orange-600" /> Only those waiting for a person</label>
              </div>
              <p className="text-sm text-stone-500">When the bot cannot understand a customer (or they type HUMAN), it goes quiet and the chat is listed here. Reply in your Page inbox (Meta Business Suite), then press “Handled”.</p>

              {conversations.length === 0 ? (
                <p className="rounded-xl border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500">No conversations yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[40rem] text-left text-sm">
                    <thead className="text-xs uppercase tracking-wide text-stone-500"><tr><th className="p-2">Customer</th><th className="p-2">Last message</th><th className="p-2">Step</th><th className="p-2">When</th><th className="p-2"><span className="sr-only">Action</span></th></tr></thead>
                    <tbody className="divide-y divide-stone-100">
                      {conversations.map((c) => (
                        <tr key={c.id} className={c.needsHuman ? 'bg-amber-50' : ''}>
                          <td className="p-2"><p className="font-semibold">{c.name || 'Unknown'}</p><p className="text-xs text-stone-500">{c.phone || `Messenger ${c.user}`}</p></td>
                          <td className="max-w-64 truncate p-2" title={c.lastText}>{c.lastText || '—'}</td>
                          <td className="p-2 capitalize">{c.state.replace('_', ' ')}{c.cartItems > 0 ? ` · ${c.cartItems} in cart` : ''}</td>
                          <td className="p-2 text-xs">{new Date(c.lastMessageAt).toLocaleString()}</td>
                          <td className="p-2 text-right">{c.needsHuman && <button type="button" disabled={busy === c.id} onClick={() => markHandled(c)} className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-bold hover:bg-amber-100 disabled:opacity-50">Handled</button>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <p className="text-sm text-stone-600">Orders the bot could not take? Enter them yourself: <Link href="/admin/pos" className="font-semibold text-orange-700 hover:underline">POS / manual order</Link> (choose the source “Facebook”).</p>
          </>
        )}
      </div>
    </AdminShell>
  );
}
