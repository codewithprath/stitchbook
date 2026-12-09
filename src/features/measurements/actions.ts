"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  createCustomFieldSchema,
  createGarmentTypeSchema,
  garmentNameSchema,
  measurementSetInputSchema,
  renameFieldSchema,
  type CreateGarmentTypeInput,
  type MeasurementSetInput,
} from "@/features/measurements/schemas";
import type {
  GarmentTypeRecord,
  MeasurementFieldDef,
} from "@/features/measurements/types";
import {
  COMMON_MEASUREMENT_FIELDS,
  slugifyGarmentKey,
} from "@/features/measurements/utils";

export type MeasurementActionResult = {
  ok: boolean;
  id?: string;
  field?: MeasurementFieldDef;
  error?: string;
};

export type GarmentTypeActionResult = {
  ok: boolean;
  garment?: GarmentTypeRecord;
  fields?: MeasurementFieldDef[];
  inUse?: boolean;
  error?: string;
};

function revalidateAllGarmentPaths() {
  revalidatePath("/customers");
  revalidatePath("/orders");
  revalidatePath("/orders/new");
  revalidatePath("/orders/scan");
  revalidatePath("/designs");
  revalidatePath("/reports");
  revalidatePath("/more/settings");
  revalidatePath("/more/measurements");
}

export async function listGarmentTypes(options?: {
  includeInactive?: boolean;
}): Promise<GarmentTypeRecord[]> {
  const supabase = await createClient();
  let query = supabase
    .from("garment_types")
    .select("id, key, label, sort_order, is_active, is_custom, created_at")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (!options?.includeInactive) {
    query = query.eq("is_active", true);
  }

  const { data, error } = await query;
  if (error || !data) {
    return [];
  }

  return data as GarmentTypeRecord[];
}

export async function createGarmentType(
  input: CreateGarmentTypeInput
): Promise<GarmentTypeActionResult> {
  const parsed = createGarmentTypeSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid garment name",
    };
  }

  const label = parsed.data.label;
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("garment_types")
    .select("id, key, label, sort_order");

  const normalizedLabel = label.toLowerCase();
  const duplicate = (existing ?? []).find(
    (g) => (g.label as string).trim().toLowerCase() === normalizedLabel
  );
  if (duplicate) {
    return {
      ok: false,
      error: `"${duplicate.label}" already exists.`,
    };
  }

  const baseSlug = slugifyGarmentKey(label) || "garment";
  const existingKeys = new Set((existing ?? []).map((g) => g.key as string));
  let key = baseSlug;
  let suffix = 2;
  while (existingKeys.has(key)) {
    key = `${baseSlug}_${suffix}`;
    suffix++;
  }

  const maxSort = (existing ?? []).reduce(
    (max, g) => Math.max(max, Number(g.sort_order ?? 0)),
    0
  );

  const { data: created, error: insertErr } = await supabase
    .from("garment_types")
    .insert({
      key,
      label,
      sort_order: maxSort + 1,
      is_active: true,
      is_custom: true,
    })
    .select("id, key, label, sort_order, is_active, is_custom, created_at")
    .single();

  if (insertErr || !created) {
    return {
      ok: false,
      error: insertErr?.message ?? "Could not create garment type.",
    };
  }

  let createdFields: MeasurementFieldDef[] = [];

  if (parsed.data.templateMode === "common") {
    const rows = COMMON_MEASUREMENT_FIELDS.map((f, idx) => ({
      garment_type: key,
      key: f.key,
      label: f.label,
      sort_order: idx + 1,
      is_custom: false,
      is_active: true,
    }));
    const { data: insertedFields } = await supabase
      .from("measurement_field_defs")
      .insert(rows)
      .select(
        "id, garment_type, key, label, hint, sort_order, is_custom, is_active"
      );
    createdFields = (insertedFields ?? []) as MeasurementFieldDef[];
  } else if (
    parsed.data.templateMode === "copy" &&
    parsed.data.copyFromKey
  ) {
    const { data: sourceFields } = await supabase
      .from("measurement_field_defs")
      .select("key, label, hint, sort_order, is_active")
      .eq("garment_type", parsed.data.copyFromKey)
      .order("sort_order", { ascending: true });

    if (sourceFields && sourceFields.length > 0) {
      const rows = sourceFields.map((f, idx) => ({
        garment_type: key,
        key: f.key as string,
        label: f.label as string,
        hint: (f.hint as string | null) ?? null,
        sort_order: idx + 1,
        is_custom: false,
        is_active: Boolean(f.is_active),
      }));
      const { data: insertedFields } = await supabase
        .from("measurement_field_defs")
        .insert(rows)
        .select(
          "id, garment_type, key, label, hint, sort_order, is_custom, is_active"
        );
      createdFields = (insertedFields ?? []) as MeasurementFieldDef[];
    }
  }

  revalidateAllGarmentPaths();
  return {
    ok: true,
    garment: created as GarmentTypeRecord,
    fields: createdFields,
  };
}

