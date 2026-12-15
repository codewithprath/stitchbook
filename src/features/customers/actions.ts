"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  customerSchema,
  type CustomerFormValues,
} from "@/features/customers/schemas";
import type {
  CustomerDetailData,
  CustomerOrderSummary,
  CustomerRow,
  OrderStatus,
} from "@/features/customers/types";
import type {
  GarmentTypeRecord,
  MeasurementFieldDef,
  MeasurementSetWithValues,
} from "@/features/measurements/types";
import { computeOrderTotals } from "@/features/orders/utils/totals";

export type CustomerActionResult = {
  ok: boolean;
  id?: string;
  error?: string;
};

export async function listCustomers(): Promise<CustomerRow[]> {
  const supabase = await createClient();
  const [{ data, error }, { data: rawOrders }] = await Promise.all([
    supabase
      .from("customers")
      .select("id, name, phone, address, notes, created_at")
      .order("name", { ascending: true }),
    supabase
      .from("orders")
      .select("customer_id, discount, order_items(price), order_extras(quantity, unit_price), payments(amount)"),
  ]);

  if (error || !data) {
    return [];
  }

  const balanceMap = new Map<string, number>();
  for (const o of rawOrders ?? []) {
    const cid = o.customer_id as string;
    const items = (o.order_items as Array<{ price: number | string }> | null) ?? [];
    const extras =
      (o.order_extras as Array<{
        quantity: number | string;
        unit_price: number | string;
      }> | null) ?? [];
    const payments = (o.payments as Array<{ amount: number | string }> | null) ?? [];
    const { balance: bal } = computeOrderTotals({
      items,
      extras,
      discount: Number(o.discount || 0),
      payments,
    });
    if (bal > 0) {
      balanceMap.set(cid, (balanceMap.get(cid) ?? 0) + bal);
    }
  }

  return (data as CustomerRow[]).map((c) => ({
    ...c,
    pending_balance: balanceMap.get(c.id) ?? 0,
  }));
}

export async function getCustomerDetail(
  id: string
): Promise<CustomerDetailData | null> {
  const supabase = await createClient();

  const { data: customer, error: customerError } = await supabase
    .from("customers")
    .select("id, name, phone, address, notes, created_at")
    .eq("id", id)
    .maybeSingle();

  if (customerError || !customer) {
    return null;
  }

  const [
    { data: rawOrders },
    { data: rawMeasurements },
    { data: rawFieldDefs },
    { data: rawGarmentTypes },
  ] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "id, order_no, order_date, delivery_date, status, is_urgent, discount, order_items(price), order_extras(quantity, unit_price), payments(amount)"
      )
      .eq("customer_id", id)
      .order("order_date", { ascending: false })
      .order("order_no", { ascending: false }),
    supabase
      .from("measurement_sets")
      .select(
        "id, customer_id, garment_type, unit, measured_on, notes, created_at, measurement_values(field_key, values)"
      )
      .eq("customer_id", id)
      .order("measured_on", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("measurement_field_defs")
      .select("id, garment_type, key, label, hint, sort_order, is_custom, is_active")
      .order("sort_order", { ascending: true }),
    supabase
      .from("garment_types")
      .select("id, key, label, sort_order, is_active, is_custom, created_at")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);

  let totalSpent = 0;
  let totalPaid = 0;

  const orders: CustomerOrderSummary[] = (rawOrders ?? []).map((o) => {
    const items = (o.order_items as Array<{ price: number | string }> | null) ?? [];
    const extras =
      (o.order_extras as Array<{
        quantity: number | string;
        unit_price: number | string;
      }> | null) ?? [];
    const payments =
      (o.payments as Array<{ amount: number | string }> | null) ?? [];

    const { discount, total: orderTotal, paid: paidAmount, balance } =
      computeOrderTotals({
        items,
        extras,
        discount: Number(o.discount || 0),
        payments,
      });

    totalSpent += orderTotal;
    totalPaid += paidAmount;

    return {
      id: o.id as string,
      order_no: o.order_no as number,
      order_date: o.order_date as string,
      delivery_date: (o.delivery_date as string | null) ?? null,
      status: o.status as OrderStatus,
      is_urgent: Boolean(o.is_urgent),
      discount,
      total_amount: orderTotal,
      paid_amount: paidAmount,
      balance,
    };
  });

  const measurementSets: MeasurementSetWithValues[] = (
    rawMeasurements ?? []
  ).map((m) => ({
    id: m.id as string,
    customer_id: m.customer_id as string,
    garment_type: m.garment_type as string,
    unit: m.unit as "in" | "cm",
    measured_on: m.measured_on as string,
    notes: (m.notes as string | null) ?? null,
    created_at: m.created_at as string,
    values: (
      (m.measurement_values as Array<{
        field_key: string;
        values: number[];
      }> | null) ?? []
    ).map((v) => ({
      field_key: v.field_key,
      values: (v.values ?? []).map(Number),
    })),
  }));

  return {
    customer: customer as CustomerRow,
    stats: {
      totalOrders: orders.length,
      totalSpent,
      totalPaid,
      pendingBalance: Math.max(0, totalSpent - totalPaid),
    },
    orders,
    measurementSets,
    fieldDefs: (rawFieldDefs ?? []) as MeasurementFieldDef[],
    garmentTypes: (rawGarmentTypes ?? []) as GarmentTypeRecord[],
  };
}

