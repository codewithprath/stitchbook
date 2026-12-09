import { Suspense } from "react";
import { connection } from "next/server";
import { listStockData } from "@/features/stock/actions";
import { StockClient } from "@/features/stock/components/stock-client";

async function StockLoader() {
  await connection();
  const data = await listStockData();
  return (
    <StockClient
      products={data.products}
      transactions={data.transactions}
      customers={data.customers}
    />
  );
}

export default function StockPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-40 animate-pulse rounded bg-stone-200" />
          <div className="h-40 w-full animate-pulse rounded-xl bg-stone-200" />
        </div>
      }
    >
      <StockLoader />
    </Suspense>
  );
}

