import { NextResponse } from 'next/server';
import { getCustomerSession } from '@/lib/customer-guard';

export async function GET() {
  try {
    const customer = await getCustomerSession({ select: 'name email phone addresses createdAt' });
    if (!customer) return NextResponse.json({ customer: null }, { status: 401 });
    return NextResponse.json({ customer: { ...customer, id: String(customer._id), _id: undefined } });
  } catch (error) {
    console.error('Customer session lookup failed:', error);
    return NextResponse.json({ message: 'Unable to verify customer session.' }, { status: 500 });
  }
}
