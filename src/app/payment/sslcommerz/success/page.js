import Link from 'next/link';

export default function PaymentSuccessPage() {
  return <main className="mx-auto flex min-h-[65vh] max-w-2xl flex-col items-center justify-center px-5 py-16 text-center"><div className="grid h-16 w-16 place-items-center rounded-full bg-emerald-100 text-3xl text-emerald-700">✓</div><h1 className="mt-5 text-3xl font-black text-stone-950">Payment verified</h1><p className="mt-3 max-w-lg text-sm leading-6 text-stone-600">SSLCOMMERZ confirmed the transaction. Your order status has been updated. If your order page has not refreshed, check your order history or contact the restaurant.</p><Link href="/" className="mt-7 rounded-full bg-stone-950 px-6 py-3 text-sm font-bold text-white">Back to home</Link></main>;
}
