import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import DeliveryMan from '@/models/DeliveryMan';
import { requireDeliveryMan } from '@/lib/delivery-guard';
export async function GET() {
  try {
    const session = await requireDeliveryMan();
    await connectDB();
    const rider = await DeliveryMan.findById(session.sub).select('name email phone isActive').lean();
    if (!rider || !rider.isActive) return NextResponse.json({ message: 'Delivery account is inactive.' }, { status: 401 });
    return NextResponse.json({ rider: { ...rider, id: String(rider._id), _id: undefined } });
  } catch (error) {
    return NextResponse.json({ message: 'Delivery authentication required.' }, { status: error.message === 'UNAUTHORIZED' ? 401 : 500 });
  }
}
