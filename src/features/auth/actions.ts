"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { hashPin, verifyPin } from "@/lib/crypto/pin";
import { loginSchema, pinSchema } from "@/features/auth/schemas";

export type AuthActionResult = {
  ok: boolean;
  error?: string;
};

export async function loginWithPassword(formData: {
  email: string;
  password: string;
}): Promise<AuthActionResult> {
  const parsed = loginSchema.safeParse(formData);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid login details",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  redirect("/");
}

export async function logout(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function getPinStatus(): Promise<{ hasPin: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { hasPin: false };
  }

  const { data } = await supabase
    .from("settings")
    .select("pin_hash")
    .eq("id", 1)
    .maybeSingle();

  return { hasPin: Boolean(data?.pin_hash) };
}

export async function setOwnerPin(pin: string): Promise<AuthActionResult> {
  const parsed = pinSchema.safeParse(pin);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid PIN",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Not signed in" };
  }

  const pinHash = hashPin(parsed.data);
  const { error } = await supabase
    .from("settings")
    .upsert(
      {
        id: 1,
        pin_hash: pinHash,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );

  if (error) {
    console.error("setOwnerPin error:", error);
    return {
      ok: false,
      error: `Could not save PIN: ${error.message}`,
    };
  }

  return { ok: true };
}

export async function verifyOwnerPin(pin: string): Promise<AuthActionResult> {
  const parsed = pinSchema.safeParse(pin);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid PIN",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Session expired. Please sign in again." };
  }

  const { data, error } = await supabase
    .from("settings")
    .select("pin_hash")
    .eq("id", 1)
    .maybeSingle();

  if (error || !data?.pin_hash) {
    return { ok: false, error: "PIN not configured yet." };
  }

  const valid = verifyPin(parsed.data, data.pin_hash);
  if (!valid) {
    return { ok: false, error: "Incorrect PIN. Try again." };
  }

  return { ok: true };
}

