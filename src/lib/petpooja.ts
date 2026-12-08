import {
  addPetpoojaLog,
  getMenuItems,
  getOrderByNumber,
  getSettings,
  updateOrderPayment,
  updateOrderPetpoojaSync,
  updateOrderStatus,
  updateSettings,
} from "./db";
import { publishRealtime } from "./events";
import type { OrderRecord, OrderStatus } from "./types";

interface PetpoojaOrderPayload {
  app_key: string;
  app_secret: string;
  access_token: string;
  OrderInfo: {
    Restaurant: {
      resID: string;
    };
    Customer: {
      name: string;
      phone: string;
    };
    Order: {
      orderID: string;
      order_type: "D"; // Dine-in
      table_no: string;
      payment_type: "ONLINE" | "CASH" | "PENDING";
      total: number;
      tax_total: number;
      service_charge: number;
      discount_total: number;
      created_on: string;
    };
    OrderItem: Array<{
      id: string;
      name: string;
      price: number;
      quantity: number;
      special_notes: string;
      addon: Array<{ name: string; price: number }>;
    }>;
  };
}

function buildPetpoojaPayload(order: OrderRecord): PetpoojaOrderPayload {
  const settings = getSettings();
  const menu = getMenuItems();
  const menuMap = new Map(menu.map((m) => [m.id, m]));

  return {
    app_key: process.env.PETPOOJA_APP_KEY || "SANDBOX_APP_KEY",
    app_secret: process.env.PETPOOJA_APP_SECRET || "SANDBOX_APP_SECRET",
    access_token: process.env.PETPOOJA_ACCESS_TOKEN || "SANDBOX_ACCESS_TOKEN",
    OrderInfo: {
      Restaurant: {
        resID: settings.petpoojaRestaurantId,
      },
      Customer: {
        name: order.customerName,
        phone: order.customerPhone || "0000000000",
      },
      Order: {
        orderID: order.orderNumber,
        order_type: "D",
        table_no: order.tableCode,
        payment_type:
          order.paymentMethod === "upi"
            ? "ONLINE"
            : order.paymentMethod === "cash"
              ? "CASH"
              : "PENDING",
        total: order.totalAmount,
        tax_total: Math.round((order.cgstAmount + order.sgstAmount) * 100) / 100,
        service_charge: order.serviceChargeAmount,
        discount_total: order.discountAmount,
        created_on: order.createdAt,
      },
      OrderItem: order.items.map((line) => {
        const menuItem = menuMap.get(line.menuItemId);
        return {
          id: menuItem?.petpoojaItemId || `PP-${line.menuItemId}`,
          name: line.itemName,
          price: line.unitPrice,
          quantity: line.quantity,
          special_notes: line.specialInstructions,
          addon: line.selectedCustomizations.map((c) => ({
            name: `${c.groupName}: ${c.optionLabel}`,
            price: c.priceDelta,
          })),
        };
      }),
    },
  };
}

/**
 * Modular Petpooja Integration Adapter.
 * - In "sandbox" mode (default for local pilot), validates the exact Petpooja SaveOrder
 *   payload and simulates a Petpooja Desktop POS acknowledgment + KOT ticket number.
 * - In "official_api" mode, dispatches an authenticated HTTP POST to Petpooja's
 *   partner API endpoint using credentials from environment variables.
 */
