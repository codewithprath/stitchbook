import { Suspense } from "react";
import { connection } from "next/server";
import { listExpenses } from "@/features/expenses/actions";
import { ExpensesClient } from "@/features/expenses/components/expenses-client";

async function InvestmentsLoader({ month }: { month?: string }) {
  await connection();
  const data = await listExpenses(month);
  return <ExpensesClient data={data} />;
}

export default async function InvestmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const { month } = await searchParams;

  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-40 animate-pulse rounded-full bg-muted" />
          <div className="h-32 w-full animate-pulse rounded-[24px] bg-muted" />
        </div>
      }
    >
      <InvestmentsLoader month={month} />
    </Suspense>
  );
}
