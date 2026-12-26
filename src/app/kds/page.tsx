import { redirect } from "next/navigation";
import { StandaloneKdsClient } from "@/components/rms/StandaloneKdsClient";
import { getAdminSession } from "@/lib/auth";
import { getMenuItems, getOrders } from "@/lib/db";
import { withTenantContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export default async function KdsPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/login?next=/kds");
  }
  return withTenantContext(
    undefined,
    async () => {
      const outletId = session.outletId || "OUT-01";
      return (
        <StandaloneKdsClient
          outletId={outletId}
          initialOrders={getOrders({ outletId })}
          initialMenu={getMenuItems(outletId)}
        />
      );
    },
    session.cafeId
  );
}
