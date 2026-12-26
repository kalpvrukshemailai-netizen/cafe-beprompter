import Link from "next/link";
import { notFound } from "next/navigation";
import { CustomerTableClient } from "@/components/CustomerTableClient";
import {
  getCategories,
  getMenuItems,
  getOrders,
  getSettings,
  getTableByCode,
  getWaiterCalls,
} from "@/lib/db";
import { computeKitchenQueue, toCustomerQueueSummary } from "@/lib/queue";
import { withTenantContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export default async function TenantTableOrderingPage({
  params,
}: {
  params: Promise<{ cafeSlug: string; tableCode: string }>;
}) {
  const { cafeSlug, tableCode } = await params;

  try {
    return await withTenantContext(
      undefined,
      async () => {
        const table = getTableByCode(tableCode);
        if (!table) {
          return (
            <div className="flex min-h-screen flex-col items-center justify-center bg-[#fbf8f3] p-6 text-center">
              <h1 className="text-2xl font-bold text-stone-900">
                Table &ldquo;{tableCode}&rdquo; not found
              </h1>
              <p className="mt-2 text-sm text-stone-600">
                Please scan a valid table QR code or pick a table from the cafe launcher.
              </p>
              <Link
                href={`/c/${encodeURIComponent(cafeSlug)}`}
                className="mt-4 rounded-xl bg-amber-800 px-4 py-2 text-sm font-semibold text-white"
              >
                Back to Table Launcher
              </Link>
            </div>
          );
        }

        const categories = getCategories();
        const items = getMenuItems();
        const orders = getOrders({ tableCode: table.code }).filter(
          (o) => o.status !== "cancelled"
        );
        const waiterCalls = getWaiterCalls(true).filter(
          (w) => w.tableCode.toUpperCase() === table.code.toUpperCase()
        );
        const settings = getSettings();
        const queueSummary = toCustomerQueueSummary(
          computeKitchenQueue(getOrders({ outletId: table.outletId }), items)
        );

        return (
          <CustomerTableClient
            initialTable={table}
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
