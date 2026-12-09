import { Suspense } from "react";
import { connection } from "next/server";
import { getExistingCustomerPhones } from "@/features/customers/actions";
import { CustomerImportClient } from "@/features/customers/components/customer-import-client";

async function CustomerImportLoader() {
  await connection();
  const existingPhones = await getExistingCustomerPhones();
  return <CustomerImportClient existingPhones={existingPhones} />;
}

export default function CustomerImportPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-48 animate-pulse rounded bg-stone-200" />
          <div className="h-40 w-full animate-pulse rounded-xl bg-stone-200" />
        </div>
      }
    >
      <CustomerImportLoader />
    </Suspense>
  );
}

