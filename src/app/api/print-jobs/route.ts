import { NextRequest, NextResponse } from "next/server";
import {
  enqueuePrintJob,
  flushStoreToSupabase,
  getOrderById,
  getPrintJobs,
  updatePrintJobStatus,
} from "@/lib/db";
import { withTenantContext } from "@/lib/tenant";
import type { PrintJobRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return withTenantContext(req, async ({ session }) => {
    const bridgeKey = req.headers.get("x-print-bridge-key");
    const validBridge =
      Boolean(process.env.PRINT_BRIDGE_SECRET) &&
      bridgeKey === process.env.PRINT_BRIDGE_SECRET;

    if (!session && !validBridge) {
      return NextResponse.json(
        { error: "Staff login or Print Bridge key required" },
        { status: 401 }
      );
    }

    const outletId = req.nextUrl.searchParams.get("outletId") || undefined;
    const status = (req.nextUrl.searchParams.get("status") ||
      undefined) as PrintJobRecord["status"] | undefined;
    return NextResponse.json({ printJobs: getPrintJobs(outletId, status) });
  });
}

export async function POST(req: NextRequest) {
  try {
    return await withTenantContext(req, async ({ session }) => {
      if (!session) {
        return NextResponse.json(
          { error: "Staff login required" },
          { status: 401 }
        );
      }

      const body = (await req.json()) as {
        orderId?: number;
        jobType?: "kot" | "receipt";
        targetPrinter?: "kitchen" | "counter";
      };

      if (!body.orderId) {
        return NextResponse.json(
          { error: "orderId is required" },
          { status: 400 }
        );
      }

      const order = getOrderById(Number(body.orderId));
      if (!order) {
        return NextResponse.json({ error: "Order not found" }, { status: 404 });
      }

      const jobType = body.jobType || "receipt";
      const targetPrinter =
        body.targetPrinter || (jobType === "kot" ? "kitchen" : "counter");

      const job = enqueuePrintJob({
        outletId: order.outletId,
        jobType,
        targetPrinter,
        orderNumber: order.orderNumber,
        payload: {
          orderNumber: order.orderNumber,
          orderType: order.orderType,
          tableCode: order.tableCode,
          tableName: order.tableName,
          totalAmount: order.totalAmount,
          items: order.items.map((l) => ({
            itemName: l.itemName,
            quantity: l.quantity,
            station: l.station,
            lineTotal: l.lineTotal,
            specialInstructions: l.specialInstructions,
          })),
        },
      });
      await flushStoreToSupabase();
      return NextResponse.json({ printJob: job }, { status: 201 });
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to queue print job" },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  return withTenantContext(req, async ({ session }) => {
    const bridgeKey = req.headers.get("x-print-bridge-key");
    const validBridge =
      Boolean(process.env.PRINT_BRIDGE_SECRET) &&
      bridgeKey === process.env.PRINT_BRIDGE_SECRET;

    if (!session && !validBridge) {
      return NextResponse.json(
        { error: "Staff login or Print Bridge key required" },
        { status: 401 }
      );
    }

    const body = (await req.json()) as {
      id?: number;
      status?: PrintJobRecord["status"];
    };
    if (!body.id || !body.status) {
      return NextResponse.json(
        { error: "id and status are required" },
        { status: 400 }
      );
    }
    const updated = updatePrintJobStatus(Number(body.id), body.status);
    if (!updated) {
      return NextResponse.json(
        { error: "Print job not found" },
        { status: 404 }
      );
    }
    await flushStoreToSupabase();
    return NextResponse.json({ printJob: updated });
  });
}
