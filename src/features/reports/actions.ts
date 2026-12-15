"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getTodayIST } from "@/features/calendar/utils";
import { getJewelleryPageData } from "@/features/jewellery/actions";
import { fromPaise, toPaise } from "@/features/jewellery/utils";
import { getGarmentLabel } from "@/features/measurements/utils";
import { computeOrderTotals } from "@/features/orders/utils/totals";
import type {
  ExpenseRow,
  ExportCustomerRow,
  ExportOrderRow,
  GarmentPopularityRow,
  JewelleryBreakdownRow,
  ReportPaymentRow,
  ReportsData,
  TopCustomerRow,
} from "@/features/reports/types";

const expenseInputSchema = z.object({
  title: z.string().trim().min(1, "Investment title is required").max(120),
  category: z.string().trim().max(60).optional(),
  amount: z.number().positive("Amount must be greater than 0"),
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  note: z.string().trim().max(300).optional(),
});

export async function createExpense(input: {
  title: string;
  category?: string;
  amount: number;
  expenseDate: string;
  note?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const parsed = expenseInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid investment details",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("expenses").insert({
    title: parsed.data.title,
    category: parsed.data.category || null,
    amount: parsed.data.amount,
    expense_date: parsed.data.expenseDate,
    note: parsed.data.note || null,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/reports");
  return { ok: true };
}

export async function deleteExpense(
  id: string
): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.from("expenses").delete().eq("id", id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/reports");
  return { ok: true };
}

function aggregateGarments(
  items: Array<{ garment_type: string; price: number }>,
  garmentTypes: Array<{ key: string; label: string }>
): GarmentPopularityRow[] {
  const map = new Map<string, { count: number; revenue: number }>();
  for (const item of items) {
    const cur = map.get(item.garment_type) ?? { count: 0, revenue: 0 };
    cur.count += 1;
    cur.revenue += item.price;
    map.set(item.garment_type, cur);
  }
  return Array.from(map.entries())
    .map(([garment_type, stats]) => ({
      garment_type,
      label: getGarmentLabel(garment_type, garmentTypes),
      count: stats.count,
      revenue: stats.revenue,
    }))
    .sort((a, b) => b.count - a.count || b.revenue - a.revenue);
}

export async function getReportsData(monthParam?: string): Promise<ReportsData> {
  const currentMonth = getTodayIST().slice(0, 7);
  const month =
    monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : currentMonth;

  const supabase = await createClient();

  const [
    { data: rawPayments },
    { data: rawExpenses },
    { data: rawCustomers },
    { data: rawOrders },
    { data: rawGarmentTypes },
    jewelleryData,
  ] = await Promise.all([
    supabase
      .from("payments")
      .select(
        "id, amount, mode, paid_on, note, orders(order_no, customers(name))"
      )
      .order("paid_on", { ascending: false }),
    supabase
      .from("expenses")
      .select("id, title, category, amount, expense_date, note")
      .order("expense_date", { ascending: false }),
    supabase
      .from("customers")
      .select("id, name, phone, address, notes, created_at")
      .order("name", { ascending: true }),
    supabase
      .from("orders")
      .select(
        "id, order_no, customer_id, order_date, delivery_date, status, is_urgent, discount, paid_date, customers(name, phone), order_items(garment_type, price), order_extras(quantity, unit_price), payments(amount)"
      )
      .order("order_no", { ascending: false }),
    supabase
      .from("garment_types")
      .select("key, label"),
    getJewelleryPageData(month),
  ]);

  const garmentTypesList = (rawGarmentTypes ?? []) as Array<{
    key: string;
    label: string;
  }>;

  const monthlyPayments: ReportPaymentRow[] = [];
  const incomeByMode = { cash: 0, upi: 0, bank: 0 };
  let orderIncomeTotal = 0;

  for (const p of rawPayments ?? []) {
    const paidOn = p.paid_on as string;
    if (!paidOn.startsWith(month)) continue;

    const amount = Number(p.amount || 0);
    const mode = p.mode as "cash" | "upi" | "bank";
    orderIncomeTotal += amount;
    incomeByMode[mode] += amount;

    const ordRaw = p.orders as
      | { order_no?: number; customers?: { name?: string } | { name?: string }[] | null }
      | Array<{ order_no?: number; customers?: { name?: string } | { name?: string }[] | null }>
      | null;
    const ord = Array.isArray(ordRaw) ? ordRaw[0] : ordRaw;
    const custRaw = ord?.customers;
    const cust = Array.isArray(custRaw) ? custRaw[0] : custRaw;

    monthlyPayments.push({
      id: p.id as string,
      order_no: ord?.order_no ?? null,
      customer_name: cust?.name ?? "Unknown",
      amount,
      mode,
      paid_on: paidOn,
      note: (p.note as string | null) ?? null,
    });
  }

  // Jewellery aggregations for the selected month
  let jewellerySalesPaise = 0;
  let jewelleryCostPaise = 0;
  let jewelleryProfitPaise = 0;
  let jewelleryUnitsSold = 0;

  const bestSellerMap = new Map<
    string,
    { units: number; salesPaise: number; profitPaise: number }
  >();
  const channelMap = new Map<
    string,
    { units: number; salesPaise: number; profitPaise: number }
  >();

  for (const s of jewelleryData.sales) {
    const salePaise = toPaise(s.selling_price) * s.quantity;
    const costPaise = toPaise(s.cost_price) * s.quantity;
    const profitPaise = toPaise(s.profit);

    jewellerySalesPaise += salePaise;
    jewelleryCostPaise += costPaise;
    jewelleryProfitPaise += profitPaise;
    jewelleryUnitsSold += s.quantity;

    const itemEntry = bestSellerMap.get(s.item_name) ?? {
      units: 0,
      salesPaise: 0,
      profitPaise: 0,
    };
    itemEntry.units += s.quantity;
    itemEntry.salesPaise += salePaise;
    itemEntry.profitPaise += profitPaise;
    bestSellerMap.set(s.item_name, itemEntry);

    const chEntry = channelMap.get(s.channel) ?? {
      units: 0,
      salesPaise: 0,
      profitPaise: 0,
    };
    chEntry.units += s.quantity;
    chEntry.salesPaise += salePaise;
    chEntry.profitPaise += profitPaise;
    channelMap.set(s.channel, chEntry);
  }

  let jewelleryBoughtPaise = 0;
  for (const p of jewelleryData.purchases) {
    jewelleryBoughtPaise += toPaise(p.total_cost);
  }

  const jewellerySalesTotal = fromPaise(jewellerySalesPaise);
  const jewelleryCostTotal = fromPaise(jewelleryCostPaise);
  const jewelleryProfitTotal = fromPaise(jewelleryProfitPaise);
  const jewelleryBoughtThisMonth = fromPaise(jewelleryBoughtPaise);

  const jewelleryBestSellers: JewelleryBreakdownRow[] = Array.from(
    bestSellerMap.entries()
  )
    .map(([label, v]) => ({
      label,
      units: v.units,
      sales: fromPaise(v.salesPaise),
      profit: fromPaise(v.profitPaise),
    }))
    .sort((a, b) => b.units - a.units || b.profit - a.profit);

  const jewelleryByChannel: JewelleryBreakdownRow[] = Array.from(
    channelMap.entries()
  )
    .map(([label, v]) => ({
      label,
      units: v.units,
      sales: fromPaise(v.salesPaise),
      profit: fromPaise(v.profitPaise),
    }))
    .sort((a, b) => b.profit - a.profit);

  const incomeTotal = orderIncomeTotal + jewellerySalesTotal;

  const monthlyExpenses: ExpenseRow[] = [];
  let expensesTotal = 0;
  for (const e of rawExpenses ?? []) {
    const expDate = e.expense_date as string;
    if (!expDate.startsWith(month)) continue;
    const amount = Number(e.amount || 0);
    expensesTotal += amount;
    monthlyExpenses.push({
      id: e.id as string,
      title: e.title as string,
      category: (e.category as string | null) ?? null,
      amount,
      expense_date: expDate,
      note: (e.note as string | null) ?? null,
    });
  }

  const allItems: Array<{ garment_type: string; price: number }> = [];
  const monthItems: Array<{ garment_type: string; price: number }> = [];

  const customerStats = new Map<
    string,
    {
      id: string;
      name: string;
      phone: string | null;
      orders_count: number;
      total_spent: number;
      total_paid: number;
    }
  >();

  for (const c of rawCustomers ?? []) {
    customerStats.set(c.id as string, {
      id: c.id as string,
      name: c.name as string,
      phone: (c.phone as string | null) ?? null,
      orders_count: 0,
      total_spent: 0,
      total_paid: 0,
    });
  }

  const exportOrders: ExportOrderRow[] = [];

  for (const o of rawOrders ?? []) {
    const custRaw = o.customers as
      | { name?: string; phone?: string | null }
      | { name?: string; phone?: string | null }[]
      | null;
    const cust = Array.isArray(custRaw) ? custRaw[0] : custRaw;

    const items =
      (o.order_items as Array<{
        garment_type: string;
        price: number | string;
      }> | null) ?? [];
    const extras =
      (o.order_extras as Array<{
        quantity: number | string;
        unit_price: number | string;
      }> | null) ?? [];
    const payments =
      (o.payments as Array<{ amount: number | string }> | null) ?? [];

    const { subtotal, discount, total, paid, balance } = computeOrderTotals({
      items,
      extras,
      discount: Number(o.discount || 0),
      payments,
    });

    const orderDate = o.order_date as string;
    for (const item of items) {
      const entry = {
        garment_type: item.garment_type,
        price: Number(item.price || 0),
      };
      allItems.push(entry);
      if (orderDate.startsWith(month)) {
        monthItems.push(entry);
      }
    }

    const cid = o.customer_id as string;
    const cs = customerStats.get(cid);
    if (cs) {
      cs.orders_count += 1;
      cs.total_spent += total;
      cs.total_paid += paid;
    }

    exportOrders.push({
      order_no: o.order_no as number,
      customer_name: cust?.name ?? "Unknown",
      customer_phone: cust?.phone ?? "",
      order_date: orderDate,
      delivery_date: (o.delivery_date as string | null) ?? "",
      status: o.status as string,
      is_urgent: o.is_urgent ? "Yes" : "No",
      items_count: items.length,
      subtotal,
      discount,
      total,
      paid,
      balance,
      paid_date: (o.paid_date as string | null) ?? "",
    });
  }

  const topCustomers: TopCustomerRow[] = Array.from(customerStats.values())
    .filter((c) => c.orders_count > 0)
    .map((c) => ({
      ...c,
      pending_balance: Math.max(0, c.total_spent - c.total_paid),
    }))
    .sort((a, b) => b.total_spent - a.total_spent)
    .slice(0, 20);

  const exportCustomers: ExportCustomerRow[] = (rawCustomers ?? []).map((c) => ({
    name: c.name as string,
    phone: (c.phone as string | null) ?? "",
    address: (c.address as string | null) ?? "",
    notes: (c.notes as string | null) ?? "",
    created_at: (c.created_at as string).slice(0, 10),
  }));

  const netProfit = fromPaise(
    toPaise(orderIncomeTotal) + toPaise(jewelleryProfitTotal) - toPaise(expensesTotal)
  );

  return {
    month,
    orderIncomeTotal,
    incomeTotal,
    incomeByMode,
    expensesTotal,
    jewellerySalesTotal,
    jewelleryCostTotal,
    jewelleryProfitTotal,
    jewelleryUnitsSold,
    jewelleryBoughtThisMonth,
    jewelleryBestSellers,
    jewelleryByChannel,
    jewelleryItems: jewelleryData.items,
    jewelleryPurchases: jewelleryData.purchases,
    jewellerySales: jewelleryData.sales,
    netProfit,
    monthlyPayments,
    monthlyExpenses,
    popularGarmentsAll: aggregateGarments(allItems, garmentTypesList),
    popularGarmentsMonth: aggregateGarments(monthItems, garmentTypesList),
    topCustomers,
    exportCustomers,
    exportOrders,
  };
}

