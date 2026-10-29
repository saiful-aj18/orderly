import Link from 'next/link';

export default function PaymentFailedPage() {
  return <main className="mx-auto flex min-h-[65vh] max-w-2xl flex-col items-center justify-center px-5 py-16 text-center"><div className="grid h-16 w-16 place-items-center rounded-full bg-red-100 text-3xl text-red-700">!</div><h1 className="mt-5 text-3xl font-black text-stone-950">Payment not confirmed</h1><p className="mt-3 max-w-lg text-sm leading-6 text-stone-600">We could not verify the payment. Your order has not been marked as paid. You can retry or contact the restaurant with your order number.</p><Link href="/checkout" className="mt-7 rounded-full bg-stone-950 px-6 py-3 text-sm font-bold text-white">Return to checkout</Link></main>;
}
