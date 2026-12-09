"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { GalleryPhotoItem } from "@/features/designs/types";

const savePhotoSchema = z.object({
  orderItemId: z.string().uuid(),
  orderId: z.string().uuid(),
  url: z.string().url(),
  storagePath: z.string().min(1),
  label: z.enum([
    "fabric_swatch",
    "reference_design",
    "finished_piece",
    "sketch",
  ]),
});

export async function saveOrderItemPhoto(input: {
  orderItemId: string;
  orderId: string;
  url: string;
  storagePath: string;
  label: "fabric_swatch" | "reference_design" | "finished_piece" | "sketch";
}): Promise<{ ok: boolean; id?: string; error?: string }> {
  const parsed = savePhotoSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid photo details",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("order_item_photos")
    .insert({
      order_item_id: parsed.data.orderItemId,
      url: parsed.data.url,
      storage_path: parsed.data.storagePath,
      label: parsed.data.label,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Could not save photo." };
  }

  revalidatePath(`/orders/${parsed.data.orderId}`);
  revalidatePath("/gallery");
  return { ok: true, id: data.id as string };
}

export async function deleteOrderItemPhoto(input: {
  photoId: string;
  storagePath: string;
  orderId: string;
}): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();

  const { error: dbError } = await supabase
    .from("order_item_photos")
    .delete()
    .eq("id", input.photoId);

  if (dbError) {
    return { ok: false, error: dbError.message };
  }

  await supabase.storage.from("order-photos").remove([input.storagePath]);

  revalidatePath(`/orders/${input.orderId}`);
  revalidatePath("/gallery");
  return { ok: true };
}

export async function listGalleryPhotos(): Promise<GalleryPhotoItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("order_item_photos")
    .select(
      "id, url, created_at, order_items(id, garment_type, description, order_id, orders(id, order_no, customers(name)))"
    )
    .eq("label", "finished_piece")
    .order("created_at", { ascending: false });

  if (error || !data) {
    return [];
  }

  const items: GalleryPhotoItem[] = [];
  for (const row of data) {
    const oiRaw = row.order_items as
      | {
          garment_type: string;
          description: string | null;
          order_id: string;
          orders:
            | {
                id: string;
                order_no: number;
                customers: { name?: string } | { name?: string }[] | null;
              }
            | Array<{
                id: string;
                order_no: number;
                customers: { name?: string } | { name?: string }[] | null;
              }>
            | null;
        }
      | Array<{
          garment_type: string;
          description: string | null;
          order_id: string;
          orders:
            | {
                id: string;
                order_no: number;
                customers: { name?: string } | { name?: string }[] | null;
              }
            | Array<{
                id: string;
                order_no: number;
                customers: { name?: string } | { name?: string }[] | null;
              }>
            | null;
        }>
      | null;

    const oi = Array.isArray(oiRaw) ? oiRaw[0] : oiRaw;
    if (!oi) continue;

    const ordRaw = oi.orders;
    const ord = Array.isArray(ordRaw) ? ordRaw[0] : ordRaw;
    if (!ord) continue;

    const custRaw = ord.customers;
    const cust = Array.isArray(custRaw) ? custRaw[0] : custRaw;

    items.push({
      id: row.id as string,
      url: row.url as string,
      created_at: row.created_at as string,
      garment_type: oi.garment_type,
      description: oi.description,
      order_id: ord.id,
      order_no: ord.order_no,
      customer_name: cust?.name ?? "Unknown",
    });
  }

  return items;
}

