"use server";

import {
  getJewelleryPageData,
  listLowStockJewellery,
} from "@/features/jewellery/actions";
import type { JewelleryItemRow } from "@/features/jewellery/types";
import { getKarigarDashboardSummary } from "@/features/karigars/actions";
import type { KarigarDashboardSummary } from "@/features/karigars/types";
import { listOrders } from "@/features/orders/actions";
import { getBoutiqueSettings } from "@/features/settings/actions";
import type { OrderListItem } from "@/features/orders/types";
import type { BoutiqueSettings } from "@/features/settings/types";

export type OrdersOverviewPoint = {
  label: string;
  thisMonth: number;
  lastMonth: number;
};

export type DashboardData = {
  todayIso: string;
  summary: {
    inProgressCount: number;
    deliveredCount: number;
    deliveriesThisWeekCount: number;
    totalPendingBalance: number;
    overdueCount: number;
  };
  statusCounts: {
    cutting: number;
    stitching: number;
    ready: number;
    overdue: number;
  };
  todaysDeliveries: OrderListItem[];
  overdueOrders: OrderListItem[];
  pendingBalances: OrderListItem[];
  recentOrders: OrderListItem[];
  ordersOverview: OrdersOverviewPoint[];
  lowStockJewellery: JewelleryItemRow[];
  jewelleryProfitThisMonth: number;
  karigarSummary: KarigarDashboardSummary;
  settings: BoutiqueSettings;
};

function getTodayIST(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function addDaysISO(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function buildOrdersOverview(
  orders: OrderListItem[],
  todayIso: string
): OrdersOverviewPoint[] {
  const [y, m] = todayIso.split("-").map(Number);
  const thisMonthPrefix = `${y}-${String(m).padStart(2, "0")}`;
  const lastMonthDate = new Date(Date.UTC(y, m - 2, 1));
  const lastMonthPrefix = `${lastMonthDate.getUTCFullYear()}-${String(
    lastMonthDate.getUTCMonth() + 1
  ).padStart(2, "0")}`;

  const buckets = [
    { label: "1–5", min: 1, max: 5 },
    { label: "6–10", min: 6, max: 10 },
    { label: "11–15", min: 11, max: 15 },
    { label: "16–20", min: 16, max: 20 },
    { label: "21–25", min: 21, max: 25 },
    { label: "26–31", min: 26, max: 31 },
  ];

  return buckets.map((b) => {
    let thisMonth = 0;
    let lastMonth = 0;

    for (const o of orders) {
      const day = Number(o.order_date.slice(8, 10));
      if (day < b.min || day > b.max) continue;
      if (o.order_date.startsWith(thisMonthPrefix)) thisMonth += 1;
      else if (o.order_date.startsWith(lastMonthPrefix)) lastMonth += 1;
    }

    return { label: b.label, thisMonth, lastMonth };
  });
}

export async function getDashboardData(): Promise<DashboardData> {
  const [orders, settings, lowStockJewellery, jewelleryData, karigarSummary] =
    await Promise.all([
      listOrders(),
      getBoutiqueSettings(),
      listLowStockJewellery(),
      getJewelleryPageData(),
      getKarigarDashboardSummary(),
    ]);

  const todayIso = getTodayIST();
  const weekEndIso = addDaysISO(todayIso, 6);

  const inProgress = orders.filter((o) => o.status !== "delivered");
  const deliveredCount = orders.length - inProgress.length;

  const todaysDeliveries = inProgress.filter(
    (o) => o.delivery_date === todayIso
  );

  const overdueOrders = inProgress.filter(
    (o) => Boolean(o.delivery_date) && o.delivery_date! < todayIso
  );

  const deliveriesThisWeekCount = inProgress.filter(
    (o) =>
      Boolean(o.delivery_date) &&
      o.delivery_date! >= todayIso &&
      o.delivery_date! <= weekEndIso
  ).length;

  const pendingBalances = orders.filter((o) => o.balance > 0);
  const totalPendingBalance = pendingBalances.reduce(
    (sum, o) => sum + o.balance,
    0
  );

  const statusCounts = {
    cutting: inProgress.filter((o) => o.status === "cutting").length,
    stitching: inProgress.filter((o) => o.status === "stitching").length,
    ready: inProgress.filter((o) => o.status === "ready").length,
    overdue: overdueOrders.length,
  };

  const recentOrders = [...orders]
    .sort((a, b) => b.order_no - a.order_no)
    .slice(0, 5);

  return {
    todayIso,
    summary: {
      inProgressCount: inProgress.length,
      deliveredCount,
      deliveriesThisWeekCount,
      totalPendingBalance,
      overdueCount: overdueOrders.length,
    },
    statusCounts,
    todaysDeliveries,
    overdueOrders,
    pendingBalances,
    recentOrders,
    ordersOverview: buildOrdersOverview(orders, todayIso),
    lowStockJewellery,
    jewelleryProfitThisMonth: jewelleryData.summary.profitThisMonth,
    karigarSummary,
    settings,
  };
}
