'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowUpRight,
  BarChart3,
  Calculator,
  CreditCard,
  LayoutDashboard,
  MessageCircle,
  Loader2,
  Truck,
  LogOut,
  Menu,
  PlusCircle,
  ReceiptText,
  ShoppingBag,
  Settings,
  Star,
  Users,
  Utensils,
  X,
} from 'lucide-react';

// Sidebar navigation. 
const navItems = [
  {
    label: 'Overview',
    href: '/admin',
    icon: LayoutDashboard,
    match: (path) => path === '/admin',
  },
  {
    label: 'Order Management',
    href: '/admin/orders',
    icon: ReceiptText,
    match: (path) => path.startsWith('/admin/orders'),
  },
  {
    label: 'Products & Menu',
    href: '/admin/products',
    icon: ShoppingBag,
    match: (path) => path.startsWith('/admin/products'),
  },
  {
    label: 'Delivery Management',
    href: '/admin/delivery',
    icon: Truck,
    match: (path) => path.startsWith('/admin/delivery'),
  },
  {
    label: 'Reviews',
    href: '/admin/reviews',
    icon: Star,
    match: (path) => path.startsWith('/admin/reviews'),
  },
  {
    label: 'POS / Manual order',
    href: '/admin/pos',
    icon: Calculator,
    match: (path) => path.startsWith('/admin/pos'),
  },
  {
    label: 'Messenger',
    href: '/admin/messenger',
    icon: MessageCircle,
    match: (path) => path.startsWith('/admin/messenger'),
  },
  {
    label: 'Customers',
    href: '/admin/customers',
    icon: Users,
    match: (path) => path.startsWith('/admin/customers'),
  },
  {
    label: 'Payments',
    href: '/admin/payments',
    icon: CreditCard,
    match: (path) => path.startsWith('/admin/payments'),
  },
  {
    label: 'Reports',
    href: '/admin/reports',
    icon: BarChart3,
    match: (path) => path.startsWith('/admin/reports'),
  },
  {
    label: 'Settings',
    href: '/admin/settings',
    icon: Settings,
    match: (path) => path.startsWith('/admin/settings'),
  },
];

const quickLinks = [
  {
    label: 'Recent orders',
    href: '/admin#recent-orders',
    icon: ReceiptText,
  },
  {
    label: 'Add menu item',
    href: '/admin/products#product-form',
    icon: PlusCircle,
  },
];

