'use client';
import { useStore } from '@/components/StoreProvider';

export default function ProductCard({ product }) {
  const { addToCart } = useStore();
  return <article className="group overflow-hidden rounded-[1.6rem] border border-stone-200 bg-white transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-stone-900/5">
    <div className="relative aspect-[4/3] overflow-hidden bg-stone-100"><img src={product.image} alt={product.name} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy"/><span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-stone-700">{product.category}</span></div>
    <div className="p-5"><div className="flex items-start justify-between gap-3"><h3 className="text-lg font-extrabold tracking-tight">{product.name}</h3><span className="shrink-0 font-black text-orange-700">৳{Number(product.price).toLocaleString('en-BD')}</span></div><p className="mt-2 min-h-10 text-sm leading-6 text-stone-500">{product.description}</p><button onClick={() => addToCart(product)} disabled={product.available === false} className="mt-5 w-full rounded-xl bg-stone-900 px-4 py-3 text-sm font-bold text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:bg-stone-300">{product.available === false ? 'Currently unavailable' : '＋ Add to order'}</button></div>
  </article>;
}
