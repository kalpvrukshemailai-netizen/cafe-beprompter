import { NextRequest, NextResponse } from "next/server";
import { canAccess } from "@/lib/auth";
import { flushStoreToSupabase, logActivity, mergeOrders } from "@/lib/db";
import { publishRealtime } from "@/lib/events";
import { withTenantContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      primaryOrderId?: number;
      secondaryOrderIds?: number[];
    };

    return await withTenantContext(req, async ({ session }) => {
      if (
        !session ||
        !canAccess(session.role, ["owner", "manager", "cashier", "waiter"])
      ) {
        return NextResponse.json(
          { error: "Billing / Floor staff login required to merge bills" },
          { status: 403 }
        );
      }

      if (
        !body.primaryOrderId ||
        !Array.isArray(body.secondaryOrderIds) ||
        body.secondaryOrderIds.length === 0
      ) {
        return NextResponse.json(
          { error: "Select primaryOrderId and at least one order to merge" },
          { status: 400 }
        );
      }

      const merged = mergeOrders(
        Number(body.primaryOrderId),
        body.secondaryOrderIds.map(Number)
      );

      logActivity({
        outletId: merged.outletId,
        actorName: session.name,
        actorRole: session.role,
        action: "ORDERS_MERGED",
        details: `Merged ${body.secondaryOrderIds.length} order(s) into ${merged.orderNumber} (Total ₹${merged.totalAmount})`,
      });

      publishRealtime("order_updated", merged.tableCode, {
        orderId: merged.id,
        merged: true,
      });
      publishRealtime("table_updated", merged.tableCode, {});
      await flushStoreToSupabase();

      return NextResponse.json({ order: merged });
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to merge bills" },
      { status: 400 }
    );
  }
}