export async function renameGarmentType(
  id: string,
  label: string
): Promise<GarmentTypeActionResult> {
  const parsed = garmentNameSchema.safeParse(label);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid garment name",
    };
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("garment_types")
    .select("id, label");

  const normalized = parsed.data.toLowerCase();
  const duplicate = (existing ?? []).find(
    (g) =>
      g.id !== id && (g.label as string).trim().toLowerCase() === normalized
  );
  if (duplicate) {
    return {
      ok: false,
      error: `"${duplicate.label}" already exists.`,
    };
  }

  const { data, error } = await supabase
    .from("garment_types")
    .update({ label: parsed.data })
    .eq("id", id)
    .select("id, key, label, sort_order, is_active, is_custom, created_at")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Could not rename garment." };
  }

  revalidateAllGarmentPaths();
  return { ok: true, garment: data as GarmentTypeRecord };
}

export async function toggleGarmentTypeActive(
  id: string,
  isActive: boolean
): Promise<GarmentTypeActionResult> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("garment_types")
    .update({ is_active: isActive })
    .eq("id", id)
    .select("id, key, label, sort_order, is_active, is_custom, created_at")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Could not update garment." };
  }

  revalidateAllGarmentPaths();
  return { ok: true, garment: data as GarmentTypeRecord };
}

export async function reorderGarmentTypes(
  orderedIds: string[]
): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  await Promise.all(
    orderedIds.map((id, index) =>
      supabase
        .from("garment_types")
        .update({ sort_order: index + 1 })
        .eq("id", id)
    )
  );

  revalidateAllGarmentPaths();
  return { ok: true };
}

export async function deleteGarmentType(
  id: string
): Promise<GarmentTypeActionResult> {
  const supabase = await createClient();
  const { data: garment } = await supabase
    .from("garment_types")
    .select("id, key, label, is_custom")
    .eq("id", id)
    .maybeSingle();

  if (!garment) {
    return { ok: false, error: "Garment type not found." };
  }

  if (!garment.is_custom) {
    return {
      ok: false,
      error: "Built-in garment presets cannot be deleted. You can hide it instead.",
    };
  }

  const [{ count: measurementCount }, { count: orderItemCount }] =
    await Promise.all([
      supabase
        .from("measurement_sets")
        .select("id", { count: "exact", head: true })
        .eq("garment_type", garment.key),
      supabase
        .from("order_items")
        .select("id", { count: "exact", head: true })
        .eq("garment_type", garment.key),
    ]);

  if ((measurementCount ?? 0) > 0 || (orderItemCount ?? 0) > 0) {
    return {
      ok: false,
      inUse: true,
      error: `"${garment.label}" is used in ${measurementCount ?? 0} measurement(s) and ${orderItemCount ?? 0} order item(s). Hide it instead so old records stay intact.`,
    };
  }

  // Delete its field definitions first (FK is ON DELETE RESTRICT)
  const { error: fieldsDelErr } = await supabase
    .from("measurement_field_defs")
    .delete()
    .eq("garment_type", garment.key);

  if (fieldsDelErr) {
    return { ok: false, error: fieldsDelErr.message };
  }

  const { error: delErr } = await supabase
    .from("garment_types")
    .delete()
    .eq("id", id);

  if (delErr) {
    return { ok: false, error: delErr.message };
  }

  revalidateAllGarmentPaths();
  return { ok: true };
}

