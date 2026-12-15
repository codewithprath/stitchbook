"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getTodayIST } from "@/features/calendar/utils";
import {
  karigarJobSchema,
  karigarPaymentSchema,
  karigarSchema,
  type KarigarInput,
  type KarigarJobInput,
  type KarigarPaymentInput,
} from "@/features/karigars/schemas";
import type {
  KarigarDashboardSummary,
  KarigarDetailData,
  KarigarJobRow,
  KarigarJobStatus,
  KarigarPaymentRow,
  KarigarRow,
  KarigarWorkTypeRow,
  KarigarsListData,
} from "@/features/karigars/types";
import { computeKarigarBalance } from "@/features/karigars/utils";

function revalidateKarigarPaths(karigarId?: string, orderId?: string | null) {
  revalidatePath("/more/karigars");
  if (karigarId) revalidatePath(`/more/karigars/${karigarId}`);
  if (orderId) revalidatePath(`/orders/${orderId}`);
  revalidatePath("/reports");
  revalidatePath("/");
}

function mapJobRow(row: Record<string, unknown>): KarigarJobRow {
  const kRaw = row.karigars as
    | { name?: string; phone?: string | null }
    | Array<{ name?: string; phone?: string | null }>
    | null;
  const k = Array.isArray(kRaw) ? kRaw[0] : kRaw;

  const wRaw = row.karigar_work_types as
    | { name?: string }
    | Array<{ name?: string }>
    | null;
  const w = Array.isArray(wRaw) ? wRaw[0] : wRaw;

  const oRaw = row.orders as
    | { order_no?: number }
    | Array<{ order_no?: number }>
    | null;
  const o = Array.isArray(oRaw) ? oRaw[0] : oRaw;

  const amount = Number(row.amount || 0);
  const paidAmount = Number(row.paid_amount || 0);

  return {
    id: row.id as string,
    karigar_id: row.karigar_id as string,
    karigar_name: k?.name ?? "Karigar",
    karigar_phone: k?.phone ?? null,
    work_type_id: row.work_type_id as string,
    work_type_name: w?.name ?? "Work",
    order_id: (row.order_id as string | null) ?? null,
    order_no: o?.order_no ?? null,
    order_item_id: (row.order_item_id as string | null) ?? null,
    given_date: row.given_date as string,
    due_date: (row.due_date as string | null) ?? null,
    returned_date: (row.returned_date as string | null) ?? null,
    quantity: Number(row.quantity || 0),
    rate: Number(row.rate || 0),
    amount,
    status: row.status as KarigarJobStatus,
    paid_amount: paidAmount,
    balance: computeKarigarBalance(amount, paidAmount),
    paid_date: (row.paid_date as string | null) ?? null,
    payment_mode: (row.payment_mode as "cash" | "upi" | "bank" | null) ?? null,
    note: (row.note as string | null) ?? null,
    created_at: row.created_at as string,
  };
}

export async function getKarigarsListData(): Promise<KarigarsListData> {
  const supabase = await createClient();
  const [
    { data: rawKarigars },
    { data: rawJobs },
    { data: rawWorkTypes },
    { data: rawOrders },
  ] = await Promise.all([
    supabase
      .from("karigars")
      .select("id, name, phone, speciality, notes, is_active, created_at")
      .order("name", { ascending: true }),
    supabase
      .from("karigar_jobs")
      .select("karigar_id, amount, paid_amount, status"),
    supabase
      .from("karigar_work_types")
      .select("id, name, default_rate, is_active")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("orders")
      .select("id, order_no, customers(name)")
      .order("order_no", { ascending: false })
      .limit(100),
  ]);

  const pendingMap = new Map<string, number>();
  const activeCountMap = new Map<string, number>();

  for (const job of rawJobs ?? []) {
    const kid = job.karigar_id as string;
    const bal = computeKarigarBalance(
      Number(job.amount || 0),
      Number(job.paid_amount || 0)
    );
    if (bal > 0) {
      pendingMap.set(kid, (pendingMap.get(kid) ?? 0) + bal);
    }
    if (job.status === "given") {
      activeCountMap.set(kid, (activeCountMap.get(kid) ?? 0) + 1);
    }
  }

  const karigars: KarigarRow[] = (rawKarigars ?? []).map((row) => ({
    id: row.id as string,
    name: row.name as string,
    phone: (row.phone as string | null) ?? null,
    speciality: (row.speciality as string | null) ?? null,
    notes: (row.notes as string | null) ?? null,
    is_active: Boolean(row.is_active),
    created_at: row.created_at as string,
    pending_amount: Math.round((pendingMap.get(row.id as string) ?? 0) * 100) / 100,
    active_jobs_count: activeCountMap.get(row.id as string) ?? 0,
  }));

  const orders = (rawOrders ?? []).map((o) => {
    const cRaw = o.customers as
      | { name?: string }
      | Array<{ name?: string }>
      | null;
    const c = Array.isArray(cRaw) ? cRaw[0] : cRaw;
    return {
      id: o.id as string,
      order_no: Number(o.order_no),
      customer_name: c?.name ?? "Customer",
    };
  });

  return {
    karigars,
    workTypes: (rawWorkTypes ?? []).map((w) => ({
      id: w.id as string,
      name: w.name as string,
      default_rate: Number(w.default_rate || 0),
      is_active: Boolean(w.is_active),
    })),
    orders,
  };
}

