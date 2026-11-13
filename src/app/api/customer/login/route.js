import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { connectDB } from '@/lib/mongodb';
import Customer from '@/models/Customer';
import { createCustomerToken } from '@/lib/customer-auth';
import { checkRateLimit } from '@/lib/rate-limit';

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body.email !== 'string' || typeof body.password !== 'string' || body.email.length > 254 || body.password.length > 128) return NextResponse.json({ message: 'Email or password is incorrect.' }, { status: 400 });
    // Per (IP, email) bucket — IP rotation alone cannot brute-force one account (C2).
    const limit = await checkRateLimit(request, 'customer-login', body.email);
    if (!limit.success) return NextResponse.json({ message: 'Too many attempts. Try again later.' }, { status: 429 });
    await connectDB();
    const customer = await Customer.findOne({ email: body.email.trim().toLowerCase() }).select('+passwordHash');
    if (!customer || !customer.isActive || !(await bcrypt.compare(body.password, customer.passwordHash))) return NextResponse.json({ message: 'Email or password is incorrect.' }, { status: 401 });
    const token = await createCustomerToken(customer);
    const response = NextResponse.json({ success: true, customer: { id: String(customer._id), name: customer.name, email: customer.email, phone: customer.phone } });
    response.cookies.set('orderly_customer', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 7 });
    return response;
  } catch (error) {
    console.error('Customer login failed:', error);
    return NextResponse.json({ message: 'Login is temporarily unavailable.' }, { status: 500 });
  }
}
