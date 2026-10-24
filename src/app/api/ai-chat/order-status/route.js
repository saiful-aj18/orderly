import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import Order from "@/models/Order";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  try {
    let limit;
    try {
      limit = await checkRateLimit(request, "ai-order-status");
    } catch {
      return NextResponse.json({ error: "Order status service temporarily unavailable." }, { status: 503 });
    }
    if (!limit.success) {
      return NextResponse.json({ error: "অনেকবার চেষ্টা করা হয়েছে। একটু পরে আবার চেষ্টা করুন।" }, { status: 429 });
    }

    const body = await request.json().catch(() => null);
    const orderId = String(body?.orderId || "").trim();
    const phone = String(body?.phone || "").trim();
    const normalizedPhone = phone.replace(/\D/g, "");

    if (!mongoose.isValidObjectId(orderId) || normalizedPhone.length < 8 || normalizedPhone.length > 15) {
      return NextResponse.json({ error: "সঠিক Order ID এবং ফোন নম্বর দিন।" }, { status: 400 });
    }

    await connectDB();
    const order = await Order.findById(orderId).select("customer.phone status total createdAt").lean();
    if (!order) {
      return NextResponse.json({ error: "এই Order ID-তে কোনো order পাওয়া যায়নি।" }, { status: 404 });
    }

    const savedPhone = String(order.customer?.phone || "").replace(/\D/g, "");
    const tailMatch = savedPhone.length >= 8 && normalizedPhone.length >= 8 &&
      savedPhone.slice(-10) === normalizedPhone.slice(-10);

    if (!tailMatch) {
      return NextResponse.json({ error: "Order ID বা ফোন নম্বর মেলেনি।" }, { status: 404 });
    }

    return NextResponse.json({
      order: {
        orderId,
        status: order.status,
        total: order.total,
        createdAt: order.createdAt,
      },
    });
  } catch (error) {
    console.error("Order status lookup error:", error?.message || error);
    return NextResponse.json({ error: "এখন order status যাচাই করা যাচ্ছে না।" }, { status: 500 });
  }
}