export async function listMeasurementFieldDefs(
  garmentType?: string
): Promise<MeasurementFieldDef[]> {
  const supabase = await createClient();
  let query = supabase
    .from("measurement_field_defs")
    .select("id, garment_type, key, label, hint, sort_order, is_custom, is_active")
    .order("sort_order", { ascending: true });

  if (garmentType) {
    query = query.eq("garment_type", garmentType);
  }

  const { data, error } = await query;
  if (error || !data) {
    return [];
  }

  return data as MeasurementFieldDef[];
}

export async function createMeasurementSet(
  input: MeasurementSetInput
): Promise<MeasurementActionResult> {
  const parsed = measurementSetInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid measurement data",
    };
  }

  const nonEmptyValues = parsed.data.values.filter((v) => v.values.length > 0);
  if (nonEmptyValues.length === 0) {
    return { ok: false, error: "Enter at least one measurement value." };
  }

  const supabase = await createClient();
  const { data: setRow, error: setError } = await supabase
    .from("measurement_sets")
    .insert({
      customer_id: parsed.data.customerId,
      garment_type: parsed.data.garmentType,
      unit: parsed.data.unit,
      measured_on: parsed.data.measuredOn,
      notes: parsed.data.notes || null,
    })
    .select("id")
    .single();

  if (setError || !setRow) {
    return {
      ok: false,
      error: setError?.message ?? "Could not save measurement set.",
    };
  }

  const valueRows = nonEmptyValues.map((item) => ({
    set_id: setRow.id as string,
    field_key: item.fieldKey,
    values: item.values,
  }));

  const { error: valuesError } = await supabase
    .from("measurement_values")
    .insert(valueRows);

  if (valuesError) {
    await supabase.from("measurement_sets").delete().eq("id", setRow.id);
    return {
      ok: false,
      error: valuesError.message ?? "Could not save measurement values.",
    };
  }

  revalidatePath(`/customers/${parsed.data.customerId}`);
  return { ok: true, id: setRow.id as string };
}

export async function updateMeasurementSet(
  setId: string,
  input: MeasurementSetInput
): Promise<MeasurementActionResult> {
  const parsed = measurementSetInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid measurement data",
    };
  }

  const nonEmptyValues = parsed.data.values.filter((v) => v.values.length > 0);
  if (nonEmptyValues.length === 0) {
    return { ok: false, error: "Enter at least one measurement value." };
  }

  const supabase = await createClient();
  const { error: setError } = await supabase
    .from("measurement_sets")
    .update({
      garment_type: parsed.data.garmentType,
      unit: parsed.data.unit,
      measured_on: parsed.data.measuredOn,
      notes: parsed.data.notes || null,
    })
    .eq("id", setId);

  if (setError) {
    return {
      ok: false,
      error: setError.message ?? "Could not update measurement set.",
    };
  }

  await supabase.from("measurement_values").delete().eq("set_id", setId);

  const valueRows = nonEmptyValues.map((item) => ({
    set_id: setId,
    field_key: item.fieldKey,
    values: item.values,
  }));

  const { error: valuesError } = await supabase
    .from("measurement_values")
    .insert(valueRows);

  if (valuesError) {
    return {
      ok: false,
      error: valuesError.message ?? "Could not save measurement values.",
    };
  }

  revalidatePath(`/customers/${parsed.data.customerId}`);
  return { ok: true, id: setId };
}