export async function getKarigarDetail(
  id: string
): Promise<KarigarDetailData | null> {
  const supabase = await createClient();
  const [
    { data: karigarRow },
    { data: rawJobs },
    { data: rawPayments },
    { data: rawWorkTypes },
    { data: rawOrders },
  ] = await Promise.all([
    supabase
      .from("karigars")
      .select("id, name, phone, speciality, notes, is_active, created_at")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("karigar_jobs")
      .select(
        "id, karigar_id, work_type_id, order_id, order_item_id, given_date, due_date, returned_date, quantity, rate, amount, status, paid_amount, paid_date, payment_mode, note, created_at, karigars(name, phone), karigar_work_types(name), orders(order_no)"
      )
      .eq("karigar_id", id)
      .order("given_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("karigar_payments")
      .select(
        "id, job_id, karigar_id, amount, mode, paid_on, note, created_at, karigars(name), karigar_jobs(karigar_work_types(name), orders(order_no))"
      )
      .eq("karigar_id", id)
      .order("paid_on", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("karigar_work_types")
      .select("id, name, default_rate, is_active")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("orders")
      .select("id, order_no, customers(name)")
      .order("order_no", { ascending: false })
      .limit(100),
  ]);

  if (!karigarRow) return null;

  const jobs = (rawJobs ?? []).map((r) => mapJobRow(r as Record<string, unknown>));

  const payments: KarigarPaymentRow[] = (rawPayments ?? []).map((p) => {
    const kRaw = p.karigars as
      | { name?: string }
      | Array<{ name?: string }>
      | null;
    const k = Array.isArray(kRaw) ? kRaw[0] : kRaw;
    const jRaw = p.karigar_jobs as
      | {
          karigar_work_types?: { name?: string } | Array<{ name?: string }> | null;
          orders?: { order_no?: number } | Array<{ order_no?: number }> | null;
        }
      | Array<{
          karigar_work_types?: { name?: string } | Array<{ name?: string }> | null;
          orders?: { order_no?: number } | Array<{ order_no?: number }> | null;
        }>
      | null;
    const j = Array.isArray(jRaw) ? jRaw[0] : jRaw;
    const w = Array.isArray(j?.karigar_work_types)
      ? j?.karigar_work_types[0]
      : j?.karigar_work_types;
    const o = Array.isArray(j?.orders) ? j?.orders[0] : j?.orders;

    return {
      id: p.id as string,
      job_id: p.job_id as string,
      karigar_id: p.karigar_id as string,
      karigar_name: k?.name ?? (karigarRow.name as string),
      work_type_name: w?.name ?? "Work",
      order_no: o?.order_no ?? null,
      amount: Number(p.amount || 0),
      mode: p.mode as "cash" | "upi" | "bank",
      paid_on: p.paid_on as string,
      note: (p.note as string | null) ?? null,
      created_at: p.created_at as string,
    };
  });

  let totalWorkGiven = 0;
  let totalPaid = 0;
  let pendingToPay = 0;
  for (const j of jobs) {
    totalWorkGiven += j.amount;
    totalPaid += j.paid_amount;
    pendingToPay += j.balance;
  }

  const orders = (rawOrders ?? []).map((o) => {
    const cRaw = o.customers as
      | { name?: string }
      | Array<{ name?: string }>
      | null;
    const c = Array.isArray(cRaw) ? cRaw[0] : cRaw;
    return {
      id: o.id as string,
      order_no: Number(o.order_no),
      customer_name: c?.name ?? "Customer",
    };
  });

  return {
    karigar: {
      id: karigarRow.id as string,
      name: karigarRow.name as string,
      phone: (karigarRow.phone as string | null) ?? null,
      speciality: (karigarRow.speciality as string | null) ?? null,
      notes: (karigarRow.notes as string | null) ?? null,
      is_active: Boolean(karigarRow.is_active),
      created_at: karigarRow.created_at as string,
    },
    workTypes: (rawWorkTypes ?? []).map((w) => ({
      id: w.id as string,
      name: w.name as string,
      default_rate: Number(w.default_rate || 0),
      is_active: Boolean(w.is_active),
    })),
    jobs,
    payments,
    orders,
    summary: {
      totalWorkGiven: Math.round(totalWorkGiven * 100) / 100,
      totalPaid: Math.round(totalPaid * 100) / 100,
      pendingToPay: Math.round(pendingToPay * 100) / 100,
    },
  };
}

export async function getOrderKarigarContext(orderId: string): Promise<{
  jobs: KarigarJobRow[];
  karigars: KarigarRow[];
  workTypes: KarigarWorkTypeRow[];
}> {
  const supabase = await createClient();
  const [{ data: rawJobs }, { data: rawKarigars }, { data: rawWorkTypes }] =
    await Promise.all([
      supabase
        .from("karigar_jobs")
        .select(
          "id, karigar_id, work_type_id, order_id, order_item_id, given_date, due_date, returned_date, quantity, rate, amount, status, paid_amount, paid_date, payment_mode, note, created_at, karigars(name, phone), karigar_work_types(name), orders(order_no)"
        )
        .eq("order_id", orderId)
        .order("given_date", { ascending: false }),
      supabase
        .from("karigars")
        .select("id, name, phone, speciality, notes, is_active, created_at")
        .eq("is_active", true)
        .order("name", { ascending: true }),
      supabase
        .from("karigar_work_types")
        .select("id, name, default_rate, is_active")
        .eq("is_active", true)
        .order("name", { ascending: true }),
    ]);

  return {
    jobs: (rawJobs ?? []).map((r) => mapJobRow(r as Record<string, unknown>)),
    karigars: (rawKarigars ?? []) as KarigarRow[],
    workTypes: (rawWorkTypes ?? []).map((w) => ({
      id: w.id as string,
      name: w.name as string,
      default_rate: Number(w.default_rate || 0),
      is_active: Boolean(w.is_active),
    })),
  };
}

export async function getKarigarDashboardSummary(): Promise<KarigarDashboardSummary> {
  const supabase = await createClient();
  const { data: rawJobs, error } = await supabase
    .from("karigar_jobs")
    .select(
      "id, karigar_id, work_type_id, order_id, order_item_id, given_date, due_date, returned_date, quantity, rate, amount, status, paid_amount, paid_date, payment_mode, note, created_at, karigars(name, phone), karigar_work_types(name), orders(order_no)"
    )
    .order("due_date", { ascending: true, nullsFirst: false });

  if (error || !rawJobs) {
    return { totalDues: 0, unreturnedJobs: [] };
  }

  const jobs = rawJobs.map((r) => mapJobRow(r as Record<string, unknown>));
  const totalDues = jobs.reduce((sum, j) => sum + j.balance, 0);
  const unreturnedJobs = jobs.filter((j) => j.status === "given").slice(0, 8);

  return {
    totalDues: Math.round(totalDues * 100) / 100,
    unreturnedJobs,
  };
}

export async function upsertKarigar(
  input: KarigarInput,
  id?: string
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const parsed = karigarSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid karigar details",
    };
  }

  const supabase = await createClient();
  const payload = {
    name: parsed.data.name,
    phone: parsed.data.phone || null,
    speciality: parsed.data.speciality || null,
    notes: parsed.data.notes || null,
    is_active: parsed.data.isActive,
  };

  if (id) {
    const { error } = await supabase.from("karigars").update(payload).eq("id", id);
    if (error) return { ok: false, error: error.message };
    revalidateKarigarPaths(id);
    return { ok: true, id };
  }

  const { data, error } = await supabase
    .from("karigars")
    .insert(payload)
    .select("id")
    .single();
  if (error || !data) {
    return { ok: false, error: error?.message ?? "Could not add karigar." };
  }
  revalidateKarigarPaths(data.id as string);
  return { ok: true, id: data.id as string };
}

