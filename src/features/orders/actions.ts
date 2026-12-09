"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  orderInputSchema,
  orderStatusSchema,
  paymentInputSchema,
  type OrderInput,
  type PaymentInput,
} from "@/features/orders/schemas";
import { getGarmentLabel } from "@/features/measurements/utils";
import type { OrderStatus } from "@/features/customers/types";
import type { OrderItemPhotoRow } from "@/features/designs/types";
import type {
  CustomerMeasurementOption,
  OrderDetailData,
  OrderItemRow,
  OrderListItem,
  OrderPaymentRow,
} from "@/features/orders/types";

export type OrderActionResult = {
  ok: boolean;
  id?: string;
  error?: string;
};

export async function listOrders(): Promise<OrderListItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, order_no, customer_id, order_date, delivery_date, status, is_urgent, discount, customers(name, phone), order_items(garment_type, description, price), payments(amount)"
    )
    .order("delivery_date", { ascending: true, nullsFirst: false })
    .order("order_no", { ascending: false });

  if (error || !data) {
    return [];
  }

  return data.map((row) => {
    const custRaw = row.customers as
      | { name?: string; phone?: string | null }
      | { name?: string; phone?: string | null }[]
      | null;
    const cust = Array.isArray(custRaw) ? custRaw[0] : custRaw;

    const items =
      (row.order_items as Array<{
        garment_type: string;
        description: string | null;
        price: number | string;
      }> | null) ?? [];
    const payments =
      (row.payments as Array<{ amount: number | string }> | null) ?? [];

    const subtotal = items.reduce((s, i) => s + Number(i.price || 0), 0);
    const discount = Number(row.discount || 0);
    const totalAmount = Math.max(0, subtotal - discount);
    const paidAmount = payments.reduce((s, p) => s + Number(p.amount || 0), 0);

    const summary = items
      .map((i) => i.description?.trim() || getGarmentLabel(i.garment_type))
      .join(", ");

    return {
      id: row.id as string,
      order_no: row.order_no as number,
      customer_id: row.customer_id as string,
      customer_name: cust?.name ?? "Unknown",
      customer_phone: cust?.phone ?? null,
      order_date: row.order_date as string,
      delivery_date: (row.delivery_date as string | null) ?? null,
      status: row.status as OrderStatus,
      is_urgent: Boolean(row.is_urgent),
      discount,
      items_count: items.length,
      items_summary: summary || "No items",
      total_amount: totalAmount,
      paid_amount: paidAmount,
      balance: Math.max(0, totalAmount - paidAmount),
    };
  });
}

