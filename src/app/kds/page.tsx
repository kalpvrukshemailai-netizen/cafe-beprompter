import { redirect } from "next/navigation";
import { StandaloneKdsClient } from "@/components/rms/StandaloneKdsClient";
import { getAdminSession } from "@/lib/auth";
import { ensureStoreReady, getMenuItems, getOrders } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function KdsPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/login?next=/kds");
  }
  await ensureStoreReady();
  const outletId = session.outletId || "OUT-01";
  return (
    <StandaloneKdsClient
      outletId={outletId}
      initialOrders={getOrders({ outletId })}
      initialMenu={getMenuItems(outletId)}
    />
  );
}
