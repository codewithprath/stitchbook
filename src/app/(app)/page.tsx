import { Suspense } from "react";
import { connection } from "next/server";
import { getDashboardData } from "@/features/dashboard/actions";
import { DashboardClient } from "@/features/dashboard/components/dashboard-client";

async function DashboardLoader() {
  await connection();
  const data = await getDashboardData();
  return <DashboardClient data={data} />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-40 animate-pulse rounded bg-stone-200" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="h-24 animate-pulse rounded-xl bg-stone-200" />
            <div className="h-24 animate-pulse rounded-xl bg-stone-200" />
            <div className="h-24 animate-pulse rounded-xl bg-stone-200" />
          </div>
        </div>
      }
    >
      <DashboardLoader />
    </Suspense>
  );
}
