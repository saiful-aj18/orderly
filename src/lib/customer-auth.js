import { SignJWT, jwtVerify } from 'jose';

function secret() {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < 32) throw new Error('JWT_SECRET must be at least 32 characters long.');
  return new TextEncoder().encode(value);
}

export async function createCustomerToken(customer) {
  return new SignJWT({ sub: String(customer._id), email: customer.email, role: 'customer' })
    .setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('7d').sign(secret());
}

export async function verifyCustomerToken(token) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (payload.role !== 'customer' || !payload.sub) return null;
    return payload;
  } catch { return null; }
}
