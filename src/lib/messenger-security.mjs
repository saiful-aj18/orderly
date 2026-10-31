/**
 * Webhook security helpers (pure: only Node's crypto).
 * Meta signs every webhook POST with the App Secret:
 *   X-Hub-Signature-256: sha256=<hex HMAC-SHA256 of the RAW request body>
 */
import crypto from 'node:crypto';

/** Constant-time string comparison (different lengths are simply "not equal"). */
export function safeEqual(a, b) {
  const left = Buffer.from(String(a ?? ''));
  const right = Buffer.from(String(b ?? ''));
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

export function signBody(rawBody, appSecret) {
  return `sha256=${crypto.createHmac('sha256', appSecret).update(rawBody, 'utf8').digest('hex')}`;
}

/** True only when the header matches the HMAC of the raw body. Missing secret or header = false. */
export function verifySignature(rawBody, header, appSecret) {
  if (!appSecret || typeof header !== 'string' || !header.startsWith('sha256=')) return false;
  return safeEqual(signBody(rawBody, appSecret), header.trim());
}

/** Proof that a Graph API call comes from the app that owns the token (optional extra protection). */
export function appSecretProof(accessToken, appSecret) {
  return crypto.createHmac('sha256', appSecret).update(accessToken, 'utf8').digest('hex');
}