/* ------------------------------------------------------------------ */
/* Shared page heading                                                  */
/* ------------------------------------------------------------------ */
export function AdminPageHeader({
  eyebrow,
  title,
  description,
  children,
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <div className="mb-2 flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.18em] text-orange-600">
          <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
          {eyebrow}
        </div>

        <h1 className="text-3xl font-black tracking-[-0.045em] sm:text-4xl">
          {title}
          <span className="text-orange-600">.</span>
        </h1>

        {description && (
          <p className="mt-2 max-w-xl text-sm text-stone-500 sm:text-base">
            {description}
          </p>
        )}
      </div>

      {children && (
        <div className="flex flex-wrap items-center gap-2">{children}</div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shell                                                                */
/* ------------------------------------------------------------------ */
export default function AdminShell({ children }) {
  const pathname = usePathname() || '';
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');

  // Close the drawer on route change.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Escape closes the drawer.
  useEffect(() => {
    if (!open) return undefined;

    function onKeyDown(event) {
      if (event.key === 'Escape') setOpen(false);
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  // Lock page scroll while the drawer is open (mobile).
  useEffect(() => {
    if (!open) return undefined;

    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  async function logout() {
    setLogoutError('');
    setLoggingOut(true);

    try {
      const res = await fetch('/api/admin/logout', {
        method: 'POST',
        credentials: 'same-origin',
      });

      if (!res.ok) {
        throw new Error('Logout request failed.');
      }

      router.replace('/admin/login');
      router.refresh();
    } catch (err) {
      setLogoutError(err.message || 'Logout failed.');
      setLoggingOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f7f5] text-stone-900">
      {/* ================= MOBILE TOP BAR ================= */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-stone-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
        <Link href="/admin" className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-orange-600 text-white shadow-lg shadow-orange-600/20">
            <Utensils size={20} />
          </span>
          <span className="leading-tight">
            <span className="block font-black tracking-tight">Orderly</span>
            <span className="block text-[10px] font-bold uppercase tracking-[0.18em] text-stone-500">
              Admin console
            </span>
          </span>
        </Link>

        <button
          type="button"
          aria-label={open ? 'Close navigation' : 'Open navigation'}
          aria-expanded={open}
          aria-controls="admin-sidebar"
          onClick={() => setOpen((value) => !value)}
          className="grid h-11 w-11 place-items-center rounded-xl border border-stone-200 bg-white text-stone-800 transition hover:bg-stone-50 active:scale-95"
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </header>

      {/* ================= MOBILE OVERLAY ================= */}
      <div
        aria-hidden="true"
        onClick={() => setOpen(false)}
        className={`fixed inset-0 z-40 bg-stone-950/50 backdrop-blur-sm transition-opacity duration-300 lg:hidden ${
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      {/* ================= SIDEBAR ================= */}
      <aside
        id="admin-sidebar"
        className={`fixed inset-y-0 left-0 z-50 flex w-[280px] max-w-[85vw] flex-col bg-[#171717] p-5 text-white shadow-2xl transition-[transform,visibility] duration-300 ease-out lg:w-[260px] lg:max-w-none lg:translate-x-0 lg:shadow-none ${
          open
            ? 'visible translate-x-0'
            : 'invisible -translate-x-full lg:visible'
        }`}
      >
        {/* Brand */}
        <div className="flex items-center justify-between">
          <Link
            href="/admin"
            className="flex items-center gap-3 px-1"
          >
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-orange-600 shadow-lg shadow-orange-600/30">
              <Utensils size={22} />
            </span>
            <span className="leading-tight">
              <span className="block text-xl font-black tracking-tight">
                Orderly
              </span>
              <span className="block text-[10px] font-bold uppercase tracking-[0.2em] text-stone-400">
                Admin console
              </span>
            </span>
          </Link>

          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
            className="grid h-10 w-10 place-items-center rounded-xl text-stone-400 transition hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X size={20} />
          </button>
        </div>

        {/* Scrollable nav area */}
        <div className="mt-8 flex-1 overflow-y-auto">
          <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-stone-500">
            Workspace
          </p>

          <nav aria-label="Admin navigation" className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.match(pathname);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                    active
                      ? 'bg-orange-600 text-white shadow-lg shadow-orange-600/20'
                      : 'text-stone-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon size={19} />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <p className="mb-3 mt-8 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-stone-500">
            Quick links
          </p>

          <nav aria-label="Quick links" className="space-y-1">
            {quickLinks.map((item) => {
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-stone-400 transition hover:bg-white/10 hover:text-white"
                >
                  <Icon size={18} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom card + logout */}
        <div className="pt-4">
          <div className="mb-3 rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Store management
            </div>

            <p className="text-xs leading-5 text-stone-400">
              Manage your menu and monitor restaurant orders in one place.
            </p>

            <Link
              href="/"
              className="mt-3 inline-flex items-center gap-2 text-xs font-bold text-orange-300 transition hover:text-orange-200"
            >
              View storefront <ArrowUpRight size={14} />
            </Link>
          </div>

          {logoutError && (
            <p role="alert" className="mb-2 px-1 text-xs text-red-300">
              {logoutError}
            </p>
          )}

          <button
            type="button"
            onClick={logout}
            disabled={loggingOut}
            className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-stone-300 transition hover:bg-red-500/10 hover:text-red-300 disabled:opacity-60"
          >
            {loggingOut ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <LogOut size={18} />
            )}
            {loggingOut ? 'Logging out...' : 'Log out'}
          </button>
        </div>
      </aside>

      {/* ================= PAGE CONTENT ================= */}
      <div className="lg:pl-[260px]">
        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
          {children}
        </main>
      </div>
    </div>
  );
}