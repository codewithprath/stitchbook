import { Suspense } from "react";
import { connection } from "next/server";
import { getJewelleryPageData } from "@/features/jewellery/actions";
import { JewelleryClient } from "@/features/jewellery/components/jewellery-client";

async function JewelleryLoader({ month }: { month?: string }) {
  await connection();
  const data = await getJewelleryPageData(month);
  return <JewelleryClient data={data} />;
}

export default async function JewelleryPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const { month } = await searchParams;

  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-48 animate-pulse rounded-full bg-muted" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="h-24 animate-pulse rounded-[24px] bg-muted" />
            <div className="h-24 animate-pulse rounded-[24px] bg-muted" />
            <div className="h-24 animate-pulse rounded-[24px] bg-muted" />
            <div className="h-24 animate-pulse rounded-[24px] bg-muted" />
          </div>
          <div className="h-48 w-full animate-pulse rounded-[24px] bg-muted" />
        </div>
      }
    >
      <JewelleryLoader month={month} />
    </Suspense>
  );
}
