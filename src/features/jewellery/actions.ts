"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getTodayIST } from "@/features/calendar/utils";
import {
  jewelleryItemSchema,
  jewelleryPurchaseSchema,
  jewellerySaleSchema,
  type JewelleryItemInput,
  type JewelleryPurchaseInput,
  type JewellerySaleInput,
} from "@/features/jewellery/schemas";
import type {
  JewelleryCategoryRow,
  JewelleryItemRow,
  JewelleryPageData,
  JewelleryPurchaseRow,
  JewellerySaleRow,
} from "@/features/jewellery/types";
import {
  computeJewelleryProfit,
  fromPaise,
  toPaise,
} from "@/features/jewellery/utils";

function revalidateJewelleryPaths() {
  revalidatePath("/jewellery");
  revalidatePath("/reports");
  revalidatePath("/");
}

async function attachSignedUrls(
  supabase: Awaited<ReturnType<typeof createClient>>,
  items: Array<Omit<JewelleryItemRow, "photo_url">>
): Promise<JewelleryItemRow[]> {
  const paths = items
    .map((i) => i.photo_path)
    .filter((p): p is string => Boolean(p));

  const signedMap = new Map<string, string>();
  if (paths.length > 0) {
    const { data } = await supabase.storage
      .from("jewellery-photos")
      .createSignedUrls(paths, 3600);
    for (const entry of data ?? []) {
      if (entry.path && entry.signedUrl) {
        signedMap.set(entry.path, entry.signedUrl);
      }
    }
  }

  return items.map((item) => ({
    ...item,
    photo_url: item.photo_path ? signedMap.get(item.photo_path) ?? null : null,
  }));
}

