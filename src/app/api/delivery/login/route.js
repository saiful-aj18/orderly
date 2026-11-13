import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { connectDB } from '@/lib/mongodb';
import DeliveryMan from '@/models/DeliveryMan';
import { createDeliveryToken } from '@/lib/delivery-auth';
import { checkRateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body.email !== 'string' || typeof body.password !== 'string' || body.email.length > 254 || body.password.length > 128) return NextResponse.json({ message: 'Email or password is incorrect.' }, { status: 400 });
    // Per (IP, email) bucket — IP rotation alone cannot brute-force one account (C2).
    const limit = await checkRateLimit(request, 'delivery-login', body.email);
    if (!limit.success) return NextResponse.json({ message: 'Too many attempts. Try again later.' }, { status: 429 });
    await connectDB();
    const rider = await DeliveryMan.findOne({ email: body.email.trim().toLowerCase() }).select('+passwordHash');
    if (!rider || !rider.isActive || !(await bcrypt.compare(body.password, rider.passwordHash))) return NextResponse.json({ message: 'Email or password is incorrect.' }, { status: 401 });
    const token = await createDeliveryToken(rider);
    const response = NextResponse.json({ success: true, rider: { id: String(rider._id), name: rider.name, email: rider.email, phone: rider.phone } });
    response.cookies.set('orderly_delivery', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 60 * 60 * 8 });
    return response;
  } catch (error) {
    console.error('Delivery login failed:', error);
    return NextResponse.json({ message: 'Delivery login is temporarily unavailable.' }, { status: 500 });
  }
}
