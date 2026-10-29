import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { connectDB } from '@/lib/mongodb';
import Customer from '@/models/Customer';
import { createCustomerToken } from '@/lib/customer-auth';
import { checkRateLimit } from '@/lib/rate-limit';

export async function POST(request) {
  try {
    const limit = await checkRateLimit(request, 'customer-register');
    if (!limit.success) return NextResponse.json({ message: 'Too many attempts. Try again later.' }, { status: 429 });
    const body = await request.json().catch(() => null);
    if (!body || typeof body.name !== 'string' || typeof body.email !== 'string' || typeof body.password !== 'string') {
      return NextResponse.json({ message: 'Name, email and password are required.' }, { status: 400 });
    }
    const name = body.name.trim();
    const email = body.email.trim().toLowerCase();
    const password = body.password;
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    if (name.length < 2 || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || password.length < 8 || password.length > 128 || (phone && !/^[+\d][\d\s()-]{5,29}$/.test(phone))) {
      return NextResponse.json({ message: 'Check your details. Password must be 8–128 characters.' }, { status: 400 });
    }
    await connectDB();
    const exists = await Customer.exists({ email });
    if (exists) return NextResponse.json({ message: 'An account with this email already exists.' }, { status: 409 });
    const customer = await Customer.create({ name, email, phone, passwordHash: await bcrypt.hash(password, 12) });
    const token = await createCustomerToken(customer);
    const response = NextResponse.json({ success: true, customer: { id: String(customer._id), name: customer.name, email: customer.email, phone: customer.phone } }, { status: 201 });
    response.cookies.set('orderly_customer', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 7 });
    return response;
  } catch (error) {
    if (error?.code === 11000) return NextResponse.json({ message: 'An account with this email already exists.' }, { status: 409 });
    console.error('Customer registration failed:', error);
    return NextResponse.json({ message: 'Registration is temporarily unavailable.' }, { status: 500 });
  }
}
