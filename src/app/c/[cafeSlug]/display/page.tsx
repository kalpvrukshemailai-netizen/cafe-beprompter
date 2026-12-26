import { notFound } from "next/navigation";
import { TokenDisplayClient } from "@/components/rms/TokenDisplayClient";
import { getMenuItems, getOrders, getSettings } from "@/lib/db";
import { computeKitchenQueue } from "@/lib/queue";
import { withTenantContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export default async function TenantTokenDisplayPage({
  params,
}: {
  params: Promise<{ cafeSlug: string }>;
}) {
  const { cafeSlug } = await params;
  try {
    return await withTenantContext(
      undefined,
      async ({ cafeId }) => {
        const outletId = "OUT-01";
        const orders = getOrders({ outletId });
        const menu = getMenuItems(outletId);
        const settings = getSettings();
        const snapshot = computeKitchenQueue(orders, menu);

        return (
          <TokenDisplayClient
            cafeId={cafeId}
            cafeName={settings.cafeName}
            cafeLogoUrl={settings.logoUrl}
            outletId={outletId}
            initialPreparing={snapshot.queuedOrders.map((q) => ({
              orderId: q.order.id,
              orderNumber: q.order.orderNumber,
              queueNumber: q.queueNumber,
              orderType: q.order.orderType,
              tableCode: q.order.tableCode,
              status: q.order.status,
              estimatedWaitMins: q.estimatedWaitMins,
              estimatedReadyAt: q.estimatedReadyAt,
              itemCount: q.totalItemQty,
            }))}
            initialReady={orders
              .filter((o) => o.status === "ready")
              .map((o) => ({
                orderId: o.id,
                orderNumber: o.orderNumber,
                orderType: o.orderType,
                tableCode: o.tableCode,
                updatedAt: o.updatedAt,
              }))}
          />
        );
      },
      cafeSlug
    );
  } catch {
    notFound();
  }
}
