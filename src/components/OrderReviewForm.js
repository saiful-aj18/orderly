'use client';

import { useState } from 'react';
import { Star } from 'lucide-react';

/**
 * Rate the items of ONE delivered order. The server re-checks that the order
 * belongs to the customer, is delivered, and contains the product.
 *
 * Props:
 *  - order:    order object from /api/customer/orders
 *  - reviews:  the customer's reviews from /api/customer/reviews
 *  - onSaved:  called after a review is saved (to reload reviews)
 */
export default function OrderReviewForm({ order, reviews = [], onSaved }) {
  const items = (order.items || []).filter((item) => item.product);
  const reviewed = new Map(reviews.filter((r) => r.orderId === order._id).map((r) => [r.productId, r]));

  if (items.length === 0) return null;

  return (
    <div className="mt-3 space-y-3 border-t border-black/10 pt-3 dark:border-white/10">
      <p className="text-sm font-semibold text-neutral-900 dark:text-white">Rate your food</p>
      {items.map((item) => (
        <ReviewRow key={`${order._id}-${item.product}`} orderId={order._id} item={item} existing={reviewed.get(item.product)} onSaved={onSaved} />
      ))}
    </div>
  );
}

function Stars({ value }) {
  return (
    <span className="inline-flex" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={16} className={n <= value ? 'fill-amber-400 text-amber-400' : 'text-neutral-300'} />
      ))}
    </span>
  );
}

function ReviewRow({ orderId, item, existing, onSaved }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (existing) {
    return (
      <div className="rounded-xl bg-neutral-100 p-3 text-sm dark:bg-white/5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium text-neutral-900 dark:text-white">{item.name}</span>
          <Stars value={existing.rating} />
        </div>
        {existing.comment && <p className="mt-1 text-neutral-600 dark:text-neutral-300">{existing.comment}</p>}
        <p className="mt-1 text-xs text-neutral-500">{existing.status === 'hidden' ? 'Your review is hidden by the restaurant.' : 'Thanks for your review!'}</p>
      </div>
    );
  }

  async function submit(event) {
    event.preventDefault();
    if (rating < 1) return setError('Please choose a star rating.');
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, productId: item.product, rating, comment }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Could not save your review.');
      onSaved?.();
    } catch (e) {
      setError(e.message || 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-xl border border-black/10 p-3 text-sm dark:border-white/10">
      <p className="font-medium text-neutral-900 dark:text-white">{item.name}</p>
      <div role="radiogroup" aria-label={`Rating for ${item.name}`} className="mt-1 flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => setRating(n)} className="rounded p-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600">
            <Star size={22} className={n <= rating ? 'fill-amber-400 text-amber-400' : 'text-neutral-300 hover:text-amber-300'} />
          </button>
        ))}
      </div>
      <label className="mt-2 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">Comment <span className="font-normal text-neutral-400">(optional)</span>
        <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} rows={2} className="mt-1 w-full rounded-lg border border-black/20 bg-transparent px-3 py-2 text-sm outline-none focus:border-emerald-600 dark:border-white/20 dark:text-white" />
      </label>
      {error && <p role="alert" className="mt-2 text-xs text-red-600">{error}</p>}
      <button type="submit" disabled={busy} className="mt-2 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">{busy ? 'Saving…' : 'Submit review'}</button>
    </form>
  );
}