export async function getOrderDetail(
  id: string
): Promise<OrderDetailData | null> {
  const supabase = await createClient();
  const { data: row, error } = await supabase
    .from("orders")
    .select(
      "id, order_no, customer_id, order_date, delivery_date, status, is_urgent, discount, paid_date, created_at, customers(name, phone), order_items(id, order_id, garment_type, description, design_note, price, measurement_set_id, measurement_sets(id, garment_type, unit, measured_on, measurement_values(field_key, values)), order_item_photos(id, order_item_id, url, storage_path, label, created_at)), payments(id, order_id, amount, mode, paid_on, note)"
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !row) {
    return null;
  }

  const custRaw = row.customers as
    | { name?: string; phone?: string | null }
    | { name?: string; phone?: string | null }[]
    | null;
  const cust = Array.isArray(custRaw) ? custRaw[0] : custRaw;

  const rawItems =
    (row.order_items as Array<{
      id: string;
      order_id: string;
      garment_type: string;
      description: string | null;
      design_note: string | null;
      price: number | string;
      measurement_set_id: string | null;
      measurement_sets:
        | {
            id: string;
            garment_type: string;
            unit: "in" | "cm";
            measured_on: string;
            measurement_values?: Array<{ field_key: string; values: number[] }>;
          }
        | Array<{
            id: string;
            garment_type: string;
            unit: "in" | "cm";
            measured_on: string;
            measurement_values?: Array<{ field_key: string; values: number[] }>;
          }>
        | null;
      order_item_photos: OrderItemPhotoRow[] | null;
    }> | null) ?? [];

  const items: OrderItemRow[] = rawItems.map((i) => {
    const msRaw = i.measurement_sets;
    const ms = Array.isArray(msRaw) ? msRaw[0] ?? null : msRaw;
    return {
      id: i.id,
      order_id: i.order_id,
      garment_type: i.garment_type,
      description: i.description,
      design_note: i.design_note,
      price: Number(i.price || 0),
      measurement_set_id: i.measurement_set_id,
      measurement_set: ms,
      photos: (i.order_item_photos ?? []).sort((a, b) =>
        b.created_at.localeCompare(a.created_at)
      ),
    };
  });

  const payments: OrderPaymentRow[] = (
    (row.payments as Array<{
      id: string;
      order_id: string;
      amount: number | string;
      mode: "cash" | "upi" | "bank";
      paid_on: string;
      note: string | null;
    }> | null) ?? []
  ).map((p) => ({
    id: p.id,
    order_id: p.order_id,
    amount: Number(p.amount || 0),
    mode: p.mode,
    paid_on: p.paid_on,
    note: p.note,
  }));

  const subtotal = items.reduce((s, i) => s + i.price, 0);
  const discount = Number(row.discount || 0);
  const totalAmount = Math.max(0, subtotal - discount);
  const paidAmount = payments.reduce((s, p) => s + p.amount, 0);

  return {
    id: row.id as string,
    order_no: row.order_no as number,
    customer_id: row.customer_id as string,
    customer_name: cust?.name ?? "Unknown",
    customer_phone: cust?.phone ?? null,
    order_date: row.order_date as string,
    delivery_date: (row.delivery_date as string | null) ?? null,
    status: row.status as OrderStatus,
    is_urgent: Boolean(row.is_urgent),
    discount,
    paid_date: (row.paid_date as string | null) ?? null,
    created_at: row.created_at as string,
    items,
    payments,
    subtotal,
    total_amount: totalAmount,
    paid_amount: paidAmount,
    balance: Math.max(0, totalAmount - paidAmount),
  };
}

export async function getDeliveryLoadMap(): Promise<Record<string, number>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select("delivery_date")
    .neq("status", "delivered")
    .not("delivery_date", "is", null);

  if (error || !data) {
    return {};
  }

  const map: Record<string, number> = {};
  for (const row of data) {
    const d = row.delivery_date as string | null;
    if (d) {
      map[d] = (map[d] ?? 0) + 1;
    }
  }
  return map;
}

export async function getCustomerMeasurementOptions(
  customerId: string
): Promise<CustomerMeasurementOption[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("measurement_sets")
    .select("id, garment_type, unit, measured_on")
    .eq("customer_id", customerId)
    .order("measured_on", { ascending: false })
    .order("created_at", { ascending: false });

  if (error || !data) {
    return [];
  }

  return data as CustomerMeasurementOption[];
}

async function syncOrderPaidDate(
  supabase: Awaited<ReturnType<typeof createClient>>,
  orderId: string
) {
  const { data: order } = await supabase
    .from("orders")
    .select("discount, order_items(price), payments(amount, paid_on)")
    .eq("id", orderId)
    .maybeSingle();

  if (!order) return;

  const items =
    (order.order_items as Array<{ price: number | string }> | null) ?? [];
  const payments =
    (order.payments as Array<{ amount: number | string; paid_on: string }> | null) ??
    [];

  const subtotal = items.reduce((s, i) => s + Number(i.price || 0), 0);
  const total = Math.max(0, subtotal - Number(order.discount || 0));
  const paid = payments.reduce((s, p) => s + Number(p.amount || 0), 0);

  let paidDate: string | null = null;
  if (payments.length > 0 && paid >= total) {
    paidDate = payments
      .map((p) => p.paid_on)
      .sort()
      .at(-1) ?? null;
  }

  await supabase.from("orders").update({ paid_date: paidDate }).eq("id", orderId);
}