export async function getJewelleryPageData(
  monthParam?: string
): Promise<JewelleryPageData> {
  const currentMonth = getTodayIST().slice(0, 7);
  const month =
    monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : currentMonth;

  const supabase = await createClient();

  const [
    { data: rawItems },
    { data: rawCategories },
    { data: rawPurchases },
    { data: rawSales },
    { data: rawCustomers },
  ] = await Promise.all([
    supabase
      .from("jewellery_items")
      .select(
        "id, name, category, item_code, photo_path, purchase_price, selling_price, quantity_in_stock, low_stock_level, notes, is_active, created_at"
      )
      .order("name", { ascending: true }),
    supabase
      .from("jewellery_categories")
      .select("id, key, label, sort_order, is_custom")
      .order("sort_order", { ascending: true })
      .order("label", { ascending: true }),
    supabase
      .from("jewellery_purchases")
      .select(
        "id, item_id, supplier_name, purchase_date, quantity, unit_cost, total_cost, note, created_at, jewellery_items(name)"
      )
      .order("purchase_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("jewellery_sales")
      .select(
        "id, item_id, sale_date, quantity, selling_price, cost_price, channel, customer_id, mode, payment_status, amount_received, note, created_at, jewellery_items(name), customers(name)"
      )
      .order("sale_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("customers")
      .select("id, name")
      .order("name", { ascending: true }),
  ]);

  const baseItems = (rawItems ?? []).map((row) => ({
    id: row.id as string,
    name: row.name as string,
    category: row.category as string,
    item_code: (row.item_code as string | null) ?? null,
    photo_path: (row.photo_path as string | null) ?? null,
    purchase_price: Number(row.purchase_price || 0),
    selling_price: Number(row.selling_price || 0),
    quantity_in_stock: Number(row.quantity_in_stock || 0),
    low_stock_level: Number(row.low_stock_level || 0),
    notes: (row.notes as string | null) ?? null,
    is_active: Boolean(row.is_active),
    created_at: row.created_at as string,
  }));

  const items = await attachSignedUrls(supabase, baseItems);

  const purchases: JewelleryPurchaseRow[] = (rawPurchases ?? [])
    .filter((p) => (p.purchase_date as string).startsWith(month))
    .map((p) => {
      const itemRaw = p.jewellery_items as
        | { name?: string }
        | Array<{ name?: string }>
        | null;
      const item = Array.isArray(itemRaw) ? itemRaw[0] : itemRaw;
      return {
        id: p.id as string,
        item_id: p.item_id as string,
        item_name: item?.name ?? "Item",
        supplier_name: p.supplier_name as string,
        purchase_date: p.purchase_date as string,
        quantity: Number(p.quantity || 0),
        unit_cost: Number(p.unit_cost || 0),
        total_cost: Number(p.total_cost || 0),
        note: (p.note as string | null) ?? null,
        created_at: p.created_at as string,
      };
    });

  const allSales: JewellerySaleRow[] = (rawSales ?? []).map((s) => {
    const itemRaw = s.jewellery_items as
      | { name?: string }
      | Array<{ name?: string }>
      | null;
    const item = Array.isArray(itemRaw) ? itemRaw[0] : itemRaw;
    const custRaw = s.customers as
      | { name?: string }
      | Array<{ name?: string }>
      | null;
    const cust = Array.isArray(custRaw) ? custRaw[0] : custRaw;

    const quantity = Number(s.quantity || 0);
    const sellingPrice = Number(s.selling_price || 0);
    const costPrice = Number(s.cost_price || 0);

    return {
      id: s.id as string,
      item_id: s.item_id as string,
      item_name: item?.name ?? "Item",
      sale_date: s.sale_date as string,
      quantity,
      selling_price: sellingPrice,
      cost_price: costPrice,
      profit: computeJewelleryProfit(sellingPrice, costPrice, quantity),
      channel: s.channel as string,
      customer_id: (s.customer_id as string | null) ?? null,
      customer_name: cust?.name ?? null,
      mode: s.mode as "cash" | "upi" | "bank",
      payment_status: s.payment_status as "paid" | "pending",
      amount_received: Number(s.amount_received || 0),
      note: (s.note as string | null) ?? null,
      created_at: s.created_at as string,
    };
  });

  const sales = allSales.filter((s) => s.sale_date.startsWith(month));

  let stockValuePaise = 0;
  for (const item of items) {
    if (!item.is_active) continue;
    stockValuePaise += toPaise(item.purchase_price) * item.quantity_in_stock;
  }

  let salesThisMonthPaise = 0;
  let profitThisMonthPaise = 0;
  for (const s of sales) {
    salesThisMonthPaise += toPaise(s.selling_price) * s.quantity;
    profitThisMonthPaise += toPaise(s.profit);
  }

  let pendingPaise = 0;
  for (const s of allSales) {
    if (s.payment_status === "pending") {
      const totalSalePaise = toPaise(s.selling_price) * s.quantity;
      const receivedPaise = toPaise(s.amount_received);
      pendingPaise += Math.max(0, totalSalePaise - receivedPaise);
    }
  }

  return {
    month,
    items,
    categories: (rawCategories ?? []) as JewelleryCategoryRow[],
    purchases,
    sales,
    customers: (rawCustomers ?? []) as Array<{ id: string; name: string }>,
    summary: {
      stockValueAtCost: fromPaise(stockValuePaise),
      salesThisMonth: fromPaise(salesThisMonthPaise),
      profitThisMonth: fromPaise(profitThisMonthPaise),
      pendingPaymentsFromBuyers: fromPaise(pendingPaise),
    },
  };
}

export async function listLowStockJewellery(): Promise<JewelleryItemRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jewellery_items")
    .select(
      "id, name, category, item_code, photo_path, purchase_price, selling_price, quantity_in_stock, low_stock_level, notes, is_active, created_at"
    )
    .eq("is_active", true)
    .order("quantity_in_stock", { ascending: true });

  if (error || !data) return [];

  const filtered = data
    .map((row) => ({
      id: row.id as string,
      name: row.name as string,
      category: row.category as string,
      item_code: (row.item_code as string | null) ?? null,
      photo_path: (row.photo_path as string | null) ?? null,
      purchase_price: Number(row.purchase_price || 0),
      selling_price: Number(row.selling_price || 0),
      quantity_in_stock: Number(row.quantity_in_stock || 0),
      low_stock_level: Number(row.low_stock_level || 0),
      notes: (row.notes as string | null) ?? null,
      is_active: Boolean(row.is_active),
      created_at: row.created_at as string,
    }))
    .filter((i) => i.quantity_in_stock <= i.low_stock_level);

  return attachSignedUrls(supabase, filtered);
}

export async function createJewelleryCategory(
  label: string
): Promise<{ ok: boolean; category?: JewelleryCategoryRow; error?: string }> {
  const trimmed = label.trim();
  if (trimmed.length < 2 || trimmed.length > 30) {
    return { ok: false, error: "Category name must be 2 to 30 characters." };
  }

  const key = trimmed
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (!key) {
    return { ok: false, error: "Enter a valid category name." };
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("jewellery_categories")
    .select("id, label, sort_order");

  const dup = (existing ?? []).find(
    (c) => (c.label as string).trim().toLowerCase() === trimmed.toLowerCase()
  );
  if (dup) {
    return { ok: false, error: `"${dup.label}" already exists.` };
  }

  const maxSort = (existing ?? []).reduce(
    (max, c) => Math.max(max, Number(c.sort_order ?? 0)),
    0
  );

  const { data, error } = await supabase
    .from("jewellery_categories")
    .insert({
      key,
      label: trimmed,
      sort_order: maxSort + 1,
      is_custom: true,
    })
    .select("id, key, label, sort_order, is_custom")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Could not add category." };
  }

  revalidateJewelleryPaths();
  return { ok: true, category: data as JewelleryCategoryRow };
}

export async function upsertJewelleryItem(
  input: JewelleryItemInput,
  id?: string
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const parsed = jewelleryItemSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid jewellery item",
    };
  }

  const supabase = await createClient();
  const payload = {
    name: parsed.data.name,
    category: parsed.data.category,
    item_code: parsed.data.itemCode || null,
    photo_path: parsed.data.photoPath ?? null,
    purchase_price: parsed.data.purchasePrice,
    selling_price: parsed.data.sellingPrice,
    quantity_in_stock: parsed.data.quantityInStock,
    low_stock_level: parsed.data.lowStockLevel,
    notes: parsed.data.notes || null,
    is_active: parsed.data.isActive,
  };

  if (id) {
    const { error } = await supabase
      .from("jewellery_items")
      .update(payload)
      .eq("id", id);
    if (error) return { ok: false, error: error.message };
    revalidateJewelleryPaths();
    return { ok: true, id };
  }

  const { data, error } = await supabase
    .from("jewellery_items")
    .insert(payload)
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Could not save item." };
  }

  revalidateJewelleryPaths();
  return { ok: true, id: data.id as string };
}

