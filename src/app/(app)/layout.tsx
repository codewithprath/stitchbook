import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getPinStatus } from "@/features/auth/actions";
import { PinLockGate } from "@/features/auth/components/pin-lock-gate";
import { AppShell } from "@/components/app-shell";

async function AuthGate({ children }: { children: React.ReactNode }) {
  await connection();
  const supabase = await createClient();
  let user = null;
  try {
    const { data } = await supabase.auth.getUser();
    user = data.user;
  } catch {
    user = null;
  }

  if (!user) {
    redirect("/login");
  }

  const { hasPin } = await getPinStatus();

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
