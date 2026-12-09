"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_BALANCE_TEMPLATE,
  DEFAULT_READY_TEMPLATE,
  DEFAULT_REMINDER_TEMPLATE,
} from "@/features/messaging/templates";
import {
  boutiqueSettingsSchema,
  type BoutiqueSettingsInput,
} from "@/features/settings/schemas";
import type { BoutiqueSettings, FestivalDate } from "@/features/settings/types";

export async function getBoutiqueSettings(): Promise<BoutiqueSettings> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("settings")
    .select(
      "boutique_name, logo_url, upi_id, phone, address, receipt_footer, starting_order_no, max_orders_per_day, festival_dates, msg_ready_template, msg_balance_template, msg_reminder_template"
    )
    .eq("id", 1)
    .maybeSingle();

  const rawFestivals = Array.isArray(data?.festival_dates)
    ? (data.festival_dates as FestivalDate[])
    : [];

  return {
    boutique_name: data?.boutique_name ?? "StitchBook",
    logo_url: data?.logo_url ?? null,
    upi_id: data?.upi_id ?? null,
    phone: data?.phone ?? null,
    address: data?.address ?? null,
    receipt_footer: data?.receipt_footer ?? null,
    starting_order_no: Number(data?.starting_order_no ?? 1001),
    max_orders_per_day: Number(data?.max_orders_per_day ?? 5),
    festival_dates: rawFestivals.sort((a, b) => a.date.localeCompare(b.date)),
    msg_ready_template: data?.msg_ready_template ?? DEFAULT_READY_TEMPLATE,
    msg_balance_template:
      data?.msg_balance_template ?? DEFAULT_BALANCE_TEMPLATE,
    msg_reminder_template:
      data?.msg_reminder_template ?? DEFAULT_REMINDER_TEMPLATE,
  };
}

export async function updateBoutiqueSettings(
  values: BoutiqueSettingsInput
): Promise<{ ok: boolean; error?: string }> {
  const parsed = boutiqueSettingsSchema.safeParse(values);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid settings",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("settings")
    .upsert(
      {
        id: 1,
        boutique_name: parsed.data.boutiqueName,
        upi_id: parsed.data.upiId || null,
        phone: parsed.data.phone || null,
        address: parsed.data.address || null,
        receipt_footer: parsed.data.receiptFooter || null,
        starting_order_no: parsed.data.startingOrderNo,
        max_orders_per_day: parsed.data.maxOrdersPerDay,
        festival_dates: parsed.data.festivalDates,
        msg_ready_template: parsed.data.msgReadyTemplate,
        msg_balance_template: parsed.data.msgBalanceTemplate,
        msg_reminder_template: parsed.data.msgReminderTemplate,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/more/settings");
  revalidatePath("/more");
  revalidatePath("/orders");
  revalidatePath("/calendar");
  return { ok: true };
}

export async function uploadBoutiqueLogo(
  formData: FormData
): Promise<{ ok: boolean; url?: string; error?: string }> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Choose an image file to upload." };
  }

  if (file.size > 2 * 1024 * 1024) {
    return { ok: false, error: "Logo must be smaller than 2 MB." };
  }

  const allowedTypes = ["image/png", "image/jpeg", "image/webp"];
  if (!allowedTypes.includes(file.type)) {
    return { ok: false, error: "Upload a PNG, JPG, or WebP image." };
  }

  const ext =
    file.type === "image/png"
      ? "png"
      : file.type === "image/webp"
        ? "webp"
        : "jpg";
  const path = `logo-${Date.now()}.${ext}`;

  const supabase = await createClient();
  const { error: uploadError } = await supabase.storage
    .from("boutique-assets")
    .upload(path, file, { upsert: true, contentType: file.type });

  if (uploadError) {
    return { ok: false, error: uploadError.message };
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from("boutique-assets").getPublicUrl(path);

  const { error: dbError } = await supabase
    .from("settings")
    .upsert(
      { id: 1, logo_url: publicUrl, updated_at: new Date().toISOString() },
      { onConflict: "id" }
    );

  if (dbError) {
    return { ok: false, error: dbError.message };
  }

  revalidatePath("/more/settings");
  revalidatePath("/orders");
  return { ok: true, url: publicUrl };
}