export async function getNextOrderNumber(): Promise<number> {
  const supabase = await createClient();
  const [{ data: maxRows }, { data: settingsRow }] = await Promise.all([
    supabase
      .from("orders")
      .select("order_no")
      .order("order_no", { ascending: false })
      .limit(1),
    supabase
      .from("settings")
      .select("starting_order_no")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  if (maxRows && maxRows.length > 0) {
    return Number(maxRows[0].order_no) + 1;
  }
  return Number(settingsRow?.starting_order_no ?? 1001);
}

export async function checkOrderNumberAvailability(
  orderNo: number,
  excludeOrderId?: string
): Promise<{ available: boolean; nextFree?: number; error?: string }> {
  if (!Number.isInteger(orderNo) || orderNo < 1) {
    return { available: false, error: "Order number must be a positive whole number." };
  }

  const supabase = await createClient();
  let query = supabase
    .from("orders")
    .select("id")
    .eq("order_no", orderNo)
    .limit(1);

  if (excludeOrderId) {
    query = query.neq("id", excludeOrderId);
  }

  const { data } = await query;
  if (data && data.length > 0) {
    const nextFree = await getNextOrderNumber();
    return {
      available: false,
      nextFree,
      error: `#${orderNo} already exists, next free is #${nextFree}`,
    };
  }

  return { available: true };
}

export async function updateOrderNumber(
  orderId: string,
  orderNo: number
): Promise<OrderActionResult> {
  const availability = await checkOrderNumberAvailability(orderNo, orderId);
  if (!availability.available) {
    return { ok: false, error: availability.error };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("orders")
    .update({ order_no: orderNo })
    .eq("id", orderId);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/orders");
  revalidatePath(`/orders/${orderId}`);
  revalidatePath(`/orders/${orderId}/receipt`);
  revalidatePath("/");
  revalidatePath("/reports");
  revalidatePath("/calendar");
  return { ok: true, id: orderId };
}

export async function createOrder(
  input: OrderInput
): Promise<OrderActionResult> {
  const parsed = orderInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid order details",
    };
  }

  const targetOrderNo = parsed.data.orderNo ?? (await getNextOrderNumber());
  const availability = await checkOrderNumberAvailability(targetOrderNo);
  if (!availability.available) {
    return {
      ok: false,
      error: availability.error,
    };
  }

  const supabase = await createClient();
  const { data: orderRow, error: orderError } = await supabase
    .from("orders")
    .insert({
      order_no: targetOrderNo,
      customer_id: parsed.data.customerId,
      order_date: parsed.data.orderDate,
      delivery_date: parsed.data.deliveryDate || null,
      status: "received",
      is_urgent: parsed.data.isUrgent,
      discount: parsed.data.discount,
    })
    .select("id")
    .single();

  if (orderError || !orderRow) {
    return {
      ok: false,
      error: orderError?.message ?? "Could not create order.",
    };
  }

  const itemRows = parsed.data.items.map((item) => ({
    order_id: orderRow.id as string,
    garment_type: item.garmentType,
    description: item.description || null,
    design_note: item.designNote || null,
    price: item.price,
    measurement_set_id: item.measurementSetId || null,
  }));

  const { error: itemsError } = await supabase
    .from("order_items")
    .insert(itemRows);

  if (itemsError) {
    await supabase.from("orders").delete().eq("id", orderRow.id);
    return {
      ok: false,
      error: itemsError.message ?? "Could not save order items.",
    };
  }

  if (parsed.data.advancePayment && parsed.data.advancePayment.amount > 0) {
    await supabase.from("payments").insert({
      order_id: orderRow.id as string,
      amount: parsed.data.advancePayment.amount,
      mode: parsed.data.advancePayment.mode,
      paid_on: parsed.data.advancePayment.paidOn,
      note: parsed.data.advancePayment.note || "Advance",
    });
    await syncOrderPaidDate(supabase, orderRow.id as string);
  }

  revalidatePath("/orders");
  revalidatePath(`/customers/${parsed.data.customerId}`);
  revalidatePath("/");
  return { ok: true, id: orderRow.id as string };
}

export async function updateOrder(
  id: string,
  input: OrderInput
): Promise<OrderActionResult> {
  const parsed = orderInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid order details",
    };
  }

  if (parsed.data.orderNo !== undefined) {
    const availability = await checkOrderNumberAvailability(
      parsed.data.orderNo,
      id
    );
    if (!availability.available) {
      return { ok: false, error: availability.error };
    }
  }

  const supabase = await createClient();
  const { error: orderError } = await supabase
    .from("orders")
    .update({
      ...(parsed.data.orderNo !== undefined
        ? { order_no: parsed.data.orderNo }
        : {}),
      customer_id: parsed.data.customerId,
      order_date: parsed.data.orderDate,
      delivery_date: parsed.data.deliveryDate || null,
      is_urgent: parsed.data.isUrgent,
      discount: parsed.data.discount,
    })
    .eq("id", id);

  if (orderError) {
    return { ok: false, error: orderError.message };
  }

  const { error: delError } = await supabase
    .from("order_items")
    .delete()
    .eq("order_id", id);

  if (delError) {
    return { ok: false, error: delError.message };
  }

  const itemRows = parsed.data.items.map((item) => ({
    order_id: id,
    garment_type: item.garmentType,
    description: item.description || null,
    design_note: item.designNote || null,
    price: item.price,
    measurement_set_id: item.measurementSetId || null,
  }));

  const { error: insError } = await supabase
    .from("order_items")
    .insert(itemRows);

  if (insError) {
    return { ok: false, error: insError.message };
  }

  await syncOrderPaidDate(supabase, id);

  revalidatePath("/orders");
  revalidatePath(`/orders/${id}`);
  revalidatePath(`/customers/${parsed.data.customerId}`);
  revalidatePath("/");
  return { ok: true, id };
}

