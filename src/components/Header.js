'use client';
import Link from 'next/link';
import { useStore } from '@/components/StoreProvider';

export default function Header() {
  const { itemCount } = useStore();
  const name = process.env.NEXT_PUBLIC_RESTAURANT_NAME || 'Orderly Kitchen';
  return <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-[#faf8f5]/95 backdrop-blur">
    <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 md:px-8">
      <Link href="/" className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-2xl bg-orange-600 text-lg font-black text-white">O.</span><span><span className="block text-lg font-black tracking-tight">{name}</span><span className="block text-[10px] font-bold uppercase tracking-[.24em] text-stone-500">Good food, good mood</span></span></Link>
      <nav className="flex items-center gap-4 text-sm font-semibold md:gap-7"><Link className="hidden hover:text-orange-700 sm:block" href="/#menu">Menu</Link><Link className="hidden hover:text-orange-700 sm:block" href="/#story">Our story</Link><Link href="/cart" className="flex items-center gap-2 rounded-full bg-stone-900 px-4 py-2.5 text-white transition hover:bg-orange-700"><span>Cart</span><span className="grid h-5 min-w-5 place-items-center rounded-full bg-orange-500 px-1 text-xs">{itemCount}</span></Link></nav>
    </div>
  </header>;
}
