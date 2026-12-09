"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  checkOrderNumberAvailability,
  getNextOrderNumber,
} from "@/features/orders/actions";
import {
  saveScannedSlipSchema,
  type SaveScannedSlipInput,
} from "@/features/scan-slip/schemas";
import { extractSlipFromImage } from "@/features/scan-slip/vision-provider";
import type { ExtractedSlipData } from "@/features/scan-slip/types";

export async function extractSlipAction(formData: FormData): Promise<{
  ok: boolean;
  data?: ExtractedSlipData;
  error?: string;
}> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Please select or capture a slip photo first." };
  }

  try {
    const arrayBuf = await file.arrayBuffer();
    const base64 = Buffer.from(arrayBuf).toString("base64");
    const mimeType = file.type || "image/jpeg";

    const data = await extractSlipFromImage(base64, mimeType);
    if (!data.readable) {
      return {
        ok: false,
        error:
          data.unreadableReason ||
          "Image was too blurry or no readable text was found. Please retake in good light.",
      };
    }

    return { ok: true, data };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Could not read the slip. Please retake and try again.";
    return { ok: false, error: message };
  }
}

export async function saveScannedSlipAction(
  input: SaveScannedSlipInput
): Promise<{ ok: boolean; orderId?: string; error?: string }> {
  const parsed = saveScannedSlipSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid scanned slip details",
    };
  }

  const supabase = await createClient();
  const d = parsed.data;

  // 1. Match existing customer by phone or create new
  let customerId: string | null = null;
  if (d.phone) {
    const { data: existing } = await supabase
      .from("customers")
      .select("id")
      .eq("phone", d.phone)
      .maybeSingle();
    if (existing?.id) {
      customerId = existing.id as string;
    }
  }

  if (!customerId) {
    const { data: createdCust, error: custErr } = await supabase
      .from("customers")
      .insert({
        name: d.customerName,
        phone: d.phone || null,
      })
      .select("id")
      .single();

    if (custErr || !createdCust) {
      return {
        ok: false,
        error: custErr?.message ?? "Could not create customer.",
      };
    }
    customerId = createdCust.id as string;
  }

  // 2. Create measurement set if any measurements were extracted/entered
  let measurementSetId: string | null = null;
  const nonEmptyMeasurements = d.measurements.filter(
    (m) => m.values.length > 0
  );

  if (nonEmptyMeasurements.length > 0) {
    const { data: msRow, error: msErr } = await supabase
      .from("measurement_sets")
      .insert({
        customer_id: customerId,
        garment_type: d.garmentType,
        unit: d.unit,
        measured_on: d.orderDate,
        notes: d.notes || null,
      })
      .select("id")
      .single();

    if (!msErr && msRow?.id) {
      measurementSetId = msRow.id as string;
      await supabase.from("measurement_values").insert(
        nonEmptyMeasurements.map((m) => ({
          set_id: measurementSetId!,
          field_key: m.fieldKey,
          values: m.values,
        }))
      );
    }
  }

  // 3. Create order with paper slip order_no (or next free number)
  const parsedSlipNo = d.oldOrderNumber
    ? Number(String(d.oldOrderNumber).replace(/\D/g, ""))
    : NaN;
  const targetOrderNo =
    Number.isInteger(parsedSlipNo) && parsedSlipNo > 0
      ? parsedSlipNo
      : await getNextOrderNumber();

  const availability = await checkOrderNumberAvailability(targetOrderNo);
  if (!availability.available) {
    return { ok: false, error: availability.error };
  }

  const { data: orderRow, error: orderErr } = await supabase
    .from("orders")
    .insert({
      order_no: targetOrderNo,
      customer_id: customerId,
      order_date: d.orderDate,
      delivery_date: d.deliveryDate || null,
      paid_date: d.paidDate || null,
      status: "received",
      is_urgent: false,
      discount: 0,
    })
    .select("id")
    .single();

  if (orderErr || !orderRow) {
    return { ok: false, error: orderErr?.message ?? "Could not create order." };
  }

  const orderId = orderRow.id as string;

  // 4. Create order items
  const slipPrefix = d.oldOrderNumber ? `Paper slip #${d.oldOrderNumber}` : "";
  const extraNote = [slipPrefix, d.notes].filter(Boolean).join(" · ");

  const itemInserts = d.items.map((item, idx) => ({
    order_id: orderId,
    garment_type: item.garmentType,
    description: item.description || null,
    design_note:
      idx === 0
        ? [item.designNote, extraNote].filter(Boolean).join(" · ") || null
        : item.designNote || null,
    price: item.price,
    measurement_set_id:
      item.garmentType === d.garmentType ? measurementSetId : null,
  }));

  const { data: createdItems, error: itemsErr } = await supabase
    .from("order_items")
    .insert(itemInserts)
    .select("id");

  if (itemsErr || !createdItems || createdItems.length === 0) {
    await supabase.from("orders").delete().eq("id", orderId);
    return {
      ok: false,
      error: itemsErr?.message ?? "Could not save order items.",
    };
  }

  // 5. Record advance payment if any
  if (d.advance > 0) {
    await supabase.from("payments").insert({
      order_id: orderId,
      amount: d.advance,
      mode: d.paymentMode,
      paid_on: d.paidDate || d.orderDate,
      note: "Advance (scanned slip)",
    });
  }

  // 6. Attach original slip photo to the first order item
  await supabase.from("order_item_photos").insert({
    order_item_id: createdItems[0].id as string,
    url: d.slipPhotoUrl,
    storage_path: d.slipStoragePath,
    label: "reference_design",
  });

  revalidatePath("/orders");
  revalidatePath("/customers");
  revalidatePath(`/customers/${customerId}`);
  revalidatePath("/");

  return { ok: true, orderId };
}

