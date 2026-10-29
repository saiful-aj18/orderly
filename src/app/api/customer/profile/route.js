import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import Customer from '@/models/Customer';
import { checkRateLimit } from '@/lib/rate-limit';
import { getCustomerSession } from '@/lib/customer-guard';

export const runtime = 'nodejs';

const PHONE_PATTERN = /^[+\d][\d\s()-]{5,29}$/;

// Update name, phone and saved delivery addresses (max 5). Email and role cannot be changed here.
export async function PATCH(request) {
  try {
    const limit = await checkRateLimit(request, 'profile');
    if (!limit.success) {
      return NextResponse.json({ message: 'Too many requests. Try again later.' }, { status: 429 });
    }

    const customer = await getCustomerSession({ select: '_id' });
    if (!customer) return NextResponse.json({ message: 'Please sign in first.' }, { status: 401 });

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ message: 'Invalid request.' }, { status: 400 });
    }

    const updates = {};

    if (body.name !== undefined) {
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (name.length < 2 || name.length > 100) {
        return NextResponse.json({ message: 'Name must be 2–100 characters.' }, { status: 400 });
      }
      updates.name = name;
    }

    if (body.phone !== undefined) {
      const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
      if (phone && !PHONE_PATTERN.test(phone)) {
        return NextResponse.json({ message: 'Enter a valid phone number.' }, { status: 400 });
      }
      updates.phone = phone;
    }

    if (body.addresses !== undefined) {
      if (!Array.isArray(body.addresses) || body.addresses.length > 5) {
        return NextResponse.json({ message: 'You can save up to 5 addresses.' }, { status: 400 });
      }

      const addresses = [];
      for (const entry of body.addresses) {
        const label = typeof entry?.label === 'string' ? entry.label.trim() : 'Home';
        const address = typeof entry?.address === 'string' ? entry.address.trim() : '';
        if (address.length < 5 || address.length > 500 || label.length > 40) {
          return NextResponse.json({ message: 'Each address must be 5–500 characters (label up to 40).' }, { status: 400 });
        }
        addresses.push({ label: label || 'Home', address, isDefault: entry?.isDefault === true });
      }

      // Exactly one default when there is at least one address.
      const firstDefault = addresses.findIndex((item) => item.isDefault);
      addresses.forEach((item, index) => { item.isDefault = addresses.length > 0 && index === (firstDefault === -1 ? 0 : firstDefault); });
      updates.addresses = addresses;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ message: 'Nothing to update.' }, { status: 400 });
    }

    await connectDB();
    const updated = await Customer.findByIdAndUpdate(customer._id, { $set: updates }, { new: true, runValidators: true })
      .select('name email phone addresses')
      .lean();

    return NextResponse.json({ success: true, customer: { ...updated, id: String(updated._id), _id: undefined } });
  } catch (error) {
    console.error('Profile update failed:', error);
    return NextResponse.json({ message: 'Could not update your profile.' }, { status: 500 });
  }
}
