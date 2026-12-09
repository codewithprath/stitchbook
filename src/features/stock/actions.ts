"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type {
  ProductCategory,
  ProductRow,
  StockTransactionRow,
} from "@/features/stock/types";

const createProductSchema = z.object({
  name: z.string().trim().min(1, "Product name is required").max(120),
  category: z.enum(["fabric", "top", "kurti", "accessory"]),
  unit: z.string().trim().min(1, "Unit is required").max(20),
  costPrice: z.number().min(0, "Cost price cannot be negative"),
  sellingPrice: z.number().min(0, "Selling price cannot be negative"),
  quantityInStock: z.number().min(0, "Quantity cannot be negative"),
  lowStockLevel: z.number().min(0, "Low-stock level cannot be negative"),
});

const stockTxSchema = z.object({
  productId: z.string().uuid(),
  type: z.enum(["sale", "restock"]),
  quantity: z.number().positive("Quantity must be greater than 0"),
  unitPrice: z.number().min(0, "Price cannot be negative"),
  mode: z.enum(["cash", "upi", "bank"]),
  customerId: z.string().uuid().nullable().optional(),
  txDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  note: z.string().trim().max(300).optional(),
});

export async function listStockData(): Promise<{
  products: ProductRow[];
  transactions: StockTransactionRow[];
  customers: Array<{ id: string; name: string }>;
}> {
  const supabase = await createClient();

  const [{ data: rawProducts }, { data: rawTx }, { data: rawCustomers }] =
    await Promise.all([
      supabase
        .from("products")
        .select(
          "id, name, category, unit, cost_price, selling_price, quantity_in_stock, low_stock_level"
        )
        .order("name", { ascending: true }),
      supabase
        .from("stock_transactions")
        .select(
          "id, product_id, type, quantity, unit_price, total_amount, mode, tx_date, note, products(name, unit), customers(name)"
        )
        .order("tx_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(40),
      supabase
        .from("customers")
        .select("id, name")
        .order("name", { ascending: true }),
    ]);

  const products: ProductRow[] = (rawProducts ?? []).map((p) => ({
    id: p.id as string,
    name: p.name as string,
    category: p.category as ProductCategory,
    unit: p.unit as string,
    cost_price: Number(p.cost_price || 0),
    selling_price: Number(p.selling_price || 0),
    quantity_in_stock: Number(p.quantity_in_stock || 0),
    low_stock_level: Number(p.low_stock_level || 0),
  }));

  const transactions: StockTransactionRow[] = (rawTx ?? []).map((t) => {
    const prodRaw = t.products as
      | { name?: string; unit?: string }
      | Array<{ name?: string; unit?: string }>
      | null;
    const prod = Array.isArray(prodRaw) ? prodRaw[0] : prodRaw;
    const custRaw = t.customers as
      | { name?: string }
      | Array<{ name?: string }>
      | null;
    const cust = Array.isArray(custRaw) ? custRaw[0] : custRaw;

    return {
      id: t.id as string,
      product_id: t.product_id as string,
      product_name: prod?.name ?? "Product",
      product_unit: prod?.unit ?? "",
      type: t.type as "sale" | "restock",
      quantity: Number(t.quantity || 0),
      unit_price: Number(t.unit_price || 0),
      total_amount: Number(t.total_amount || 0),
      mode: t.mode as "cash" | "upi" | "bank",
      customer_name: cust?.name ?? null,
      tx_date: t.tx_date as string,
      note: (t.note as string | null) ?? null,
    };
  });

  return {
    products,
    transactions,
    customers: (rawCustomers ?? []) as Array<{ id: string; name: string }>,
  };
}

export async function listLowStockProducts(): Promise<ProductRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select(
      "id, name, category, unit, cost_price, selling_price, quantity_in_stock, low_stock_level"
    )
    .order("quantity_in_stock", { ascending: true });

  return (data ?? [])
    .map((p) => ({
      id: p.id as string,
      name: p.name as string,
      category: p.category as ProductCategory,
      unit: p.unit as string,
      cost_price: Number(p.cost_price || 0),
      selling_price: Number(p.selling_price || 0),
      quantity_in_stock: Number(p.quantity_in_stock || 0),
      low_stock_level: Number(p.low_stock_level || 0),
    }))
    .filter((p) => p.quantity_in_stock <= p.low_stock_level);
}

export async function createProduct(input: {
  name: string;
  category: ProductCategory;
  unit: string;
  costPrice: number;
  sellingPrice: number;
  quantityInStock: number;
  lowStockLevel: number;
}): Promise<{ ok: boolean; error?: string }> {
  const parsed = createProductSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid product details",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("products").insert({
    name: parsed.data.name,
    category: parsed.data.category,
    unit: parsed.data.unit,
    cost_price: parsed.data.costPrice,
    selling_price: parsed.data.sellingPrice,
    quantity_in_stock: parsed.data.quantityInStock,
    low_stock_level: parsed.data.lowStockLevel,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/stock");
  revalidatePath("/");
  return { ok: true };
}

export async function recordStockTransaction(input: {
  productId: string;
  type: "sale" | "restock";
  quantity: number;
  unitPrice: number;
  mode: "cash" | "upi" | "bank";
  customerId?: string | null;
  txDate: string;
  note?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const parsed = stockTxSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid transaction",
    };
  }

  const supabase = await createClient();
  const { data: product, error: prodErr } = await supabase
    .from("products")
    .select("quantity_in_stock")
    .eq("id", parsed.data.productId)
    .maybeSingle();

  if (prodErr || !product) {
    return { ok: false, error: "Product not found." };
  }

  const currentQty = Number(product.quantity_in_stock || 0);
  if (parsed.data.type === "sale" && parsed.data.quantity > currentQty) {
    return {
      ok: false,
      error: `Only ${currentQty} in stock. Cannot sell ${parsed.data.quantity}.`,
    };
  }

  const nextQty =
    parsed.data.type === "sale"
      ? Math.max(0, currentQty - parsed.data.quantity)
      : currentQty + parsed.data.quantity;

  const totalAmount =
    Math.round(parsed.data.quantity * parsed.data.unitPrice * 100) / 100;

  const { error: txErr } = await supabase.from("stock_transactions").insert({
    product_id: parsed.data.productId,
    type: parsed.data.type,
    quantity: parsed.data.quantity,
    unit_price: parsed.data.unitPrice,
    total_amount: totalAmount,
    mode: parsed.data.mode,
    customer_id: parsed.data.customerId || null,
    tx_date: parsed.data.txDate,
    note: parsed.data.note || null,
  });

  if (txErr) {
    return { ok: false, error: txErr.message };
  }

  const { error: updErr } = await supabase
    .from("products")
    .update({ quantity_in_stock: nextQty })
    .eq("id", parsed.data.productId);

  if (updErr) {
    return { ok: false, error: updErr.message };
  }

  revalidatePath("/stock");
  revalidatePath("/reports");
  revalidatePath("/");
  return { ok: true };
}

