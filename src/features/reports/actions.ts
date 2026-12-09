"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getTodayIST } from "@/features/calendar/utils";
import { getGarmentLabel } from "@/features/measurements/utils";
import type {
  ExpenseRow,
  ExportCustomerRow,
  ExportOrderRow,
  GarmentPopularityRow,
  ReportPaymentRow,
  ReportStockSaleRow,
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
    { data: rawStockSales },
    { data: rawExpenses },
    { data: rawCustomers },
    { data: rawOrders },
    { data: rawGarmentTypes },
  ] = await Promise.all([
    supabase
      .from("payments")
      .select(
        "id, amount, mode, paid_on, note, orders(order_no, customers(name))"
      )
      .order("paid_on", { ascending: false }),
    supabase
      .from("stock_transactions")
      .select(
        "id, quantity, total_amount, mode, tx_date, products(name), customers(name)"
      )
      .eq("type", "sale")
      .order("tx_date", { ascending: false }),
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
        "id, order_no, customer_id, order_date, delivery_date, status, is_urgent, discount, paid_date, customers(name, phone), order_items(garment_type, price), payments(amount)"
      )
      .order("order_no", { ascending: false }),
    supabase
      .from("garment_types")
      .select("key, label"),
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

  const monthlyStockSales: ReportStockSaleRow[] = [];
  let stockSalesTotal = 0;

  for (const s of rawStockSales ?? []) {
    const txDate = s.tx_date as string;
    if (!txDate.startsWith(month)) continue;

    const totalAmount = Number(s.total_amount || 0);
    const mode = s.mode as "cash" | "upi" | "bank";
    stockSalesTotal += totalAmount;
    incomeByMode[mode] += totalAmount;

    const prodRaw = s.products as { name?: string } | { name?: string }[] | null;
    const prod = Array.isArray(prodRaw) ? prodRaw[0] : prodRaw;
    const custRaw = s.customers as { name?: string } | { name?: string }[] | null;
    const cust = Array.isArray(custRaw) ? custRaw[0] : custRaw;

    monthlyStockSales.push({
      id: s.id as string,
      product_name: prod?.name ?? "Product",
      quantity: Number(s.quantity || 0),
      total_amount: totalAmount,
      mode,
      tx_date: txDate,
      customer_name: cust?.name ?? null,
    });
  }

  const incomeTotal = orderIncomeTotal + stockSalesTotal;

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
    const payments =
      (o.payments as Array<{ amount: number | string }> | null) ?? [];

    const subtotal = items.reduce((s, i) => s + Number(i.price || 0), 0);
    const discount = Number(o.discount || 0);
    const total = Math.max(0, subtotal - discount);
    const paid = payments.reduce((s, p) => s + Number(p.amount || 0), 0);
    const balance = Math.max(0, total - paid);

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

  return {
    month,
    orderIncomeTotal,
    stockSalesTotal,
    incomeTotal,
    incomeByMode,
    expensesTotal,
    netProfit: incomeTotal - expensesTotal,
    monthlyPayments,
    monthlyStockSales,
    monthlyExpenses,
    popularGarmentsAll: aggregateGarments(allItems, garmentTypesList),
    popularGarmentsMonth: aggregateGarments(monthItems, garmentTypesList),
    topCustomers,
    exportCustomers,
    exportOrders,
  };
}

