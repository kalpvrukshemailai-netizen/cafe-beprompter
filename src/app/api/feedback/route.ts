import { NextRequest, NextResponse } from "next/server";
import { createFeedback, flushStoreToSupabase, getFeedback } from "@/lib/db";
import { withTenantContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return withTenantContext(req, async () => {
    return NextResponse.json({ feedback: getFeedback() });
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      cafeId?: string;
      cafeSlug?: string;
      orderId?: number | null;
      tableCode: string;
      customerName?: string;
      customerPhone?: string;
      rating: number;
      comment?: string;
    };
    return await withTenantContext(
      req,
      async () => {
        if (!body.tableCode || typeof body.rating !== "number") {
          return NextResponse.json(
            { error: "tableCode and rating are required" },
            { status: 400 }
          );
        }
        const entry = createFeedback(body);
        await flushStoreToSupabase();
        return NextResponse.json({ feedback: entry }, { status: 201 });
      },
      body.cafeSlug || body.cafeId
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to submit feedback" },
      { status: 400 }
    );
  }
}
