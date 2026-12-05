import { NextResponse } from "next/server";
import { expireAndCleanupOrders } from "@/lib/order-expiry";

export async function POST(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (cronSecret) {
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const result = await expireAndCleanupOrders();
  return NextResponse.json({ ok: true, ...result });
}
