import { redirect } from "next/navigation";
import { DashboardClient, type RmsTabId } from "@/components/DashboardClient";
import { getAdminSession } from "@/lib/auth";
import {
  getActivityLogs,
  getAnalyticsSummary,
  getCampaigns,
  getCategories,
  getCoupons,
  getCustomers,
  getFeedback,
  getInventory,
  getMenuItems,
  getOrders,
  getOutlets,
  getPetpoojaLogs,
  getPrintJobs,
  getRecipes,
  getReservations,
  getSettings,
  getStaff,
  getStockMovements,
  getSuppliers,
  getTables,
  getWaiterCalls,
  getWaitlist,
} from "@/lib/db";
import { withTenantContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await getAdminSession();
  if (!session) {
    redirect("/login?next=/dashboard");
  }

  return withTenantContext(
    undefined,
    async () => {
      const params = await searchParams;
      const outletId = session.outletId || "OUT-01";

      return (
        <DashboardClient
          currentUser={{
            email: session.email,
            name: session.name,
            role: session.role,
            outletId,
          }}
          initialTab={(params.tab as RmsTabId) || undefined}
          initialOutlets={getOutlets()}
          initialSettings={getSettings()}
          initialTables={getTables(outletId)}
          initialCategories={getCategories()}
          initialMenu={getMenuItems(outletId)}
          initialOrders={getOrders({ outletId })}
          initialWaiterCalls={getWaiterCalls(false, outletId)}
          initialReservations={getReservations(outletId)}
          initialWaitlist={getWaitlist(outletId)}
          initialInventory={getInventory(outletId)}
          initialSuppliers={getSuppliers(outletId)}
      initialPrintJobs={getPrintJobs(outletId)}
          initialRecipes={getRecipes()}
          initialMovements={getStockMovements(outletId)}
          initialCoupons={getCoupons()}
          initialCampaigns={getCampaigns()}
          initialStaff={getStaff(outletId)}
          initialActivityLogs={getActivityLogs(outletId)}
          initialAnalytics={getAnalyticsSummary(outletId)}
          initialFeedback={getFeedback(outletId)}
          initialCustomers={getCustomers()}
          initialLogs={getPetpoojaLogs()}
        />
      );
    },
    session.cafeId
  );
}
