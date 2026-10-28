import { SignJWT, jwtVerify } from 'jose';

function secret() {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < 32) throw new Error('JWT_SECRET must be at least 32 characters long.');
  return new TextEncoder().encode(value);
}

export async function createDeliveryToken(rider) {
  return new SignJWT({ sub: String(rider._id), email: rider.email, role: 'delivery' })
    .setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('8h').sign(secret());
}

export async function verifyDeliveryToken(token) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload.role === 'delivery' && payload.sub ? payload : null;
  } catch { return null; }
}
