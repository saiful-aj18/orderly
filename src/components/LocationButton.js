'use client';

/**
 * File: src/components/LocationButton.js   (NEW)
 * "Add my current location" button for checkout.
 *
 * Props:
 *   value     -> null or { lat, lng, accuracy }
 *   onChange  -> called with the new value (or null when removed)
 *   onError   -> optional, called with a message string
 *
 * Uses the browser Geolocation API (needs HTTPS in production, localhost is fine).
 */

import { useState } from 'react';
import { useLanguage } from '@/components/provider/languageproviders';
import { locationText, pick } from '@/lib/storefront-content';

export function mapsUrl(location) {
  if (!location) return '';
  return `https://www.google.com/maps?q=${location.lat},${location.lng}`;
}

export default function LocationButton({ value, onChange, onError }) {
  const { language } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const text = (key) => pick(locationText[key], language);

  function fail(key) {
    const msg = text(key);
    setMessage(msg);
    if (onError) onError(msg);
  }

  function requestLocation() {
    setMessage('');

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      fail('unsupported');
      return;
    }

    setLoading(true);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLoading(false);
        onChange({
          lat: Number(position.coords.latitude.toFixed(6)),
          lng: Number(position.coords.longitude.toFixed(6)),
          accuracy: Math.round(position.coords.accuracy || 0),
        });
      },
      (err) => {
        setLoading(false);
        if (err.code === 1) fail('denied');
        else if (err.code === 3) fail('timeout');
        else fail('unavailable');
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  }

  if (value) {
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-green-200 bg-green-50 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-bold text-green-800">
          <span aria-hidden="true">📍 </span>
          {text('added')}
          {value.accuracy ? (
            <span className="ml-1 text-xs font-semibold text-green-700">
              (±{value.accuracy} m)
            </span>
          ) : null}
        </p>

        <div className="flex items-center gap-4 text-sm font-bold">
          <a
            href={mapsUrl(value)}
            target="_blank"
            rel="noopener noreferrer"
            className="text-green-800 underline-offset-4 hover:underline"
          >
            {text('viewMap')}
          </a>

          <button
            type="button"
            onClick={() => onChange(null)}
            className="text-stone-600 underline-offset-4 hover:text-red-700 hover:underline"
          >
            {text('remove')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={requestLocation}
        disabled={loading}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-5 py-2.5 text-sm font-extrabold text-orange-800 transition hover:border-orange-300 hover:bg-orange-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-500/20 active:scale-[.99] disabled:cursor-wait disabled:opacity-70 sm:w-auto"
      >
        {loading ? (
          <span
            aria-hidden="true"
            className="h-4 w-4 animate-spin rounded-full border-2 border-orange-300 border-t-orange-700"
          />
        ) : (
          <span aria-hidden="true">📍</span>
        )}
        {loading ? text('loading') : text('button')}
      </button>

      <p className="mt-2 text-xs leading-5 text-stone-500">{text('hint')}</p>

      {message && (
        <p role="alert" className="mt-2 text-xs font-semibold leading-5 text-red-700">
          {message}
        </p>
      )}
    </div>
  );
}
