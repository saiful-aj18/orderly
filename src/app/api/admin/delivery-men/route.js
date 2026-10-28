import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { connectDB } from '@/lib/mongodb';
import { requireAdmin } from '@/lib/admin-guard';
import DeliveryMan from '@/models/DeliveryMan';

export const runtime = 'nodejs';
export async function GET() {
  try {
    await requireAdmin();
    await connectDB();
    const riders = await DeliveryMan.find().select('name email phone isActive createdAt').sort({ createdAt: -1 }).lean();
    return NextResponse.json({ deliveryMen: riders.map((r) => ({ ...r, id: String(r._id), _id: undefined })) });
  } catch (error) {
    return NextResponse.json({ message: error.message === 'UNAUTHORIZED' ? 'Admin authentication required.' : 'Could not load delivery staff.' }, { status: error.message === 'UNAUTHORIZED' ? 401 : 500 });
  }
}

export async function POST(request) {
  try {
    const admin = await requireAdmin();
    const body = await request.json().catch(() => null);
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const phone = typeof body?.phone === 'string' ? body.phone.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    if (name.length < 2 || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || phone.length < 7 || phone.length > 30 || password.length < 10 || password.length > 128) {
      return NextResponse.json({ message: 'Provide a valid name, email, phone, and password (10–128 characters).' }, { status: 400 });
    }
    await connectDB();
    const exists = await DeliveryMan.findOne({ email }).select('_id').lean();
    if (exists) return NextResponse.json({ message: 'A delivery account with this email already exists.' }, { status: 409 });
    const rider = await DeliveryMan.create({ name, email, phone, passwordHash: await bcrypt.hash(password, 12) });
    console.info(`Delivery account created by ${String(admin.email || 'admin')}: ${rider._id}`);
    return NextResponse.json({ success: true, deliveryMan: { id: String(rider._id), name: rider.name, email: rider.email, phone: rider.phone, isActive: rider.isActive } }, { status: 201 });
  } catch (error) {
    if (error.code === 11000) return NextResponse.json({ message: 'A delivery account with this email already exists.' }, { status: 409 });
    return NextResponse.json({ message: error.message === 'UNAUTHORIZED' ? 'Admin authentication required.' : 'Could not create delivery account.' }, { status: error.message === 'UNAUTHORIZED' ? 401 : 500 });
  }
}