export async function createKarigarWorkType(
  name: string,
  defaultRate: number
): Promise<{ ok: boolean; workType?: KarigarWorkTypeRow; error?: string }> {
  const trimmed = name.trim();
  if (!trimmed) return { ok: false, error: "Work type name is required." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("karigar_work_types")
    .insert({
      name: trimmed,
      default_rate: Math.max(0, Number(defaultRate || 0)),
      is_active: true,
    })
    .select("id, name, default_rate, is_active")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Could not add work type." };
  }

  revalidateKarigarPaths();
  return {
    ok: true,
    workType: {
      id: data.id as string,
      name: data.name as string,
      default_rate: Number(data.default_rate || 0),
      is_active: Boolean(data.is_active),
    },
  };
}

export async function createKarigarJob(
  input: KarigarJobInput
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const parsed = karigarJobSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid job details",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("karigar_jobs")
    .insert({
      karigar_id: parsed.data.karigarId,
      work_type_id: parsed.data.workTypeId,
      order_id: parsed.data.orderId || null,
      order_item_id: parsed.data.orderItemId || null,
      given_date: parsed.data.givenDate,
      due_date: parsed.data.dueDate || null,
      quantity: parsed.data.quantity,
      rate: parsed.data.rate,
      amount: parsed.data.amount,
      status: "given",
      paid_amount: 0,
      note: parsed.data.note || null,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Could not create job." };
  }

  revalidateKarigarPaths(parsed.data.karigarId, parsed.data.orderId);
  return { ok: true, id: data.id as string };
}

export async function markKarigarJobReturned(
  jobId: string,
  karigarId: string,
  orderId?: string | null
): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const { data: job } = await supabase
    .from("karigar_jobs")
    .select("status")
    .eq("id", jobId)
    .single();

  const nextStatus = job?.status === "paid" ? "paid" : "returned";
  const { error } = await supabase
    .from("karigar_jobs")
    .update({
      status: nextStatus,
      returned_date: getTodayIST(),
    })
    .eq("id", jobId);

  if (error) return { ok: false, error: error.message };

  revalidateKarigarPaths(karigarId, orderId);
  return { ok: true };
}

