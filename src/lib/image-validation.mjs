/**
 * Image validation helpers (pure, no dependencies — safe to import from
 * Node route handlers and from node:test).
 *
 * Two separate problems are covered here:
 *  1. Uploads: a client-supplied MIME type (`file.type`) is just a string
 *     the browser sends and can be spoofed. The real file type must be
 *     decided from the file's magic bytes.
 *  2. Product image URLs: an admin-supplied URL is rendered with
 *     next/image and stored in the DB. It must be http(s), must not carry
 *     credentials, and must not point at localhost / private networks
 *     (that would let the image optimizer fetch internal services).
 */

export const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
];

/**
 * Detect the real image type from the first bytes of a file.
 * Returns the MIME type, or null when the bytes do not match any
 * allowed image format.
 */
export function detectImageType(buffer) {
  if (!buffer || buffer.length < 12) return null;
  const b = buffer;
  // JPEG: FF D8 FF
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
    b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a
  ) {
    return 'image/png';
  }
  // WebP: RIFF xxxx WEBP
  if (
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50
  ) {
    return 'image/webp';
  }
  // AVIF: .... ftyp avif / avis (bytes 4-7 are "ftyp", 8-11 are the brand)
  if (
    b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70 &&
    b[8] === 0x61 && b[9] === 0x76 && b[10] === 0x69 &&
    (b[11] === 0x66 || b[11] === 0x73)
  ) {
    return 'image/avif';
  }
  return null;
}

function isPrivateHostname(hostname) {
  const host = String(hostname || '').toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost')) return true;
  if (host === '::1' || host === '[::1]') return true;
  // IPv4 private / loopback / link-local ranges.
  const m = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 0) return true;
  }
  return false;
}

/**
 * Is this a safe product image URL?
 * - Relative paths ("/images/…") are fine — they stay on this site.
 * - Absolute URLs must be https, carry no username/password, and must
 *   not point at localhost or a private network.
 * - javascript:, data:, blob:, file: and friends are rejected.
 */
export function isSafeProductImageUrl(value) {
  if (typeof value !== 'string') return false;
  const url = value.trim();
  if (!url || url.length > 2048) return false;
  if (url.startsWith('/')) return !url.startsWith('//');
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;
  if (isPrivateHostname(parsed.hostname)) return false;
  return true;
}

/** Cloudinary public IDs are path-like: letters, digits, _ - / only. */
export function isValidImagePublicId(value) {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 200 &&
    /^[A-Za-z0-9/_-]+$/.test(value)
  );
}
