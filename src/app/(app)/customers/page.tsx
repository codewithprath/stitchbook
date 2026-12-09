import { Suspense } from "react";
import { connection } from "next/server";
import { listCustomers } from "@/features/customers/actions";
import { CustomersListClient } from "@/features/customers/components/customers-list-client";

async function CustomersLoader() {
  await connection();
  const customers = await listCustomers();
  return <CustomersListClient initialCustomers={customers} />;
}

export default function CustomersPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-40 animate-pulse rounded bg-stone-200" />
          <div className="h-11 w-full animate-pulse rounded bg-stone-200" />
        </div>
      }
    >
      <CustomersLoader />
    </Suspense>
  );
}