export async function recordKarigarPayment(
  input: KarigarPaymentInput
): Promise<{ ok: boolean; error?: string }> {
  const parsed = karigarPaymentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid payment details",
    };
  }

  const supabase = await createClient();
  const { data: job, error: jobErr } = await supabase
    .from("karigar_jobs")
    .select("id, karigar_id, order_id, amount, paid_amount, status")
    .eq("id", parsed.data.jobId)
    .single();

  if (jobErr || !job) {
    return { ok: false, error: "Karigar job not found." };
  }

  const currentPaid = Number(job.paid_amount || 0);
  const totalAmount = Number(job.amount || 0);
  const balance = computeKarigarBalance(totalAmount, currentPaid);

  if (parsed.data.amount > balance + 0.001) {
    return {
      ok: false,
      error: `Amount exceeds pending balance of ₹${balance}.`,
    };
  }

  const { error: payErr } = await supabase.from("karigar_payments").insert({
    job_id: job.id,
    karigar_id: job.karigar_id,
    amount: parsed.data.amount,
    mode: parsed.data.mode,
    paid_on: parsed.data.paidOn,
    note: parsed.data.note || null,
  });

  if (payErr) return { ok: false, error: payErr.message };

  const newPaid = Math.round((currentPaid + parsed.data.amount) * 100) / 100;
  const newBalance = computeKarigarBalance(totalAmount, newPaid);
  const nextStatus: KarigarJobStatus =
    newBalance === 0 ? "paid" : (job.status as KarigarJobStatus);

  const { error: updErr } = await supabase
    .from("karigar_jobs")
    .update({
      paid_amount: newPaid,
      paid_date: parsed.data.paidOn,
      payment_mode: parsed.data.mode,
      status: nextStatus,
    })
    .eq("id", job.id);

  if (updErr) return { ok: false, error: updErr.message };

  revalidateKarigarPaths(
    job.karigar_id as string,
    (job.order_id as string | null) ?? null
  );
  return { ok: true };
}
