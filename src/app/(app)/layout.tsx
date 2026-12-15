import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { PinLockGate } from "@/features/auth/components/pin-lock-gate";
import { AppShell } from "@/components/app-shell";

async function AuthGate({ children }: { children: React.ReactNode }) {
  await connection();
  const supabase = await createClient();

  // Run auth check and PIN status lookup in parallel (avoids duplicate getUser() call)
  const [userResult, pinResult] = await Promise.all([
    supabase.auth.getUser().catch(() => ({ data: { user: null } })),
    supabase
      .from("settings")
      .select("pin_hash")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  const user = userResult.data.user;
  if (!user) {
    redirect("/login");
  }

  const hasPin = Boolean(pinResult.data?.pin_hash);

  return (
    <PinLockGate initialHasPin={hasPin}>
      <AppShell>{children}</AppShell>
    </PinLockGate>
  );
}

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <AuthGate>{children}</AuthGate>
    </Suspense>
  );
}
