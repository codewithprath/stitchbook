import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getCustomerDetail } from "@/features/customers/actions";
import { CustomerDetailClient } from "@/features/customers/components/customer-detail-client";

async function CustomerDetailLoader({ id }: { id: string }) {
  await connection();
  const data = await getCustomerDetail(id);
  if (!data) {
    notFound();
  }
  return <CustomerDetailClient data={data} />;
}

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-48 animate-pulse rounded bg-stone-200" />
          <div className="h-32 w-full animate-pulse rounded bg-stone-200" />
        </div>
      }
    >
      <CustomerDetailLoader id={id} />
    </Suspense>
  );
}

