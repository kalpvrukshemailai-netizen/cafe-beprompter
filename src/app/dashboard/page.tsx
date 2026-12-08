import { redirect } from "next/navigation";
import { DashboardClient } from "@/components/DashboardClient";
import { getAdminSession } from "@/lib/auth";
import {
  getAnalyticsSummary,
  getCategories,
  getCustomers,
  getFeedback,
  getMenuItems,
  getOrders,
  getPetpoojaLogs,
  getSettings,
  getTables,
  getWaiterCalls,
} from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/login?next=/dashboard");
  }

  return (
    <DashboardClient
      adminEmail={session.email}
      initialSettings={getSettings()}
      initialTables={getTables()}
      initialCategories={getCategories()}
      initialMenu={getMenuItems()}
      initialOrders={getOrders()}
      initialWaiterCalls={getWaiterCalls()}
      initialAnalytics={getAnalyticsSummary()}
      initialFeedback={getFeedback()}
      initialCustomers={getCustomers()}
      initialLogs={getPetpoojaLogs()}
    />
  );
}