export async function createCustomer(
  values: CustomerFormValues
): Promise<CustomerActionResult> {
  const parsed = customerSchema.safeParse(values);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid customer details",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .insert({
      name: parsed.data.name,
      phone: parsed.data.phone,
      address: parsed.data.address || null,
      notes: parsed.data.notes || null,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: "Could not save customer. Please try again." };
  }

  revalidatePath("/customers");
  return { ok: true, id: data.id as string };
}

export async function updateCustomer(
  id: string,
  values: CustomerFormValues
): Promise<CustomerActionResult> {
  const parsed = customerSchema.safeParse(values);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid customer details",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("customers")
    .update({
      name: parsed.data.name,
      phone: parsed.data.phone,
      address: parsed.data.address || null,
      notes: parsed.data.notes || null,
    })
    .eq("id", id);

  if (error) {
    return { ok: false, error: "Could not update customer. Please try again." };
  }

  revalidatePath("/customers");
  revalidatePath(`/customers/${id}`);
  return { ok: true, id };
}

export async function deleteCustomer(id: string): Promise<CustomerActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("customers").delete().eq("id", id);

  if (error) {
    if (error.code === "23503") {
      return {
        ok: false,
        error: "Cannot delete this customer because they have existing orders.",
      };
    }
    return { ok: false, error: "Could not delete customer. Please try again." };
  }

  revalidatePath("/customers");
  return { ok: true };
}

export async function getExistingCustomerPhones(): Promise<string[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .select("phone")
    .not("phone", "is", null);

  if (error || !data) {
    return [];
  }

  return data
    .map((r) => (r.phone as string | null) ?? "")
    .filter(Boolean);
}

export type BatchImportResult = {
  ok: boolean;
  added: number;
  skipped: number;
  duplicates: number;
  error?: string;
};

export async function importCustomersBatch(
  rows: CustomerFormValues[]
): Promise<BatchImportResult> {
  const supabase = await createClient();
  const existingPhones = new Set(await getExistingCustomerPhones());

  let skipped = 0;
  let duplicates = 0;
  const toInsert: Array<{
    name: string;
    phone: string;
    address: string | null;
    notes: string | null;
  }> = [];

  for (const row of rows) {
    const parsed = customerSchema.safeParse(row);
    if (!parsed.success) {
      skipped += 1;
      continue;
    }

    if (existingPhones.has(parsed.data.phone)) {
      duplicates += 1;
      continue;
    }

    existingPhones.add(parsed.data.phone);
    toInsert.push({
      name: parsed.data.name,
      phone: parsed.data.phone,
      address: parsed.data.address || null,
      notes: parsed.data.notes || null,
    });
  }

  if (toInsert.length > 0) {
    const { error } = await supabase.from("customers").insert(toInsert);
    if (error) {
      return {
        ok: false,
        added: 0,
        skipped,
        duplicates,
        error: error.message,
      };
    }
  }

  revalidatePath("/customers");
  return {
    ok: true,
    added: toInsert.length,
    skipped,
    duplicates,
  };
}

