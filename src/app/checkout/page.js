'use client';

/**
 * File: app/checkout/page.js
 *
 * Fix:
 * - Top padding increased so the "Back to cart" link is no longer hidden
 *   behind the fixed header
 * - Sticky order summary offset increased to clear the header
 */

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { gsap } from 'gsap';
import { useStore } from '@/components/StoreProvider';
import { useLanguage } from '@/components/provider/languageproviders';
import LocationButton, { mapsUrl } from '@/components/LocationButton';
import { deliveryArea, locationText, pick } from '@/lib/storefront-content';

export default function CheckoutPage() {
  const { cart, total, clearCart } = useStore();
  const { t, formatNumber, language } = useLanguage();
  const pageRef = useRef(null);
  // One key per order attempt: a double click or retry returns the SAME order instead of a duplicate.
  const idempotencyRef = useRef(null);

  const [form, setForm] = useState({
    name: '',
    phone: '',
    address: '',
    notes: '',
  });

  // { lat, lng, accuracy } from the "Add my current location" button, or null.
  const [location, setLocation] = useState(null);

  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [savedOrderId, setSavedOrderId] = useState('');
  const [orderSent, setOrderSent] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('cod');
  // Where the order message goes after it is saved: 'whatsapp' or 'messenger'.
  const [channel, setChannel] = useState('whatsapp');
  const [chatLink, setChatLink] = useState('');
  const [chatMessage, setChatMessage] = useState('');
  const [copied, setCopied] = useState(false);

  const messengerPage = (process.env.NEXT_PUBLIC_MESSENGER_PAGE || '').trim();

  useEffect(() => {
    const page = pageRef.current;

    if (!page) return;

    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (reduceMotion) return;

    const elements = page.querySelectorAll('[data-checkout-reveal]');

    const animation = gsap.fromTo(
      elements,
      { opacity: 0, y: 18 },
      {
        opacity: 1,
        y: 0,
        duration: 0.55,
        stagger: 0.09,
        ease: 'power3.out',
        clearProps: 'all',
      }
    );

    return () => animation.kill();
  }, []);

  const update = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));

    if (error) setError('');
  };

  // formatPrice (English digits) is used for the WhatsApp message the
  // restaurant reads. displayPrice follows the selected language on screen.
  const formatPrice = (value) =>
    Number(value || 0).toLocaleString('en-BD');

  const displayPrice = formatNumber;

  async function sendOrder(e) {
    e.preventDefault();
    setError('');

    if (busy) return;

    if (!cart.length) {
      setError(t('errCartEmpty'));
      return;
    }

    const name = form.name.trim();
    const customerPhone = form.phone.trim();
    const address = form.address.trim();
    const notes = form.notes.trim();

    if (name.length < 2) {
      setError(t('errName'));
      return;
    }
    
    let cleanPhone = customerPhone.replace(/\D/g, '');
    if (cleanPhone.startsWith('880')) cleanPhone = cleanPhone.slice(3);
    if (!cleanPhone.startsWith('0')) cleanPhone = '0' + cleanPhone;
    if (!/^01[3-9]\d{8}$/.test(cleanPhone)) { 
      setError(t('errPhone')); 
      return; 
    }
    
    if (address.length < 5) {
      setError(t('errAddress'));
      return;
    }

    const whatsappNumber = (
      process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || ''
    ).replace(/\D/g, '');

    let chatWindow = null;
    if (paymentMethod === 'cod') {
      if (channel === 'whatsapp' && (!whatsappNumber || whatsappNumber.includes('XXXXXXXXX'))) {
        setError(t('errWhatsappConfig'));
        return;
      }
      if (channel === 'messenger' && !messengerPage) {
        setError('Messenger is not set up yet. Please choose WhatsApp.');
        return;
      }
      // Open a tab during the click to reduce popup blocking.
      chatWindow = window.open('about:blank', '_blank');
      if (!chatWindow) {
        setError(t('errPopup'));
        return;
      }
    }

    setBusy(true);
    setOrderSent(false);
    setSavedOrderId('');
    setChatLink('');
    setChatMessage('');
    setCopied(false);

    try {
      // The key changes whenever the cart or details change, so an edited cart is never mistaken for the old order.
      const attemptSignature = JSON.stringify([
        cart.map((item) => [item._id, Number(item.quantity)]),
        paymentMethod,
        channel,
        name,
        customerPhone,
        address,
        notes,
        location ? [location.lat, location.lng] : null,
      ]);

      if (!idempotencyRef.current || idempotencyRef.current.signature !== attemptSignature) {
        const random =
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        idempotencyRef.current = { signature: attemptSignature, key: random };
      }

      // The map link is saved with the address, so the admin / rider sees it too.
      const mapLink = location ? mapsUrl(location) : '';
      const addressForOrder = mapLink
        ? `${address}\n${pick(locationText.messageLabel, 'en')}: ${mapLink}`
        : address;

      // Save order in MongoDB before opening WhatsApp.
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyRef.current.key,
        },
        body: JSON.stringify({
          customer: {
            name,
            phone: customerPhone,
            address: addressForOrder,
            notes,
          },
          paymentMethod: paymentMethod === 'sslcommerz' ? 'sslcommerz' : 'cod',
          items: cart.map((item) => ({
            _id: item._id,
            quantity: Number(item.quantity),
          })),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || t('errSaveOrder')
        );
      }

      if (paymentMethod === 'sslcommerz') {
        const paymentResponse = await fetch('/api/payments/sslcommerz/initiate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderId: result.orderId }),
        });
        const paymentResult = await paymentResponse.json();
        if (!paymentResponse.ok || !paymentResult.success || !paymentResult.gatewayPageURL) {
          throw new Error(paymentResult.message || 'Could not start online payment.');
        }
        window.location.assign(paymentResult.gatewayPageURL);
        return;
      }

      const restaurantName =
        process.env.NEXT_PUBLIC_RESTAURANT_NAME || 'Orderly Kitchen';

      const itemLines = cart.map((item) => {
        const quantity = Number(item.quantity || 0);
        const price = Number(item.price || 0);

        return `• ${item.name} × ${quantity} — ৳${formatPrice(
          price * quantity
        )}`;
      });

      // WhatsApp understands *bold*, Messenger does not.
      const bold = (text) => (channel === 'whatsapp' ? `*${text}*` : text);

      const message = [
        bold(`New Order — ${restaurantName}`),
        '',
        bold(`Order ID: ${result.orderId}`),
        '',
        bold('Order items:'),
        ...itemLines,
        '',
        bold(`Subtotal: ৳${formatPrice(result.total)}`),
        '',
        bold('Customer details'),
        `Name: ${name}`,
        `Phone: ${customerPhone}`,
        `Delivery address: ${address}`,
        mapLink ? `${pick(locationText.messageLabel, 'en')}: ${mapLink}` : '',
        notes ? `Order notes: ${notes}` : '',
        '',
        'Please confirm item availability and delivery charges.',
      ]
        .filter((line, index, all) => line !== '' || (index > 0 && all[index - 1] !== ''))
        .join('\n');

      let chatUrl;
      if (channel === 'messenger') {
        // m.me cannot pre-fill text, so the message is copied; the customer pastes it in the chat.
        chatUrl = `https://m.me/${encodeURIComponent(messengerPage)}?ref=${encodeURIComponent(String(result.orderId))}`;
        try {
          await navigator.clipboard.writeText(message);
          setCopied(true);
        } catch {
          // The success box below still has a Copy button.
        }
      } else {
        chatUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
      }

      setSavedOrderId(String(result.orderId));
      setChatLink(chatUrl);
      setChatMessage(message);
      idempotencyRef.current = null; // the next order gets a new key

      // Navigate the tab opened by the submit gesture.
      chatWindow.opener = null;
      chatWindow.location.href = chatUrl;

      setOrderSent(true);
    } catch (err) {
      if (chatWindow && !chatWindow.closed) chatWindow.close();

      setError(
        err.message || t('errProcessOrder')
      );
    } finally {
      setBusy(false);
    }
  }

  function confirmSentAndClearCart() {
    if (!savedOrderId || !orderSent) return;

    clearCart();
    setOrderSent(false);
    setSavedOrderId('');
    setChatLink('');
    setChatMessage('');
    setCopied(false);
    setError('');
  }

  async function copyChatMessage() {
    try {
      await navigator.clipboard.writeText(chatMessage);
      setCopied(true);
    } catch {
      setError('Could not copy. Please select and copy the message manually.');
    }
  }

  const itemCount = cart.reduce(
    (sum, item) => sum + Number(item.quantity || 0),
    0
  );

  return (
    <main
      ref={pageRef}
      className="mx-auto min-h-[60vh] w-full max-w-6xl px-4 pb-9 pt-28 sm:px-6 sm:pb-12 sm:pt-32 lg:px-8 lg:pb-16 lg:pt-36"
    >
      {/* Page heading */}
      <header data-checkout-reveal className="mb-8 sm:mb-10">
        <Link
          href="/cart"
          className="mb-6 inline-flex min-h-10 items-center gap-2 rounded-full border border-stone-200 bg-white px-4 text-xs font-bold text-stone-600 transition hover:border-orange-300 hover:text-orange-700 sm:text-sm"
        >
          <span aria-hidden="true">←</span>
          {t('backToCart')}
        </Link>

        <p className="text-[11px] font-black uppercase tracking-[0.22em] text-orange-700 sm:text-xs">
          {t('almostThere')}
        </p>

        <h1 className="mt-2 text-4xl font-black tracking-[-0.055em] text-stone-950 sm:text-5xl">
          {t('checkout')}<span className="text-orange-600">.</span>
        </h1>

        <p className="mt-3 max-w-xl text-sm leading-6 text-stone-500 sm:text-base">
          {t('checkoutIntro')}
        </p>
      </header>

      {!cart.length ? (
        <section
          data-checkout-reveal
          className="rounded-3xl border border-stone-200 bg-white px-5 py-12 text-center sm:px-10 sm:py-16"
        >
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-orange-50 text-3xl">
            <span aria-hidden="true">🛍️</span>
          </div>

          <h2 className="mt-5 text-xl font-black text-stone-950 sm:text-2xl">
            {t('emptyCart')}
          </h2>

          <p className="mt-2 text-sm leading-6 text-stone-500">
            {t('addSomethingDelicious')}
          </p>

          <Link
            href="/#menu"
            className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-stone-950 px-6 py-3 text-sm font-extrabold text-white transition hover:bg-orange-700"
          >
            {t('browseMenu')}
            <span aria-hidden="true">→</span>
          </Link>
        </section>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
          {/* Customer details */}
          <form
            data-checkout-reveal
            onSubmit={sendOrder}
            className="min-w-0 space-y-5 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm sm:p-8"
          >
            <div className="mb-6 border-b border-stone-100 pb-5">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-orange-700 sm:text-xs">
                {t('deliveryInformation')}
              </p>

              <h2 className="mt-2 text-xl font-black tracking-tight text-stone-950 sm:text-2xl">
                {t('whereDeliver')}
              </h2>

              <p className="mt-2 text-sm leading-6 text-stone-500">
                {t('checkPhoneAddress')}
              </p>
            </div>

            <div>
              <label
                className="mb-2 block text-sm font-bold text-stone-800"
                htmlFor="name"
              >
                {t('customerName')} <span className="text-orange-600">*</span>
              </label>

              <input
                id="name"
                name="name"
                type="text"
                autoComplete="name"
                required
                minLength={2}
                maxLength={100}
                value={form.name}
                onChange={update}
                placeholder={t('namePlaceholder')}
                className="min-h-12 w-full rounded-xl border border-stone-200 bg-stone-50/60 px-4 text-sm outline-none transition placeholder:text-stone-400 hover:border-stone-300 focus:border-orange-500 focus:bg-white focus:ring-4 focus:ring-orange-500/10"
              />
            </div>

            <div>
              <label
                className="mb-2 block text-sm font-bold text-stone-800"
                htmlFor="phone"
              >
                {t('contactPhone')}{' '}
                <span className="text-orange-600">*</span>
              </label>

              <input
                id="phone"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                minLength={8}
                maxLength={25}
                value={form.phone}
                onChange={update}
                placeholder="01XXXXXXXXX"
                className="min-h-12 w-full rounded-xl border border-stone-200 bg-stone-50/60 px-4 text-sm outline-none transition placeholder:text-stone-400 hover:border-stone-300 focus:border-orange-500 focus:bg-white focus:ring-4 focus:ring-orange-500/10"
              />
            </div>

            <div>
              <label
                className="mb-2 block text-sm font-bold text-stone-800"
                htmlFor="address"
              >
                {t('deliveryAddress')}{' '}
                <span className="text-orange-600">*</span>
              </label>

              <textarea
                id="address"
                name="address"
                autoComplete="street-address"
                required
                minLength={5}
                maxLength={420}
                rows={3}
                value={form.address}
                onChange={update}
                placeholder={t('addressPlaceholder')}
                className="w-full resize-y rounded-xl border border-stone-200 bg-stone-50/60 px-4 py-3 text-sm leading-6 outline-none transition placeholder:text-stone-400 hover:border-stone-300 focus:border-orange-500 focus:bg-white focus:ring-4 focus:ring-orange-500/10"
              />

              {/* Current location (optional) */}
              <div className="mt-3">
                <LocationButton value={location} onChange={setLocation} />
              </div>

              {/* Delivery area info */}
              <div className="mt-4 space-y-1.5 rounded-xl border border-orange-100 bg-orange-50/60 p-3.5 text-xs leading-5 text-stone-700">
                <p className="font-black text-orange-800">
                  <span aria-hidden="true">🛵 </span>
                  {pick(deliveryArea.title, language)}
                </p>
                <p>{pick(deliveryArea.northSouth, language)}</p>
                <p>{pick(deliveryArea.eastWest, language)}</p>
                <p className="font-bold text-stone-900">{pick(deliveryArea.insideFee, language)}</p>
                <p>{pick(deliveryArea.outside, language)}</p>
                <p className="text-stone-500">{pick(deliveryArea.highRise, language)}</p>
              </div>
            </div>

            <fieldset className="space-y-3 rounded-2xl border border-stone-200 p-4">
              <legend className="px-1 text-sm font-bold text-stone-800">Payment method</legend>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-stone-200 p-3">
                <input type="radio" name="paymentMethod" value="cod" checked={paymentMethod === 'cod'} onChange={() => setPaymentMethod('cod')} className="mt-1 accent-orange-600" />
                <span><span className="block text-sm font-bold text-stone-900">Cash on Delivery</span><span className="mt-1 block text-xs text-stone-500">Place the order and confirm it through WhatsApp or Messenger.</span></span>
              </label>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-stone-200 p-3">
                <input type="radio" name="paymentMethod" value="sslcommerz" checked={paymentMethod === 'sslcommerz'} onChange={() => setPaymentMethod('sslcommerz')} className="mt-1 accent-orange-600" />
                <span><span className="block text-sm font-bold text-stone-900">Pay Online (SSLCOMMERZ)</span><span className="mt-1 block text-xs text-stone-500">Pay by card, mobile banking or other methods supported by your gateway account.</span></span>
              </label>
            </fieldset>

            {paymentMethod === 'cod' && (
              <fieldset className="space-y-3 rounded-2xl border border-stone-200 p-4">
                <legend className="px-1 text-sm font-bold text-stone-800">Send my order message via</legend>
                <div className="grid grid-cols-2 gap-3">
                  <label className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border p-3 text-sm font-bold transition ${channel === 'whatsapp' ? 'border-green-600 bg-green-50 text-green-800' : 'border-stone-200 text-stone-700 hover:border-stone-300'}`}>
                    <input type="radio" name="channel" value="whatsapp" checked={channel === 'whatsapp'} onChange={() => setChannel('whatsapp')} className="sr-only" />
                    WhatsApp
                  </label>
                  <label className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-bold transition ${!messengerPage ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'} ${channel === 'messenger' ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-stone-200 text-stone-700 hover:border-stone-300'}`}>
                    <input type="radio" name="channel" value="messenger" disabled={!messengerPage} checked={channel === 'messenger'} onChange={() => setChannel('messenger')} className="sr-only" />
                    Messenger
                  </label>
                </div>
                {channel === 'messenger' && (
                  <p className="text-xs leading-5 text-stone-500">Your order message is copied automatically. Paste it in the Messenger chat and send.</p>
                )}
              </fieldset>
            )}

            <div>
              <label
                className="mb-2 block text-sm font-bold text-stone-800"
                htmlFor="notes"
              >
                {t('orderNotesLabel')}{' '}
                <span className="font-normal text-stone-400">
                  {t('optional')}
                </span>
              </label>

              <textarea
                id="notes"
                name="notes"
                rows={2}
                maxLength={500}
                value={form.notes}
                onChange={update}
                placeholder={t('notesPlaceholder')}
                className="w-full resize-y rounded-xl border border-stone-200 bg-stone-50/60 px-4 py-3 text-sm leading-6 outline-none transition placeholder:text-stone-400 hover:border-stone-300 focus:border-orange-500 focus:bg-white focus:ring-4 focus:ring-orange-500/10"
              />

              <p className="mt-1.5 text-right text-xs text-stone-400">
                {form.notes.length}/500
              </p>
            </div>

            {error && (
              <div
                role="alert"
                aria-live="polite"
                className="flex gap-3 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm leading-5 text-red-700"
              >
                <span aria-hidden="true" className="font-black">
                  !
                </span>
                <p>{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-5 py-4 text-sm font-extrabold text-white transition duration-200 focus-visible:outline-none focus-visible:ring-4 active:scale-[0.99] disabled:cursor-wait disabled:opacity-70 ${paymentMethod === 'sslcommerz' ? 'bg-orange-600 hover:bg-orange-700 focus-visible:ring-orange-500/25' : channel === 'messenger' ? 'bg-blue-600 hover:bg-blue-700 focus-visible:ring-blue-500/25' : 'bg-green-600 hover:bg-green-700 focus-visible:ring-green-500/25'}`} 
            >
              {busy ? (
                <>
                  <span
                    aria-hidden="true"
                    className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                  />
                  {t('savingOrder')}
                </>
              ) : (
                <>
                  <span aria-hidden="true">↗</span>
                  {paymentMethod === 'sslcommerz' ? 'Continue to Online Payment' : channel === 'messenger' ? 'Send order on Messenger' : t('sendOrderWhatsapp')}
                </>
              )}
            </button>

            <p className="text-center text-xs leading-5 text-stone-400">
              {t('whatsappNote')}
            </p>

            {orderSent && savedOrderId && (
              <div className="space-y-3 rounded-2xl border border-green-200 bg-green-50 p-4">
                <p className="text-sm font-bold text-green-800">
                  {t('orderSaved')}
                </p>

                <p className="text-xs leading-5 text-green-700">
                  {t('orderIdMessage', { id: savedOrderId })}
                </p>

                <div className="grid gap-2 sm:grid-cols-2">
                  {chatLink && (
                    <a
                      href={chatLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`flex min-h-11 items-center justify-center rounded-full px-4 py-2.5 text-sm font-bold text-white ${channel === 'messenger' ? 'bg-blue-600 hover:bg-blue-700' : 'bg-green-600 hover:bg-green-700'}`}
                    >
                      {channel === 'messenger' ? 'Open Messenger again' : 'Open WhatsApp again'}
                    </a>
                  )}
                  {channel === 'messenger' && chatMessage && (
                    <button
                      type="button"
                      onClick={copyChatMessage}
                      className="min-h-11 rounded-full border border-green-300 bg-white px-4 py-2.5 text-sm font-bold text-green-800 hover:bg-green-100"
                    >
                      {copied ? 'Message copied ✓' : 'Copy order message'}
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={confirmSentAndClearCart}
                  className="min-h-12 w-full rounded-full bg-green-700 px-5 py-3 text-sm font-extrabold text-white transition hover:bg-green-800"
                >
                  {t('clearCartButton')}
                </button>
              </div>
            )}
          </form>

          {/* Order summary */}
          <aside
            data-checkout-reveal
            className="h-fit rounded-3xl bg-[#211a17] p-5 text-white shadow-xl shadow-stone-950/10 sm:p-7 lg:sticky lg:top-28"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-orange-300 sm:text-xs">
                  {t('yourSelection')}
                </p>

                <h2 className="mt-2 text-xl font-black sm:text-2xl">
                  {t('orderSummary')}
                </h2>
              </div>

              <span className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-stone-200">
                {formatNumber(itemCount)} {itemCount === 1 ? t('item') : t('items')}
              </span>
            </div>

            <div className="mt-6 max-h-72 space-y-4 overflow-y-auto pr-1">
              {cart.map((item) => (
                <div
                  key={item._id}
                  className="flex items-start justify-between gap-4 text-sm"
                >
                  <div className="min-w-0">
                    <p className="break-words font-semibold text-stone-100">
                      {item.name}
                    </p>

                    <p className="mt-1 text-xs text-stone-400">
                      {t('qtyLine', {
                        qty: formatNumber(item.quantity),
                        price: displayPrice(item.price),
                      })}
                    </p>
                  </div>

                  <span className="shrink-0 font-bold tabular-nums text-white">
                    ৳
                    {displayPrice(
                      Number(item.price || 0) * Number(item.quantity || 0)
                    )}
                  </span>
                </div>
              ))}
            </div>

            <div className="my-5 border-t border-dashed border-white/15" />

            <div className="flex items-center justify-between gap-3 text-sm text-stone-300">
              <span>{t('subtotal')}</span>
              <span className="font-bold tabular-nums">
                ৳{displayPrice(total)}
              </span>
            </div>

            <div className="mt-3 flex items-start justify-between gap-3 text-sm text-stone-400">
              <span>{t('delivery')}</span>
              <span className="max-w-[60%] text-right text-xs leading-5">
                {t('confirmedByRestaurant')}
              </span>
            </div>

            <div className="my-5 border-t border-white/15" />

            <div className="flex items-center justify-between gap-3">
              <span className="font-extrabold">{t('subtotal')}</span>

              <span className="text-2xl font-black tracking-tight tabular-nums">
                ৳{displayPrice(total)}
              </span>
            </div>

            <p className="mt-3 text-xs leading-5 text-stone-400">
              {t('deliveryNotIncluded')}
            </p>

            <Link
              href="/cart"
              className="mt-6 inline-flex min-h-10 items-center gap-2 text-sm font-bold text-orange-300 transition hover:text-orange-200"
            >
              <span aria-hidden="true">←</span>
              {t('editCart')}
            </Link>
          </aside>
        </div>
      )}
    </main>
  );
}
