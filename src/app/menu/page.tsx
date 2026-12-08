import { CustomerTableClient } from "@/components/CustomerTableClient";
import {
  getCategories,
  getMenuItems,
  getOrders,
  getSettings,
  getTables,
  getWaiterCalls,
} from "@/lib/db";

export const dynamic = "force-dynamic";

export default function MenuPage() {
  const tables = getTables();
  const defaultTable = tables[0];
  const categories = getCategories();
  const items = getMenuItems();
  const orders = getOrders({ tableCode: defaultTable.code }).filter(
    (o) => o.status !== "cancelled"
  );
  const waiterCalls = getWaiterCalls(true).filter(
    (w) => w.tableCode.toUpperCase() === defaultTable.code.toUpperCase()
  );
  const settings = getSettings();

  return (
    <CustomerTableClient
      initialTable={defaultTable}
      allTables={tables}
      allowTableSelect={true}
      initialCategories={categories}
      initialItems={items}
      initialOrders={orders}
      initialWaiterCalls={waiterCalls}
      initialSettings={settings}
    />
  );
}
