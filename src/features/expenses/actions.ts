"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getTodayIST } from "@/features/calendar/utils";

export type ExpenseItem = {
  id: string;
  title: string;
  category: string;
  amount: number;
  expense_date: string;
  note: string | null;
  receipt_url: string | null;
};

export type CategoryTotal = {
  category: string;
  total: number;
};

export type ExpensesPageData = {
  month: string;
  expenses: ExpenseItem[];
  total: number;
  categoryTotals: CategoryTotal[];
};

const createExpenseSchema = z.object({
  title: z.string().trim().min(1, "Investment title is required").max(120),
  category: z.string().trim().min(1, "Select a category").max(60),
  amount: z.number().positive("Amount must be greater than 0"),
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  note: z.string().trim().max(300).optional(),
  receiptUrl: z.string().url().optional(),
});

export async function listExpenses(
  monthParam?: string
): Promise<ExpensesPageData> {
  const currentMonth = getTodayIST().slice(0, 7);
  const month =
    monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : currentMonth;

  const startDate = `${month}-01`;
  const [y, m] = month.split("-").map(Number);
  const nextMonthDate = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);

  const supabase = await createClient();
  const { data } = await supabase
    .from("expenses")
    .select("id, title, category, amount, expense_date, note, receipt_url")
    .gte("expense_date", startDate)
    .lt("expense_date", nextMonthDate)
    .order("expense_date", { ascending: false })
    .order("created_at", { ascending: false });

  const expenses: ExpenseItem[] = (data ?? []).map((row) => ({
    id: row.id as string,
    title: row.title as string,
    category: (row.category as string | null) || "Other",
    amount: Number(row.amount || 0),
    expense_date: row.expense_date as string,
    note: (row.note as string | null) ?? null,
    receipt_url: (row.receipt_url as string | null) ?? null,
  }));

  let total = 0;
  const catMap = new Map<string, number>();
  for (const e of expenses) {
    total += e.amount;
    catMap.set(e.category, (catMap.get(e.category) ?? 0) + e.amount);
  }

  const categoryTotals = Array.from(catMap.entries())
    .map(([category, sum]) => ({ category, total: sum }))
    .sort((a, b) => b.total - a.total);

  return { month, expenses, total, categoryTotals };
}

export async function addExpenseItem(input: {
  title: string;
  category: string;
  amount: number;
  expenseDate: string;
  note?: string;
  receiptUrl?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const parsed = createExpenseSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid investment details",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("expenses").insert({
    title: parsed.data.title,
    category: parsed.data.category,
    amount: parsed.data.amount,
    expense_date: parsed.data.expenseDate,
    note: parsed.data.note || null,
    receipt_url: parsed.data.receiptUrl || null,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/investments");
  revalidatePath("/reports");
  return { ok: true };
}

export async function removeExpenseItem(
  id: string
): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.from("expenses").delete().eq("id", id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/investments");
  revalidatePath("/reports");
  return { ok: true };
}

