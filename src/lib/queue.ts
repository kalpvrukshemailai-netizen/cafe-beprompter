import type { KitchenStation, MenuItem, OrderRecord } from "./types";

export interface QueuedOrderInfo {
  order: OrderRecord;
  queueNumber: number;
  totalInLine: number;
  ordersAhead: number;
  basePrepMins: number;
  estimatedWaitMins: number;
  estimatedReadyAt: string;
  elapsedMins: number;
  isSingleDish: boolean;
  distinctDishCount: number;
  totalItemQty: number;
  primaryBatchDish: string;
  primaryBatchOrderCount: number;
  primaryBatchTotalQty: number;
  queueReason: string;
}

export interface DishBatchTicket {
  orderId: number;
  orderNumber: string;
  queueNumber: number;
  orderType: OrderRecord["orderType"];
  tableCode: string;
  tableName: string;
  status: OrderRecord["status"];
  quantity: number;
  isSingleDish: boolean;
  otherItems: string[];
  specialInstructions: string;
  selectedCustomizations: string[];
  estimatedWaitMins: number;
}

export interface DishBatchInfo {
  key: string;
  menuItemId: number;
  itemName: string;
  station: KitchenStation;
  prepTimeMins: number;
  totalQuantity: number;
  orderCount: number;
  soloOrderCount: number;
  comboOrderCount: number;
  tickets: DishBatchTicket[];
}

export interface QueueOrderPosition {
  queueNumber: number;
  totalInLine: number;
  ordersAhead: number;
  basePrepMins: number;
  estimatedWaitMins: number;
  estimatedReadyAt: string;
  elapsedMins: number;
  isSingleDish: boolean;
  primaryBatchDish: string;
  primaryBatchOrderCount: number;
  queueReason: string;
}

export interface CustomerQueueSummary {
  totalInLine: number;
  totalDishUnits: number;
  avgWaitMins: number;
  readyCount: number;
  positionsByOrderId: Record<number, QueueOrderPosition>;
}

export interface KitchenQueueSnapshot {
  generatedAt: string;
  totalInLine: number;
  totalDishUnits: number;
  avgWaitMins: number;
  maxWaitMins: number;
  readyCount: number;
  queuedOrders: QueuedOrderInfo[];
  byOrderId: Record<number, QueuedOrderInfo>;
  dishBatches: DishBatchInfo[];
}

export function toCustomerQueueSummary(
  snapshot: KitchenQueueSnapshot
): CustomerQueueSummary {
  const positionsByOrderId: Record<number, QueueOrderPosition> = {};
  for (const q of snapshot.queuedOrders) {
    positionsByOrderId[q.order.id] = {
      queueNumber: q.queueNumber,
      totalInLine: q.totalInLine,
      ordersAhead: q.ordersAhead,
      basePrepMins: q.basePrepMins,
      estimatedWaitMins: q.estimatedWaitMins,
      estimatedReadyAt: q.estimatedReadyAt,
      elapsedMins: q.elapsedMins,
      isSingleDish: q.isSingleDish,
      primaryBatchDish: q.primaryBatchDish,
      primaryBatchOrderCount: q.primaryBatchOrderCount,
      queueReason: q.queueReason,
    };
  }
  return {
    totalInLine: snapshot.totalInLine,
    totalDishUnits: snapshot.totalDishUnits,
    avgWaitMins: snapshot.avgWaitMins,
    readyCount: snapshot.readyCount,
    positionsByOrderId,
  };
}

interface OrderFeatures {
  order: OrderRecord;
  distinctKeys: string[];
  distinctDishCount: number;
  isSingleDish: boolean;
  totalItemQty: number;
  primaryKey: string;
  primaryDishName: string;
  primaryBatchOrderCount: number;
  primaryBatchTotalQty: number;
  primaryDishEarliestMs: number;
  basePrepMins: number;
  createdAtMs: number;
}

function getDishKey(menuItemId: number, itemName: string): string {
  if (Number.isFinite(menuItemId) && menuItemId > 0) {
    return `id:${menuItemId}`;
  }
  return `name:${(itemName || "").trim().toLowerCase()}`;
}

