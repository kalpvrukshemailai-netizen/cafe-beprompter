import { notFound } from "next/navigation";
import { CustomerTableClient } from "@/components/CustomerTableClient";
import {
  getCategories,
  getMenuItems,
  getOrders,
  getSettings,
  getTables,
  getWaiterCalls,
} from "@/lib/db";
import { computeKitchenQueue, toCustomerQueueSummary } from "@/lib/queue";
import { withTenantContext } from "@/lib/tenant";
import type { TableInfo } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function TenantMenuPage({
  params,
}: {
  params: Promise<{ cafeSlug: string }>;
}) {
  const { cafeSlug } = await params;

  try {
    return await withTenantContext(
      undefined,
      async () => {
        const tables = getTables();
        const emptyTable: TableInfo = {
          id: 0,
          outletId: "OUT-01",
          code: "COUNTER",
          name: "No Table (Keep Empty)",
          zone: "Counter / Dine-In",
          seats: 1,
          status: "available",
          seatedAt: null,
          guestName: null,
          partySize: null,
          assignedWaiter: null,
          mergedWithCode: null,
        };

        const categories = getCategories();
        const items = getMenuItems();
        const orders = getOrders({ tableCode: "COUNTER" }).filter(
          (o) => o.status !== "cancelled"
        );
        const waiterCalls = getWaiterCalls(true).filter(
          (w) => w.tableCode === "COUNTER"
        );
        const settings = getSettings();
        const queueSummary = toCustomerQueueSummary(
          computeKitchenQueue(getOrders({ outletId: "OUT-01" }), items)
        );

        return (
          <CustomerTableClient
            initialTable={emptyTable}
            allTables={tables}
            allowTableSelect={true}
            initialCategories={categories}
            initialItems={items}
            initialOrders={orders}
            initialWaiterCalls={waiterCalls}
            initialSettings={settings}
            initialQueueSummary={queueSummary}
          />
        );
      },
      cafeSlug
    );
  } catch {
    notFound();
  }
}
