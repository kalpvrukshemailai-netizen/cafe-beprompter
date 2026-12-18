import { NextRequest, NextResponse } from "next/server";
import {
  createFeedback,
  ensureStoreReady,
  flushStoreToSupabase,
  getFeedback,
} from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureStoreReady();
  return NextResponse.json({ feedback: getFeedback() });
}

export async function POST(req: NextRequest) {
  try {
    await ensureStoreReady();
    const body = (await req.json()) as {
      orderId?: number | null;
      tableCode: string;
      customerName?: string;
      customerPhone?: string;
      rating: number;
      comment?: string;
    };
    if (!body.tableCode || typeof body.rating !== "number") {
      return NextResponse.json(
        { error: "tableCode and rating are required" },
        { status: 400 }
      );
    }
    const entry = createFeedback(body);
    await flushStoreToSupabase();
    return NextResponse.json({ feedback: entry }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to submit feedback" },
      { status: 400 }
    );
  }
}