/**
 * Computes the live kitchen queue, dish-level cook batches, and prep-time ETAs.
 *
 * Priority rules:
 * 1. Only active queued orders (`new` or `preparing`) occupy the line; `ready`, `served`, and `cancelled` do not.
 * 2. Dishes ordered by more customers (higher batch demand) are grouped first so cooks batch efficiently.
 * 3. Within a dish batch, single-dish ("solo") orders always rank ahead of multi-dish ("combo") orders,
 *    even if the combo order arrived earlier. Equal priority breaks FIFO by creation time.
 */
export function computeKitchenQueue(
  orders: OrderRecord[],
  menuItems: MenuItem[] = [],
  nowMs: number = Date.now()
): KitchenQueueSnapshot {
  const prepById = new Map<number, number>();
  const prepByName = new Map<string, number>();
  for (const m of menuItems) {
    prepById.set(m.id, m.prepTimeMins || 8);
    if (m.name) {
      prepByName.set(m.name.trim().toLowerCase(), m.prepTimeMins || 8);
    }
  }

  const getItemPrepMins = (menuItemId: number, itemName: string): number => {
    return (
      prepById.get(menuItemId) ??
      prepByName.get((itemName || "").trim().toLowerCase()) ??
      8
    );
  };

  const activeOrders = orders.filter(
    (o) => o.status === "new" || o.status === "preparing"
  );
  const readyCount = orders.filter((o) => o.status === "ready").length;

  // Aggregate dish demand across all active queued orders
  const dishStats = new Map<
    string,
    {
      menuItemId: number;
      itemName: string;
      station: KitchenStation;
      prepTimeMins: number;
      orderIds: Set<number>;
      totalQty: number;
      earliestMs: number;
    }
  >();

  for (const order of activeOrders) {
    const createdMs = new Date(order.createdAt).getTime() || nowMs;
    for (const line of order.items) {
      const key = getDishKey(line.menuItemId, line.itemName);
      const existing = dishStats.get(key);
      if (existing) {
        existing.orderIds.add(order.id);
        existing.totalQty += line.quantity;
        if (createdMs < existing.earliestMs) {
          existing.earliestMs = createdMs;
        }
      } else {
        dishStats.set(key, {
          menuItemId: line.menuItemId,
          itemName: line.itemName,
          station: line.station,
          prepTimeMins: getItemPrepMins(line.menuItemId, line.itemName),
          orderIds: new Set([order.id]),
          totalQty: line.quantity,
          earliestMs: createdMs,
        });
      }
    }
  }

  const featuresList: OrderFeatures[] = activeOrders.map((order) => {
    const keyQtyMap = new Map<string, number>();
    let maxItemPrep = 5;
    let totalItemQty = 0;

    for (const line of order.items) {
      const key = getDishKey(line.menuItemId, line.itemName);
      keyQtyMap.set(key, (keyQtyMap.get(key) || 0) + line.quantity);
      totalItemQty += line.quantity;
      const p = getItemPrepMins(line.menuItemId, line.itemName);
      if (p > maxItemPrep) maxItemPrep = p;
    }

    const distinctKeys = Array.from(keyQtyMap.keys());
    const distinctDishCount = Math.max(1, distinctKeys.length);
    const isSingleDish = distinctDishCount === 1;

    // Pick the dish inside this order with highest active queue demand
    let primaryKey = distinctKeys[0] || "unknown";
    let primaryOrderCount = 0;
    let primaryTotalQty = 0;
    let primaryDishName = order.items[0]?.itemName || "Order";
    let primaryEarliest = Number.MAX_SAFE_INTEGER;

    for (const key of distinctKeys) {
      const stat = dishStats.get(key);
      if (!stat) continue;
      const count = stat.orderIds.size;
      if (
        count > primaryOrderCount ||
        (count === primaryOrderCount && stat.totalQty > primaryTotalQty) ||
        (count === primaryOrderCount &&
          stat.totalQty === primaryTotalQty &&
          stat.earliestMs < primaryEarliest)
      ) {
        primaryKey = key;
        primaryOrderCount = count;
        primaryTotalQty = stat.totalQty;
        primaryDishName = stat.itemName;
        primaryEarliest = stat.earliestMs;
      }
    }

    // Extra distinct dishes add small parallel plating/cooking overhead
    const basePrepMins = Math.max(
      3,
      maxItemPrep + Math.max(0, distinctDishCount - 1) * 3
    );

    return {
      order,
      distinctKeys,
      distinctDishCount,
      isSingleDish,
      totalItemQty,
      primaryKey,
      primaryDishName,
      primaryBatchOrderCount: primaryOrderCount,
      primaryBatchTotalQty: primaryTotalQty,
      primaryDishEarliestMs:
        primaryEarliest === Number.MAX_SAFE_INTEGER ? nowMs : primaryEarliest,
      basePrepMins,
      createdAtMs: new Date(order.createdAt).getTime() || nowMs,
    };
  });

  // Sort active queue by batch demand -> dish group -> solo before combo -> FIFO
  featuresList.sort((a, b) => {
    if (b.primaryBatchOrderCount !== a.primaryBatchOrderCount) {
      return b.primaryBatchOrderCount - a.primaryBatchOrderCount;
    }
    if (b.primaryBatchTotalQty !== a.primaryBatchTotalQty) {
      return b.primaryBatchTotalQty - a.primaryBatchTotalQty;
    }
    if (a.primaryKey !== b.primaryKey) {
      if (a.primaryDishEarliestMs !== b.primaryDishEarliestMs) {
        return a.primaryDishEarliestMs - b.primaryDishEarliestMs;
      }
      return a.primaryKey.localeCompare(b.primaryKey);
    }
    // Solo single-dish orders go AHEAD of combo orders in the same batch
    if (a.isSingleDish !== b.isSingleDish) {
      return a.isSingleDish ? -1 : 1;
    }
    if (a.distinctDishCount !== b.distinctDishCount) {
      return a.distinctDishCount - b.distinctDishCount;
    }
    if (a.totalItemQty !== b.totalItemQty) {
      return a.totalItemQty - b.totalItemQty;
    }
    if (a.createdAtMs !== b.createdAtMs) {
      return a.createdAtMs - b.createdAtMs;
    }
    return a.order.id - b.order.id;
  });

  const totalInLine = featuresList.length;
  const byOrderId: Record<number, QueuedOrderInfo> = {};
  const queuedOrders: QueuedOrderInfo[] = [];

  let cumulativeQueueDelayMins = 0;
  let totalDishUnits = 0;
  let totalWaitMins = 0;
  let maxWaitMins = 0;

  featuresList.forEach((f, idx) => {
    const queueNumber = idx + 1;
    const ordersAhead = idx;
    const elapsedMins = Math.max(
      0,
      Math.floor((nowMs - f.createdAtMs) / 60000)
    );
    totalDishUnits += f.totalItemQty;

    let remainingWaitMins: number;
    if (f.order.status === "preparing") {
      const prepStartedMs =
        new Date(f.order.updatedAt).getTime() || f.createdAtMs;
      const prepElapsed = Math.max(
        0,
        Math.floor((nowMs - prepStartedMs) / 60000)
      );
      remainingWaitMins = Math.max(2, f.basePrepMins - prepElapsed);
    } else {
      remainingWaitMins = Math.max(
        2,
        f.basePrepMins + Math.round(cumulativeQueueDelayMins)
      );
    }

    // Stagger subsequent orders: solo batch orders share cooking time (+1.5m),
    // while multi-dish combo orders add a bit more kitchen load (+3m)
    const prevFeature = idx > 0 ? featuresList[idx - 1] : null;
    const samePrimaryBatch =
      prevFeature && prevFeature.primaryKey === f.primaryKey;
    if (idx > 0) {
      cumulativeQueueDelayMins +=
        samePrimaryBatch && f.isSingleDish ? 1.5 : f.isSingleDish ? 2 : 3.5;
      if (f.order.status === "new") {
        remainingWaitMins = Math.max(
          2,
          f.basePrepMins + Math.round(cumulativeQueueDelayMins)
        );
      }
    }

    const estimatedReadyAt = new Date(
      nowMs + remainingWaitMins * 60000
    ).toISOString();

    let queueReason = "Standard FIFO Queue";
    if (f.primaryBatchOrderCount > 1) {
      queueReason = f.isSingleDish
        ? `Priority Solo (${f.primaryBatchOrderCount} in ${f.primaryDishName} batch)`
        : `Combo (+${f.distinctDishCount - 1}) • Behind solo ${f.primaryDishName}`;
    } else if (!f.isSingleDish) {
      queueReason = `Multi-item combo (${f.distinctDishCount} dishes)`;
    }

    const info: QueuedOrderInfo = {
      order: f.order,
      queueNumber,
      totalInLine,
      ordersAhead,
      basePrepMins: f.basePrepMins,
      estimatedWaitMins: remainingWaitMins,
      estimatedReadyAt,
      elapsedMins,
      isSingleDish: f.isSingleDish,
      distinctDishCount: f.distinctDishCount,
      totalItemQty: f.totalItemQty,
      primaryBatchDish: f.primaryDishName,
      primaryBatchOrderCount: f.primaryBatchOrderCount,
      primaryBatchTotalQty: f.primaryBatchTotalQty,
      queueReason,
    };

    queuedOrders.push(info);
    byOrderId[f.order.id] = info;

    totalWaitMins += remainingWaitMins;
    if (remainingWaitMins > maxWaitMins) maxWaitMins = remainingWaitMins;
  });

  // Build dish-level Cook Batch sections in queue order
  const batchTicketsMap = new Map<string, DishBatchTicket[]>();
  const batchSoloCount = new Map<string, number>();
  const batchComboCount = new Map<string, number>();

  for (const qInfo of queuedOrders) {
    const order = qInfo.order;
    const seenKeysInOrder = new Set<string>();

    for (const line of order.items) {
      const key = getDishKey(line.menuItemId, line.itemName);
      if (seenKeysInOrder.has(key)) continue;
      seenKeysInOrder.add(key);

      const matchingLines = order.items.filter(
        (l) => getDishKey(l.menuItemId, l.itemName) === key
      );
      const qtyInOrder = matchingLines.reduce((s, l) => s + l.quantity, 0);
      const otherItems = order.items
        .filter((l) => getDishKey(l.menuItemId, l.itemName) !== key)
        .map((l) => `${l.quantity}× ${l.itemName}`);
      const notes = matchingLines
        .map((l) => l.specialInstructions)
        .filter(Boolean)
        .join("; ");
      const customLabels = matchingLines.flatMap((l) =>
        l.selectedCustomizations.map((c) => c.optionLabel)
      );

      if (qInfo.isSingleDish) {
        batchSoloCount.set(key, (batchSoloCount.get(key) || 0) + 1);
      } else {
        batchComboCount.set(key, (batchComboCount.get(key) || 0) + 1);
      }

      const list = batchTicketsMap.get(key) || [];
      list.push({
        orderId: order.id,
        orderNumber: order.orderNumber,
        queueNumber: qInfo.queueNumber,
        orderType: order.orderType,
        tableCode: order.tableCode,
        tableName: order.tableName,
        status: order.status,
        quantity: qtyInOrder,
        isSingleDish: qInfo.isSingleDish,
        otherItems,
        specialInstructions: notes,
        selectedCustomizations: customLabels,
        estimatedWaitMins: qInfo.estimatedWaitMins,
      });
      batchTicketsMap.set(key, list);
    }
  }

  const dishBatches: DishBatchInfo[] = Array.from(dishStats.entries())
    .map(([key, stat]) => ({
      key,
      menuItemId: stat.menuItemId,
      itemName: stat.itemName,
      station: stat.station,
      prepTimeMins: stat.prepTimeMins,
      totalQuantity: stat.totalQty,
      orderCount: stat.orderIds.size,
      soloOrderCount: batchSoloCount.get(key) || 0,
      comboOrderCount: batchComboCount.get(key) || 0,
      tickets: batchTicketsMap.get(key) || [],
    }))
    .sort((a, b) => {
      if (b.orderCount !== a.orderCount) return b.orderCount - a.orderCount;
      if (b.totalQuantity !== a.totalQuantity) {
        return b.totalQuantity - a.totalQuantity;
      }
      return a.itemName.localeCompare(b.itemName);
    });

  return {
    generatedAt: new Date(nowMs).toISOString(),
    totalInLine,
    totalDishUnits,
    avgWaitMins:
      totalInLine > 0 ? Math.round(totalWaitMins / totalInLine) : 0,
    maxWaitMins,
    readyCount,
    queuedOrders,
    byOrderId,
    dishBatches,
  };
}
