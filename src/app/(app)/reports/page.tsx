import { Suspense } from "react";
import { connection } from "next/server";
import { getReportsData } from "@/features/reports/actions";
import { ReportsClient } from "@/features/reports/components/reports-client";

async function ReportsLoader({ month }: { month?: string }) {
  await connection();
  const data = await getReportsData(month);
  return <ReportsClient data={data} />;
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const { month } = await searchParams;

  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-40 animate-pulse rounded bg-stone-200" />
          <div className="h-64 w-full animate-pulse rounded-xl bg-stone-200" />
        </div>
      }
    >
      <ReportsLoader month={month} />
    </Suspense>
  );
}

