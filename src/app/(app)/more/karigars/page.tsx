import { Suspense } from "react";
import { connection } from "next/server";
import { getKarigarsListData } from "@/features/karigars/actions";
import { KarigarsListClient } from "@/features/karigars/components/karigars-list-client";

async function KarigarsLoader() {
  await connection();
  const data = await getKarigarsListData();
  return <KarigarsListClient data={data} />;
}

export default function KarigarsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-40 animate-pulse rounded-full bg-muted" />
          <div className="h-24 w-full animate-pulse rounded-[24px] bg-muted" />
        </div>
      }
    >
      <KarigarsLoader />
    </Suspense>
  );
}
