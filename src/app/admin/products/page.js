'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

const emptyForm = { name: '', description: '', price: '', category: 'Burgers', image: '', available: true, featured: false };
export default function AdminProductsPage() {
  const router = useRouter();
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const auth = await fetch('/api/admin/me');
    if (!auth.ok) { router.replace('/admin/login'); return; }
    const res = await fetch('/api/products'); const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Could not load products.');
    setProducts(data.products || []);
    if (data.mode === 'demo') setError('Demo mode: configure MONGODB_URI in .env.local to save, edit or delete products.');
  }, [router]);
  useEffect(() => { load().catch((err) => setError(err.message)); }, [load]);
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  async function createProduct(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const res = await fetch('/api/products', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, price: Number(form.price) }) });
      const data = await res.json(); if (!res.ok) throw new Error(data.message || 'Could not save product.');
      setForm(emptyForm); await load();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  async function deleteProduct(id) {
    if (!window.confirm('Delete this menu item?')) return;
    try { const res = await fetch(`/api/products/${id}`, { method: 'DELETE' }); const data = await res.json(); if (!res.ok) throw new Error(data.message || 'Delete failed.'); await load(); }
    catch (err) { setError(err.message); }
  }
  async function logout() { await fetch('/api/admin/logout', { method: 'POST' }); router.replace('/admin/login'); router.refresh(); }
  return <main className="mx-auto min-h-[65vh] max-w-7xl px-5 py-10 md:px-8 md:py-14"><div className="flex flex-wrap items-center justify-between gap-4"><div><Link href="/" className="text-sm font-bold text-orange-700 hover:underline">← View storefront</Link><h1 className="mt-3 text-4xl font-black tracking-[-.05em]">Menu manager.</h1><p className="mt-2 text-sm text-stone-500">Add and remove menu items for your restaurant.</p></div><button onClick={logout} className="rounded-full border border-stone-200 bg-white px-5 py-3 text-sm font-bold hover:bg-stone-100">Log out</button></div>
    {error && <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{error}</p>}
    <div className="mt-8 grid gap-8 lg:grid-cols-[380px_1fr]"><form onSubmit={createProduct} className="h-fit rounded-3xl border border-stone-200 bg-white p-6"><h2 className="text-xl font-black">Add menu item</h2><label className="mb-2 mt-5 block text-sm font-bold" htmlFor="name">Name *</label><input id="name" name="name" required maxLength={100} value={form.name} onChange={update} className="w-full rounded-xl border border-stone-200 px-3 py-2.5 outline-none focus:border-orange-500"/><label className="mb-2 mt-4 block text-sm font-bold" htmlFor="description">Description</label><textarea id="description" name="description" rows={3} value={form.description} onChange={update} className="w-full rounded-xl border border-stone-200 px-3 py-2.5 outline-none focus:border-orange-500"/><div className="mt-4 grid grid-cols-2 gap-3"><div><label className="mb-2 block text-sm font-bold" htmlFor="price">Price (BDT) *</label><input id="price" name="price" type="number" min="0" step="1" required value={form.price} onChange={update} className="w-full rounded-xl border border-stone-200 px-3 py-2.5 outline-none focus:border-orange-500"/></div><div><label className="mb-2 block text-sm font-bold" htmlFor="category">Category *</label><select id="category" name="category" value={form.category} onChange={update} className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 outline-none focus:border-orange-500">{['Burgers', 'Pizza', 'Sides', 'Drinks', 'Desserts', 'Rice & Meals', 'Other'].map((c) => <option key={c}>{c}</option>)}</select></div></div><label className="mb-2 mt-4 block text-sm font-bold" htmlFor="image">Image URL *</label><input id="image" name="image" type="url" required value={form.image} onChange={update} placeholder="https://..." className="w-full rounded-xl border border-stone-200 px-3 py-2.5 outline-none focus:border-orange-500"/><div className="mt-4 flex gap-5 text-sm"><label className="flex items-center gap-2"><input type="checkbox" name="available" checked={form.available} onChange={update}/> Available</label><label className="flex items-center gap-2"><input type="checkbox" name="featured" checked={form.featured} onChange={update}/> Featured</label></div><button disabled={busy} className="mt-6 w-full rounded-full bg-orange-600 px-5 py-3.5 text-sm font-extrabold text-white hover:bg-orange-700 disabled:opacity-60">{busy ? 'Saving…' : 'Save menu item +'}</button></form>
      <section><div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-black">Current menu</h2><span className="rounded-full bg-stone-200 px-3 py-1 text-xs font-bold">{products.length} items</span></div><div className="space-y-3">{products.map((p) => <article key={p._id} className="flex items-center gap-4 rounded-2xl border border-stone-200 bg-white p-3 sm:p-4"><img src={p.image} alt={p.name} className="h-16 w-16 rounded-xl object-cover sm:h-20 sm:w-20"/><div className="min-w-0 flex-1"><h3 className="truncate font-extrabold">{p.name}</h3><p className="mt-1 text-xs text-stone-500">{p.category} · {p.available === false ? 'Unavailable' : 'Available'}</p><p className="mt-1 font-black text-orange-700">৳{Number(p.price).toLocaleString('en-BD')}</p></div>{!String(p._id).startsWith('demo-') && <button onClick={() => deleteProduct(p._id)} className="rounded-full border border-red-200 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50">Delete</button>}</article>)}{!products.length && <div className="rounded-2xl border border-dashed border-stone-300 p-10 text-center text-sm text-stone-500">No menu items yet. Add your first item using the form.</div>}</div></section></div>
  </main>;
}
