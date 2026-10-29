'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { LoaderCircle, Plus, Trash2 } from 'lucide-react';

const inputClass = 'mt-1.5 w-full rounded-xl border border-black/20 bg-transparent px-4 py-3 outline-none focus:border-emerald-600 dark:border-white/20 dark:text-white';
const cardClass = 'rounded-3xl border border-black/15 bg-white p-6 shadow-sm sm:p-8 dark:border-white/15 dark:bg-neutral-950';

function Notice({ notice }) {
  if (!notice?.text) return null;
  const tone = notice.type === 'error' ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800';
  return <p role={notice.type === 'error' ? 'alert' : 'status'} className={`rounded-xl px-4 py-3 text-sm ${tone}`}>{notice.text}</p>;
}

async function send(url, method, body) {
  const response = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'Something went wrong.');
  return data;
}

export default function AccountSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [profile, setProfile] = useState({ name: '', phone: '' });
  const [addresses, setAddresses] = useState([]);
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [busy, setBusy] = useState('');
  const [profileNotice, setProfileNotice] = useState(null);
  const [addressNotice, setAddressNotice] = useState(null);
  const [passwordNotice, setPasswordNotice] = useState(null);

  useEffect(() => {
    let active = true;
    fetch('/api/customer/me', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!active || !data?.customer) return;
        setSignedIn(true);
        setProfile({ name: data.customer.name || '', phone: data.customer.phone || '' });
        setAddresses((data.customer.addresses || []).map((a) => ({ label: a.label || 'Home', address: a.address || '', isDefault: Boolean(a.isDefault) })));
      })
      .catch(() => {})
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function saveProfile(event) {
    event.preventDefault();
    setBusy('profile'); setProfileNotice(null);
    try {
      await send('/api/customer/profile', 'PATCH', { name: profile.name, phone: profile.phone });
      setProfileNotice({ type: 'ok', text: 'Profile saved.' });
    } catch (e) { setProfileNotice({ type: 'error', text: e.message }); }
    finally { setBusy(''); }
  }

  function changeAddress(index, patch) {
    setAddresses((list) => list.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  function makeDefault(index) {
    setAddresses((list) => list.map((item, i) => ({ ...item, isDefault: i === index })));
  }

  async function saveAddresses(event) {
    event.preventDefault();
    setBusy('addresses'); setAddressNotice(null);
    try {
      const data = await send('/api/customer/profile', 'PATCH', { addresses });
      setAddresses((data.customer.addresses || []).map((a) => ({ label: a.label, address: a.address, isDefault: a.isDefault })));
      setAddressNotice({ type: 'ok', text: 'Addresses saved.' });
    } catch (e) { setAddressNotice({ type: 'error', text: e.message }); }
    finally { setBusy(''); }
  }

  async function changePassword(event) {
    event.preventDefault();
    setPasswordNotice(null);
    if (passwords.newPassword !== passwords.confirm) return setPasswordNotice({ type: 'error', text: 'The two new passwords do not match.' });
    setBusy('password');
    try {
      await send('/api/customer/change-password', 'POST', { currentPassword: passwords.currentPassword, newPassword: passwords.newPassword });
      setPasswords({ currentPassword: '', newPassword: '', confirm: '' });
      setPasswordNotice({ type: 'ok', text: 'Password changed. Other devices have been signed out.' });
    } catch (e) { setPasswordNotice({ type: 'error', text: e.message }); }
    finally { setBusy(''); }
  }

  if (loading) {
    return <main className="flex min-h-[75vh] items-center justify-center pt-32"><LoaderCircle className="animate-spin text-emerald-600" size={32} /></main>;
  }

  if (!signedIn) {
    return (
      <main className="min-h-[75vh] px-4 pt-32 pb-12 sm:pt-36 lg:pt-40">
        <div className={`mx-auto max-w-md text-center ${cardClass}`}>
          <p className="text-neutral-700 dark:text-neutral-300">Please sign in to manage your account.</p>
          <Link href="/account" className="mt-4 inline-block rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700">Sign in</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-[75vh] px-4 pt-32 pb-12 sm:px-6 sm:pt-36 lg:pt-40">
      <div className="mx-auto max-w-2xl space-y-6 text-neutral-900 dark:text-neutral-100">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold">Account settings</h1>
          <Link href="/account" className="text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-400">← My account</Link>
        </div>

        <form onSubmit={saveProfile} className={`${cardClass} space-y-4`}>
          <h2 className="text-lg font-semibold">Profile</h2>
          <label className="block text-sm font-semibold">Full name
            <input value={profile.name} onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))} required minLength={2} maxLength={100} autoComplete="name" className={inputClass} />
          </label>
          <label className="block text-sm font-semibold">Phone number
            <input value={profile.phone} onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))} maxLength={30} autoComplete="tel" className={inputClass} />
          </label>
          <Notice notice={profileNotice} />
          <button type="submit" disabled={busy === 'profile'} className="rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">{busy === 'profile' ? 'Saving…' : 'Save profile'}</button>
        </form>

        <form onSubmit={saveAddresses} className={`${cardClass} space-y-4`}>
          <h2 className="text-lg font-semibold">Saved delivery addresses</h2>
          {addresses.length === 0 && <p className="text-sm text-neutral-500">No saved addresses yet.</p>}
          {addresses.map((item, index) => (
            <div key={index} className="space-y-3 rounded-2xl border border-black/10 p-4 dark:border-white/10">
              <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
                <label className="block text-sm font-semibold">Label
                  <input value={item.label} onChange={(e) => changeAddress(index, { label: e.target.value })} maxLength={40} className={inputClass} />
                </label>
                <label className="block text-sm font-semibold">Address
                  <input value={item.address} onChange={(e) => changeAddress(index, { address: e.target.value })} required minLength={5} maxLength={500} className={inputClass} />
                </label>
              </div>
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm"><input type="radio" name="defaultAddress" checked={item.isDefault} onChange={() => makeDefault(index)} className="accent-emerald-600" /> Default address</label>
                <button type="button" onClick={() => setAddresses((list) => list.filter((_, i) => i !== index))} className="inline-flex items-center gap-1 text-sm font-medium text-red-600 hover:underline"><Trash2 size={14} /> Remove</button>
              </div>
            </div>
          ))}
          {addresses.length < 5 && (
            <button type="button" onClick={() => setAddresses((list) => [...list, { label: 'Home', address: '', isDefault: list.length === 0 }])} className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-400"><Plus size={16} /> Add an address</button>
          )}
          <Notice notice={addressNotice} />
          <button type="submit" disabled={busy === 'addresses'} className="rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">{busy === 'addresses' ? 'Saving…' : 'Save addresses'}</button>
        </form>

        <form onSubmit={changePassword} className={`${cardClass} space-y-4`}>
          <h2 className="text-lg font-semibold">Change password</h2>
          <label className="block text-sm font-semibold">Current password
            <input type="password" value={passwords.currentPassword} onChange={(e) => setPasswords((p) => ({ ...p, currentPassword: e.target.value }))} autoComplete="current-password" required maxLength={128} className={inputClass} />
          </label>
          <label className="block text-sm font-semibold">New password
            <input type="password" value={passwords.newPassword} onChange={(e) => setPasswords((p) => ({ ...p, newPassword: e.target.value }))} autoComplete="new-password" required minLength={8} maxLength={128} className={inputClass} />
          </label>
          <label className="block text-sm font-semibold">Confirm new password
            <input type="password" value={passwords.confirm} onChange={(e) => setPasswords((p) => ({ ...p, confirm: e.target.value }))} autoComplete="new-password" required minLength={8} maxLength={128} className={inputClass} />
          </label>
          <Notice notice={passwordNotice} />
          <button type="submit" disabled={busy === 'password'} className="rounded-full bg-neutral-950 px-5 py-3 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-60 dark:bg-white dark:text-black">{busy === 'password' ? 'Changing…' : 'Change password'}</button>
        </form>
      </div>
    </main>
  );
}
