import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getCustomerDetail } from "@/features/customers/actions";
import { MeasurementFormClient } from "@/features/measurements/components/measurement-form-client";

async function NewMeasurementLoader({
  customerId,
  editSetId,
}: {
  customerId: string;
  editSetId?: string;
}) {
  await connection();
  const detail = await getCustomerDetail(customerId);
  if (!detail) {
    notFound();
  }

  const editingSet = editSetId
    ? detail.measurementSets.find((s) => s.id === editSetId)
    : undefined;

  return (
    <MeasurementFormClient
      customerId={detail.customer.id}
      customerName={detail.customer.name}
      garmentTypes={detail.garmentTypes}
      fieldDefs={detail.fieldDefs}
      existingSets={detail.measurementSets}
      editingSet={editingSet}
    />
  );
}

export default async function NewMeasurementPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string }>;
}) {
  const { id } = await params;
  const { edit } = await searchParams;

  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-48 animate-pulse rounded bg-muted" />
          <div className="h-64 w-full animate-pulse rounded-[24px] bg-muted" />
        </div>
      }
    >
      <NewMeasurementLoader customerId={id} editSetId={edit} />
    </Suspense>
  );
}
