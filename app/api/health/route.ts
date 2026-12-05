import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const timestamp = new Date().toISOString();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      service: "bersihinnih",
      status: "ok",
      database: "connected",
      timestamp,
    });
  } catch {
    return NextResponse.json(
      {
        service: "bersihinnih",
        status: "degraded",
        database: "disconnected",
        timestamp,
      },
      { status: 503 },
    );
  }
}