export async function deleteMeasurementSet(
  setId: string,
  customerId: string
): Promise<MeasurementActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("measurement_sets")
    .delete()
    .eq("id", setId);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath(`/customers/${customerId}`);
  return { ok: true };
}

export async function addCustomFieldDef(
  garmentType: string,
  label: string,
  hint?: string
): Promise<MeasurementActionResult> {
  const parsed = createCustomFieldSchema.safeParse({
    garmentType,
    label,
    hint: hint?.trim() || undefined,
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid field name",
    };
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("measurement_field_defs")
    .select("sort_order")
    .eq("garment_type", parsed.data.garmentType)
    .order("sort_order", { ascending: false })
    .limit(1);

  const nextOrder =
    existing && existing.length > 0 ? Number(existing[0].sort_order) + 1 : 1;

  const slug = parsed.data.label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 24);
  const key = `custom_${slug || "field"}_${Date.now().toString(36).slice(-4)}`;

  const { data, error } = await supabase
    .from("measurement_field_defs")
    .insert({
      garment_type: parsed.data.garmentType,
      key,
      label: parsed.data.label,
      hint: parsed.data.hint ?? null,
      sort_order: nextOrder,
      is_custom: true,
      is_active: true,
    })
    .select(
      "id, garment_type, key, label, hint, sort_order, is_custom, is_active"
    )
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: error?.message ?? "Could not add custom field.",
    };
  }

  revalidatePath("/more/measurements");
  revalidatePath("/more/settings");
  revalidatePath("/customers");
  return {
    ok: true,
    id: data.id as string,
    field: data as MeasurementFieldDef,
  };
}

export async function renameFieldDef(
  id: string,
  label: string
): Promise<MeasurementActionResult> {
  const parsed = renameFieldSchema.safeParse({ id, label });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid field name",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("measurement_field_defs")
    .update({ label: parsed.data.label })
    .eq("id", parsed.data.id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/more/measurements");
  revalidatePath("/customers");
  return { ok: true, id: parsed.data.id };
}

export async function toggleFieldDefActive(
  id: string,
  isActive: boolean
): Promise<MeasurementActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("measurement_field_defs")
    .update({ is_active: isActive })
    .eq("id", id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/more/measurements");
  revalidatePath("/customers");
  return { ok: true, id };
}

export async function moveFieldDef(
  garmentType: string,
  id: string,
  direction: "up" | "down"
): Promise<MeasurementActionResult> {
  const supabase = await createClient();
  const { data: fields, error } = await supabase
    .from("measurement_field_defs")
    .select("id, sort_order")
    .eq("garment_type", garmentType)
    .order("sort_order", { ascending: true });

  if (error || !fields) {
    return { ok: false, error: "Could not load fields." };
  }

  const idx = fields.findIndex((f) => f.id === id);
  if (idx === -1) return { ok: false, error: "Field not found." };

  const targetIdx = direction === "up" ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= fields.length) {
    return { ok: true };
  }

  const reordered = [...fields];
  const [moved] = reordered.splice(idx, 1);
  reordered.splice(targetIdx, 0, moved);

  await Promise.all(
    reordered.map((item, index) =>
      supabase
        .from("measurement_field_defs")
        .update({ sort_order: index + 1 })
        .eq("id", item.id)
    )
  );

  revalidatePath("/more/measurements");
  revalidatePath("/more/settings");
  revalidatePath("/customers");
  return { ok: true };
}

export async function reorderFieldDefs(
  garmentType: string,
  orderedIds: string[]
): Promise<MeasurementActionResult> {
  const supabase = await createClient();
  await Promise.all(
    orderedIds.map((id, index) =>
      supabase
        .from("measurement_field_defs")
        .update({ sort_order: index + 1 })
        .eq("id", id)
        .eq("garment_type", garmentType)
    )
  );

  revalidatePath("/more/measurements");
  revalidatePath("/more/settings");
  revalidatePath("/customers");
  return { ok: true };
}

