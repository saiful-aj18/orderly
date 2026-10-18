"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard,
  ShoppingBag,
  ReceiptText,
  ChartNoAxesCombined,
  Utensils,
  Banknote,
  Clock3,
  CheckCircle2,
  Package,
  ArrowUpRight,
  RefreshCw,
  LogOut,
  Menu,
  X,
  AlertCircle,
  CalendarDays,
} from "lucide-react";

const money = (value) =>
  `৳${Number(value || 0).toLocaleString("en-BD", {
    maximumFractionDigits: 0,
  })}`;

const statusStyles = {
  pending: "bg-amber-50 text-amber-700 ring-amber-200",
  confirmed: "bg-blue-50 text-blue-700 ring-blue-200",
  completed: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  cancelled: "bg-red-50 text-red-700 ring-red-200",
};

export default function AdminDashboardPage() {
  const router = useRouter();

  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/dashboard", {
        cache: "no-store",
      });

      if (response.status === 401 || response.status === 403) {
        router.replace("/admin/login");
        return;
      }

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Could not load dashboard.");
      }

      setData(result);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function updateOrderStatus(orderId, status) {
    setUpdatingOrderId(orderId);
    setStatusMessage("");

    try {
      const response = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status }),
      });

      const result = await response.json();

      if (response.status === 401 || response.status === 403) {
        router.replace("/admin/login");
        return;
      }

      if (!response.ok) {
        throw new Error(result.message || "Could not update status.");
      }

      setData((current) => {
        if (!current) return current;

        return {
          ...current,
          recentOrders: current.recentOrders.map((order) =>
            order._id === orderId
              ? { ...order, status: result.order.status }
              : order,
          ),
        };
      });

      setStatusMessage("Order status updated successfully.");
    } catch (err) {
      setStatusMessage(err.message || "Could not update status.");
    } finally {
      setUpdatingOrderId("");
    }
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/admin/login");
    router.refresh();
  }

  const stats = data?.stats;

  const cards = [
    {
      label: "Total Revenue",
      value: money(stats?.revenue),
      note: "Non-cancelled orders",
      icon: Banknote,
      iconStyle: "bg-orange-50 text-orange-600",
    },
    {
      label: "Total Orders",
      value: stats?.totalOrders ?? 0,
      note: "All recorded orders",
      icon: ReceiptText,
      iconStyle: "bg-blue-50 text-blue-600",
    },
    {
      label: "Pending Orders",
      value: stats?.pendingOrders ?? 0,
      note: "Awaiting action",
      icon: Clock3,
      iconStyle: "bg-amber-50 text-amber-600",
    },
    {
      label: "Menu Products",
      value: stats?.totalProducts ?? 0,
      note: `${stats?.availableProducts ?? 0} available`,
      icon: Utensils,
      iconStyle: "bg-emerald-50 text-emerald-600",
    },
  ];

  const chart = data?.revenueChart || [];
  const maxRevenue = Math.max(...chart.map((day) => day.revenue), 1);
  const maxCategory = Math.max(...Object.values(data?.categoryCounts || {}), 1);

  return (
    <div className="min-h-screen bg-[#f7f8fa] text-stone-900">
      {/* Mobile topbar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-stone-200 bg-white px-5 py-4 lg:hidden">
        <Link href="/admin" className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-orange-600 text-white">
            <Utensils size={21} />
          </span>
          <span>
            <span className="block font-black tracking-tight">Orderly</span>
            <span className="block text-xs text-stone-500">Admin console</span>
          </span>
        </Link>

        <button
          type="button"
          aria-label="Toggle navigation"
          onClick={() => setMobileMenu(!mobileMenu)}
          className="rounded-xl border border-stone-200 p-2"
        >
          {mobileMenu ? <X size={20} /> : <Menu size={20} />}
        </button>
      </header>

      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        {/* Sidebar */}
        <aside
          className={`${
            mobileMenu ? "fixed inset-0 top-[73px] z-20 flex" : "hidden"
          } w-full flex-col border-r border-stone-200 bg-[#171717] p-5 text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[250px] lg:shrink-0`}
        >
          <Link
            href="/admin"
            className="hidden items-center gap-3 px-2 lg:flex"
          >
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-orange-600">
              <Utensils size={23} />
            </span>
            <span>
              <span className="block text-xl font-black tracking-tight">
                Orderly
              </span>
              <span className="block text-[10px] font-bold uppercase tracking-[0.2em] text-stone-400">
                Admin console
              </span>
            </span>
          </Link>

          <p className="mb-3 mt-9 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-stone-500">
            Workspace
          </p>

          <nav className="space-y-1">
            <Link
              href="/admin"
              onClick={() => setMobileMenu(false)}
              className="flex items-center gap-3 rounded-xl bg-orange-600 px-3 py-3 text-sm font-semibold text-white"
            >
              <LayoutDashboard size={19} />
              Overview
            </Link>

            <Link
              href="/admin/products"
              onClick={() => setMobileMenu(false)}
              className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-stone-300 transition hover:bg-white/10 hover:text-white"
            >
              <ShoppingBag size={19} />
              Products & Menu
              <ArrowUpRight size={15} className="ml-auto" />
            </Link>

            <div className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-stone-400">
              <ReceiptText size={19} />
              Recent orders below
            </div>

            <div className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-stone-400">
              <ChartNoAxesCombined size={19} />
              Analytics
            </div>
          </nav>

          <div className="mt-auto">
            <div className="mb-4 rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="mb-2 flex items-center gap-2 text-sm font-bold">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Store management
              </div>
              <p className="text-xs leading-5 text-stone-400">
                Manage your menu and monitor restaurant orders in one place.
              </p>
              <Link
                href="/"
                className="mt-3 inline-flex items-center gap-2 text-xs font-bold text-orange-300 hover:text-orange-200"
              >
                View storefront <ArrowUpRight size={14} />
              </Link>
            </div>

            <button
              type="button"
              onClick={logout}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-stone-300 transition hover:bg-red-500/10 hover:text-red-300"
            >
              <LogOut size={18} />
              Log out
            </button>
          </div>
        </aside>

        {/* Main content */}
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
          {/* Page heading */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-orange-600">
                <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
                Restaurant management
              </div>

              <h1 className="text-3xl font-black tracking-[-0.045em] sm:text-4xl">
                Dashboard<span className="text-orange-600">.</span>
              </h1>

              <p className="mt-2 text-sm text-stone-500">
                Your restaurant performance at a glance.
              </p>
            </div>

            <button
              type="button"
              onClick={loadDashboard}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm font-bold shadow-sm transition hover:border-stone-300 disabled:opacity-60"
            >
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              <AlertCircle size={20} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-bold">Dashboard could not load</p>
                <p className="mt-1">{error}</p>
                <p className="mt-2 text-xs">
                  Check your Order model, MongoDB connection and admin API.
                </p>
              </div>
            </div>
          )}

          {/* Stats */}
          <section className="mt-8 grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
            {cards.map((card) => {
              const Icon = card.icon;

              return (
                <article
                  key={card.label}
                  className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-[0_3px_15px_rgba(0,0,0,0.025)] transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-stone-500">
                      {card.label}
                    </span>
                    <span
                      className={`grid h-11 w-11 place-items-center rounded-xl ${card.iconStyle}`}
                    >
                      <Icon size={21} />
                    </span>
                  </div>

                  <p className="mt-5 text-3xl font-black tracking-tight">
                    {loading && !data ? "—" : card.value}
                  </p>

                  <p className="mt-2 text-xs text-stone-500">{card.note}</p>
                </article>
              );
            })}
          </section>

          {/* Charts */}
          <section className="mt-6 grid gap-6 xl:grid-cols-[1.65fr_1fr]">
            {/* Revenue chart */}
            <article className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-black">Revenue overview</h2>
                  <p className="mt-1 text-sm text-stone-500">
                    Daily order totals · Last 7 days
                  </p>
                </div>

                <span className="rounded-lg bg-orange-50 p-2.5 text-orange-600">
                  <ChartNoAxesCombined size={20} />
                </span>
              </div>

              <div className="mt-7 flex h-[220px] items-end gap-2 sm:gap-4">
                {chart.map((day) => {
                  const height =
                    day.revenue > 0
                      ? Math.max((day.revenue / maxRevenue) * 100, 5)
                      : 2;

                  return (
                    <div
                      key={day.date}
                      className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-3"
                    >
                      <div className="flex w-full flex-1 items-end">
                        <div
                          title={`${day.date}: ${money(day.revenue)}`}
                          className="w-full rounded-t-lg bg-orange-500 transition-all duration-300 group-hover:bg-orange-600"
                          style={{ height: `${height}%` }}
                        />
                      </div>

                      <span className="text-[11px] font-semibold text-stone-500">
                        {day.label}
                      </span>
                    </div>
                  );
                })}

                {!loading && chart.length === 0 && (
                  <p className="w-full self-center text-center text-sm text-stone-400">
                    No chart data available.
                  </p>
                )}
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-stone-100 pt-4">
                <span className="text-sm text-stone-500">
                  Total recorded revenue
                </span>
                <span className="text-lg font-black text-orange-700">
                  {money(stats?.revenue)}
                </span>
              </div>
            </article>

            {/* Category chart */}
            <article className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-black">Menu categories</h2>
                  <p className="mt-1 text-sm text-stone-500">
                    Products by category
                  </p>
                </div>

                <span className="rounded-lg bg-emerald-50 p-2.5 text-emerald-600">
                  <Package size={20} />
                </span>
              </div>

              <div className="mt-7 space-y-5">
                {Object.entries(data?.categoryCounts || {})
                  .sort((a, b) => b[1] - a[1])
                  .slice(0, 6)
                  .map(([category, count]) => (
                    <div key={category}>
                      <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                        <span className="truncate font-semibold text-stone-700">
                          {category}
                        </span>
                        <span className="font-bold text-stone-500">
                          {count}
                        </span>
                      </div>

                      <div className="h-2 overflow-hidden rounded-full bg-stone-100">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                          style={{
                            width: `${(count / maxCategory) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}

                {!loading &&
                  Object.keys(data?.categoryCounts || {}).length === 0 && (
                    <p className="py-10 text-center text-sm text-stone-400">
                      No products found yet.
                    </p>
                  )}
              </div>

              <Link
                href="/admin/products"
                className="mt-6 flex items-center justify-center gap-2 rounded-xl border border-stone-200 px-4 py-3 text-sm font-bold transition hover:bg-stone-50"
              >
                Manage menu <ArrowUpRight size={16} />
              </Link>
            </article>
          </section>

          {/* Recent orders */}
          <section className="mt-6 overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 p-5 sm:p-6">
              <div>
                <h2 className="text-lg font-black">Recent orders</h2>
                <p className="mt-1 text-sm text-stone-500">
                  Latest customer orders
                </p>
              </div>

              <span className="rounded-lg bg-stone-100 px-3 py-2 text-xs font-bold text-stone-600">
                {data?.recentOrders?.length || 0} shown
              </span>
            </div>
            {statusMessage && (
              <p
                role="status"
                className={`border-b px-5 py-3 text-sm font-medium ${
                  statusMessage.toLowerCase().includes("successfully")
                    ? "border-emerald-100 bg-emerald-50 text-emerald-700"
                    : "border-red-100 bg-red-50 text-red-700"
                }`}
              >
                {statusMessage}
              </p>
            )}

            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="bg-stone-50 text-[11px] uppercase tracking-wider text-stone-500">
                  <tr>
                    <th className="px-6 py-4 font-bold">Order ID</th>
                    <th className="px-6 py-4 font-bold">Customer</th>
                    <th className="px-6 py-4 font-bold">Items</th>
                    <th className="px-6 py-4 font-bold">Total</th>
                    <th className="px-6 py-4 font-bold">Status</th>
                    <th className="px-6 py-4 font-bold">Date</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-stone-100">
                  {(data?.recentOrders || []).map((order) => (
                    <tr
                      key={order._id}
                      className="transition hover:bg-stone-50/80"
                    >
                      <td className="px-6 py-4 font-bold text-stone-700">
                        #{order._id.slice(-6).toUpperCase()}
                      </td>

                      <td className="px-6 py-4">
                        <p className="font-bold">{order.customerName}</p>
                        {order.phone && (
                          <p className="mt-1 text-xs text-stone-500">
                            {order.phone}
                          </p>
                        )}
                      </td>

                      <td className="px-6 py-4 text-stone-600">
                        {order.itemCount}
                      </td>

                      <td className="px-6 py-4 font-extrabold">
                        {money(order.total)}
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex flex-col items-start gap-2">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold capitalize ring-1 ring-inset ${
                              statusStyles[order.status] ||
                              "bg-stone-100 text-stone-600 ring-stone-200"
                            }`}
                          >
                            {order.status}
                          </span>

                          <select
                            aria-label={`Change status for order ${order._id}`}
                            value={order.status}
                            disabled={updatingOrderId === order._id}
                            onChange={(event) =>
                              updateOrderStatus(order._id, event.target.value)
                            }
                            className="max-w-[140px] rounded-lg border border-stone-200 bg-white px-2 py-2 text-xs font-semibold text-stone-700 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100 disabled:cursor-wait disabled:opacity-50"
                          >
                            <option value="pending">Pending</option>
                            <option value="confirmed">Confirmed</option>
                            <option value="completed">Completed</option>
                            <option value="cancelled">Cancelled</option>
                          </select>

                          {updatingOrderId === order._id && (
                            <span className="text-[11px] text-stone-500">
                              Updating...
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap text-xs text-stone-500">
                        {order.createdAt
                          ? new Date(order.createdAt).toLocaleDateString(
                              "en-GB",
                              {
                                timeZone: "Asia/Dhaka",
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                                hour12: true,
                              },
                            )
                          : "—"}
                      </td>
                    </tr>
                  ))}

                  {!loading && !data?.recentOrders?.length && (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-6 py-12 text-center text-sm text-stone-500"
                      >
                        <div className="flex flex-col items-center gap-2">
                          <CalendarDays size={25} className="text-stone-400" />
                          No orders yet. Customer orders will appear here.
                        </div>
                      </td>
                    </tr>
                  )}

                  {loading && !data && (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-6 py-12 text-center text-sm text-stone-500"
                      >
                        Loading dashboard…
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-stone-100 px-5 py-4 sm:px-6">
              <p className="text-xs text-stone-500">
                Data is loaded from your database.
              </p>
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700">
                <CheckCircle2 size={15} />
                Live database
              </span>
            </div>
          </section>

          <footer className="pb-5 pt-8 text-center text-xs text-stone-400">
            Orderly Admin · Restaurant management
          </footer>
        </main>
      </div>
    </div>
  );
}