export async function updateOrderStatus(
  id: string,
  status: OrderStatus
): Promise<OrderActionResult> {
  const parsed = orderStatusSchema.safeParse(status);
  if (!parsed.success) {
    return { ok: false, error: "Invalid status" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("orders")
    .update({ status: parsed.data })
    .eq("id", id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/orders");
  revalidatePath(`/orders/${id}`);
  revalidatePath("/");
  return { ok: true, id };
}

export async function deleteOrder(id: string): Promise<OrderActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("orders").delete().eq("id", id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/orders");
  revalidatePath("/");
  return { ok: true };
}

export async function recordPayment(
  input: PaymentInput
): Promise<OrderActionResult> {
  const parsed = paymentInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid payment details",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("payments")
    .insert({
      order_id: parsed.data.orderId,
      amount: parsed.data.amount,
      mode: parsed.data.mode,
      paid_on: parsed.data.paidOn,
      note: parsed.data.note || null,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Could not record payment." };
  }

  await syncOrderPaidDate(supabase, parsed.data.orderId);

  revalidatePath("/orders");
  revalidatePath(`/orders/${parsed.data.orderId}`);
  revalidatePath("/");
  return { ok: true, id: data.id as string };
}

export async function deletePayment(
  paymentId: string,
  orderId: string
): Promise<OrderActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("payments").delete().eq("id", paymentId);

  if (error) {
    return { ok: false, error: error.message };
  }

  await syncOrderPaidDate(supabase, orderId);

  revalidatePath("/orders");
  revalidatePath(`/orders/${orderId}`);
  revalidatePath("/");
  return { ok: true };
}

