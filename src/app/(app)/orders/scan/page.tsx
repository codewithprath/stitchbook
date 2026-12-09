import { Suspense } from "react";
import { connection } from "next/server";
import { listGarmentTypes } from "@/features/measurements/actions";
import { ScanSlipClient } from "@/features/scan-slip/components/scan-slip-client";

async function ScanSlipLoader() {
  await connection();
  const garmentTypes = await listGarmentTypes({ includeInactive: false });
  return <ScanSlipClient garmentTypes={garmentTypes} />;
}

export default function ScanSlipPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-40 animate-pulse rounded-full bg-muted" />
          <div className="h-64 w-full animate-pulse rounded-[24px] bg-muted" />
        </div>
      }
    >
      <ScanSlipLoader />
    </Suspense>
  );
}