export async function pushOrderToPetpooja(
  order: OrderRecord
): Promise<OrderRecord> {
  const settings = getSettings();
  const payload = buildPetpoojaPayload(order);
  const redactedPayload = {
    ...payload,
    app_key: payload.app_key.slice(0, 6) + "***",
    app_secret: "***",
    access_token: "***",
  };

  if (settings.petpoojaMode === "official_api") {
    const hasCreds = Boolean(
      process.env.PETPOOJA_APP_KEY &&
        process.env.PETPOOJA_APP_SECRET &&
        process.env.PETPOOJA_ACCESS_TOKEN
    );

    if (!hasCreds) {
      const errMsg =
        "Missing Petpooja partner API credentials (PETPOOJA_APP_KEY / PETPOOJA_APP_SECRET / PETPOOJA_ACCESS_TOKEN). Switch to Sandbox mode or add credentials in .env.";
      addPetpoojaLog({
        direction: "outbound",
        action: "save_order",
        orderNumber: order.orderNumber,
        status: "failed",
        payloadJson: JSON.stringify(redactedPayload),
        responseJson: JSON.stringify({ error: errMsg }),
      });
      const failed = updateOrderPetpoojaSync(order.id, {
        petpoojaSyncStatus: "failed",
        petpoojaSyncError: errMsg,
      });
      publishRealtime("petpooja_synced", order.tableCode, {
        orderId: order.id,
        status: "failed",
      });
      return failed || order;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(`${settings.petpoojaApiBaseUrl}/save_order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      const bodyText = await res.text();
      if (!res.ok) {
        throw new Error(`Petpooja API HTTP ${res.status}: ${bodyText}`);
      }
      const parsed = JSON.parse(bodyText) as {
        success?: string;
        orderID?: string;
        kot_no?: string;
        message?: string;
      };
      if (parsed.success !== "1") {
        throw new Error(parsed.message || "Petpooja rejected order");
      }
      addPetpoojaLog({
        direction: "outbound",
        action: "save_order",
        orderNumber: order.orderNumber,
        status: "success",
        payloadJson: JSON.stringify(redactedPayload),
        responseJson: bodyText,
      });
      updateSettings({
        petpoojaConnected: true,
        petpoojaLastSyncAt: new Date().toISOString(),
      });
      const synced = updateOrderPetpoojaSync(order.id, {
        petpoojaSyncStatus: "synced",
        petpoojaOrderId: parsed.orderID || `PP-${order.orderNumber}`,
        petpoojaKotNumber: parsed.kot_no || `KOT-${order.id + 200}`,
        petpoojaSyncError: null,
      });
      publishRealtime("petpooja_synced", order.tableCode, {
        orderId: order.id,
        status: "synced",
      });
      return synced || order;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown API error";
      addPetpoojaLog({
        direction: "outbound",
        action: "save_order",
        orderNumber: order.orderNumber,
        status: "failed",
        payloadJson: JSON.stringify(redactedPayload),
        responseJson: JSON.stringify({ error: message }),
      });
      const failed = updateOrderPetpoojaSync(order.id, {
        petpoojaSyncStatus: "failed",
        petpoojaSyncError: message,
      });
      publishRealtime("petpooja_synced", order.tableCode, {
        orderId: order.id,
        status: "failed",
      });
      return failed || order;
    }
  }

  // Sandbox mode: simulates Petpooja Computer POS acceptance + KOT generation
  const simulatedPpOrderId = `PP-ORD-${4900 + order.id}`;
  const simulatedKot = `KOT-${200 + order.id}`;
  const response = {
    success: "1",
    mode: "sandbox",
    restaurant_id: settings.petpoojaRestaurantId,
    petpoojaOrderId: simulatedPpOrderId,
    kotNumber: simulatedKot,
    message: "Order queued to Petpooja Computer POS & Kitchen Printer",
  };

  addPetpoojaLog({
    direction: "outbound",
    action: "save_order",
    orderNumber: order.orderNumber,
    status: "success",
    payloadJson: JSON.stringify(redactedPayload),
    responseJson: JSON.stringify(response),
  });

  updateSettings({
    petpoojaConnected: true,
    petpoojaLastSyncAt: new Date().toISOString(),
  });

  const synced = updateOrderPetpoojaSync(order.id, {
    petpoojaSyncStatus: "synced",
    petpoojaOrderId: simulatedPpOrderId,
    petpoojaKotNumber: simulatedKot,
    petpoojaSyncError: null,
  });

  publishRealtime("petpooja_synced", order.tableCode, {
    orderId: order.id,
    status: "synced",
    petpoojaOrderId: simulatedPpOrderId,
  });

  return synced || order;
}

export function processPetpoojaStatusWebhook(input: {
  orderNumber: string;
  posStatus?: OrderStatus;
  markPaid?: boolean;
  paymentMethod?: "upi" | "cash";
}): OrderRecord {
  const existing = getOrderByNumber(input.orderNumber);
  if (!existing) {
    throw new Error(`Order ${input.orderNumber} not found`);
  }

  let updated: OrderRecord = existing;
  if (input.posStatus) {
    const next = updateOrderStatus(existing.id, input.posStatus);
    if (next) updated = next;
  }
  if (input.markPaid) {
    const next = updateOrderPayment(existing.id, {
      paymentMethod: input.paymentMethod || existing.paymentMethod || "cash",
      paymentStatus: "paid",
    });
    if (next) updated = next;
  }

  addPetpoojaLog({
    direction: "inbound_webhook",
    action: "order_status_callback",
    orderNumber: existing.orderNumber,
    status: "success",
    payloadJson: JSON.stringify(input),
    responseJson: JSON.stringify({
      acknowledged: true,
      orderNumber: updated.orderNumber,
      status: updated.status,
      paymentStatus: updated.paymentStatus,
    }),
  });

  publishRealtime("order_updated", updated.tableCode, {
    orderId: updated.id,
    status: updated.status,
    paymentStatus: updated.paymentStatus,
    source: "petpooja_pos",
  });

  return updated;
}
