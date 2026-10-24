
import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import Order from '@/models/Order';
import { checkRateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function jsonError(message, status) {
  return NextResponse.json({ error: message }, { status });
}

function normalizePhone(value) {
  let digits = String(value || '').replace(/\D/g, '');

  // Normalize Bangladesh country code to local 11-digit format.
  if (digits.startsWith('00880')) {
    digits = digits.slice(2);
  }

  if (digits.startsWith('880')) {
    digits = `0${digits.slice(3)}`;
  }

  return digits;
}

export async function POST(request) {
  try {
    let limit;

    try {
      limit = await checkRateLimit(
        request,
        'ai-order-status'
      );
    } catch (error) {
      console.error(
        'Order status rate limiter error:',
        error?.message
      );

      return jsonError(
        'Order status service temporarily unavailable.',
        503
      );
    }

    if (!limit.success) {
      return NextResponse.json(
        {
          error:
            'অনেকবার চেষ্টা করা হয়েছে। একটু পরে আবার চেষ্টা করুন।',
        },
        {
          status: 429,
          headers: {
            'Retry-After': String(limit.retryAfter || 60),
          },
        }
      );
    }

    const body = await request.json().catch(() => null);

    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body)
    ) {
      return jsonError('সঠিক তথ্য দিন।', 400);
    }

    const orderId = String(body.orderId || '').trim();
    const phone = normalizePhone(body.phone);

    if (!mongoose.isValidObjectId(orderId)) {
      return jsonError('সঠিক Order ID দিন।', 400);
    }

    if (!/^01[3-9]\d{8}$/.test(phone)) {
      return jsonError(
        'সঠিক বাংলাদেশি ফোন নম্বর দিন।',
        400
      );
    }

    if (!process.env.MONGODB_URI) {
      return jsonError(
        'Order database is not configured.',
        503
      );
    }

    await connectDB();

    // Query the order by ID first.
    const order = await Order.findById(orderId)
      .select('customer.phone status total createdAt')
      .lean();

    if (!order) {
      return jsonError(
        'এই Order ID-তে কোনো order পাওয়া যায়নি।',
        404
      );
    }

    const savedPhone = normalizePhone(
      order.customer?.phone
    );

    // Compare normalized phone numbers.
    if (!savedPhone || savedPhone !== phone) {
      return jsonError(
        'Order ID বা ফোন নম্বর মেলেনি। Checkout-এ দেওয়া নম্বর ব্যবহার করুন।',
        404
      );
    }

    const statusLabels = {
      pending: 'Pending / অপেক্ষমাণ',
      confirmed: 'Confirmed / নিশ্চিত',
      preparing: 'Preparing / তৈরি হচ্ছে',
      shipped: 'Shipped / পাঠানো হয়েছে',
      out_for_delivery: 'Out for delivery / ডেলিভারিতে আছে',
      delivered: 'Delivered / পৌঁছে দেওয়া হয়েছে',
      completed: 'Completed / সম্পন্ন',
      cancelled: 'Cancelled / বাতিল',
    };

    return NextResponse.json({
      order: {
        orderId: String(order._id),
        status: order.status,
        statusLabel:
          statusLabels[order.status] || order.status,
        total: Number(order.total || 0),
        createdAt: order.createdAt || null,
      },
    });
  } catch (error) {
    console.error('Order status lookup error:', {
      message: error?.message,
      code: error?.code,
    });

    return jsonError(
      'এখন order status যাচাই করা যাচ্ছে না। একটু পরে চেষ্টা করুন।',
      500
    );
  }
}