export async function recordJewelleryPurchase(
  input: JewelleryPurchaseInput
): Promise<{ ok: boolean; error?: string }> {
  const parsed = jewelleryPurchaseSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid purchase details",
    };
  }

  const supabase = await createClient();
  const { data: item, error: fetchErr } = await supabase
    .from("jewellery_items")
    .select("quantity_in_stock")
    .eq("id", parsed.data.itemId)
    .single();

  if (fetchErr || !item) {
    return { ok: false, error: "Jewellery item not found." };
  }

  const totalCost = fromPaise(
    toPaise(parsed.data.unitCost) * parsed.data.quantity
  );

  const { error: insertErr } = await supabase
    .from("jewellery_purchases")
    .insert({
      item_id: parsed.data.itemId,
      supplier_name: parsed.data.supplierName,
      purchase_date: parsed.data.purchaseDate,
      quantity: parsed.data.quantity,
      unit_cost: parsed.data.unitCost,
      total_cost: totalCost,
      note: parsed.data.note || null,
    });

  if (insertErr) {
    return { ok: false, error: insertErr.message };
  }

  const newQty = Number(item.quantity_in_stock || 0) + parsed.data.quantity;
  const { error: updateErr } = await supabase
    .from("jewellery_items")
    .update({
      quantity_in_stock: newQty,
      ...(parsed.data.updatePurchasePrice
        ? { purchase_price: parsed.data.unitCost }
        : {}),
    })
    .eq("id", parsed.data.itemId);

  if (updateErr) {
    return { ok: false, error: updateErr.message };
  }

  revalidateJewelleryPaths();
  return { ok: true };
}

export async function recordJewellerySale(
  input: JewellerySaleInput
): Promise<{ ok: boolean; error?: string }> {
  const parsed = jewellerySaleSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid sale details",
    };
  }

  const supabase = await createClient();
  const { data: item, error: fetchErr } = await supabase
    .from("jewellery_items")
    .select("quantity_in_stock, purchase_price")
    .eq("id", parsed.data.itemId)
    .single();

  if (fetchErr || !item) {
    return { ok: false, error: "Jewellery item not found." };
  }

  const currentQty = Number(item.quantity_in_stock || 0);
  if (parsed.data.quantity > currentQty) {
    return {
      ok: false,
      error: `Only ${currentQty} left in stock. Cannot sell ${parsed.data.quantity}.`,
    };
  }

  const costPrice = Number(item.purchase_price || 0);
  const totalSale = fromPaise(
    toPaise(parsed.data.sellingPrice) * parsed.data.quantity
  );
  const amountReceived =
    parsed.data.paymentStatus === "paid"
      ? totalSale
      : Math.min(totalSale, parsed.data.amountReceived);

  const { error: insertErr } = await supabase.from("jewellery_sales").insert({
    item_id: parsed.data.itemId,
    sale_date: parsed.data.saleDate,
    quantity: parsed.data.quantity,
    selling_price: parsed.data.sellingPrice,
    cost_price: costPrice,
    channel: parsed.data.channel,
    customer_id: parsed.data.customerId || null,
    mode: parsed.data.mode,
    payment_status: parsed.data.paymentStatus,
    amount_received: amountReceived,
    note: parsed.data.note || null,
  });

  if (insertErr) {
    return { ok: false, error: insertErr.message };
  }

  const { error: updateErr } = await supabase
    .from("jewellery_items")
    .update({ quantity_in_stock: currentQty - parsed.data.quantity })
    .eq("id", parsed.data.itemId);

  if (updateErr) {
    return { ok: false, error: updateErr.message };
  }

  revalidateJewelleryPaths();
  return { ok: true };
}
