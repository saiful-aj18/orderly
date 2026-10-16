import { NextResponse } from 'next/server';
import { createAdminToken } from '@/lib/auth';

export async function POST(request) {
  try {
    const { email, password } = await request.json();
    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminEmail || !adminPassword) return NextResponse.json({ message: 'Set ADMIN_EMAIL and ADMIN_PASSWORD in .env.local.' }, { status: 500 });
    if (email !== adminEmail || password !== adminPassword) return NextResponse.json({ message: 'Email or password is incorrect.' }, { status: 401 });
    const token = await createAdminToken(email);
    const response = NextResponse.json({ success: true });
    response.cookies.set('orderly_admin', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 60 * 60 * 8 });
    return response;
  } catch (error) {
    return NextResponse.json({ message: error.message || 'Login failed.' }, { status: 500 });
  }
}
