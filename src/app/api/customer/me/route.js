import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { connectDB } from '@/lib/mongodb';
import Customer from '@/models/Customer';
import { verifyCustomerToken } from '@/lib/customer-auth';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const payload = await verifyCustomerToken(cookieStore.get('orderly_customer')?.value);
    if (!payload) return NextResponse.json({ customer: null }, { status: 401 });
    await connectDB();
    const customer = await Customer.findOne({ _id: payload.sub, isActive: true }).select('name email phone addresses createdAt').lean();
    if (!customer) return NextResponse.json({ customer: null }, { status: 401 });
    return NextResponse.json({ customer: { ...customer, id: String(customer._id), _id: undefined } });
  } catch (error) {
    console.error('Customer session lookup failed:', error);
    return NextResponse.json({ message: 'Unable to verify customer session.' }, { status: 500 });
  }
}
