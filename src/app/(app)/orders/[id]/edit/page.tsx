import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { listCustomers } from "@/features/customers/actions";
import { listGarmentTypes } from "@/features/measurements/actions";
import { getDeliveryLoadMap, getOrderDetail } from "@/features/orders/actions";
import { getBoutiqueSettings } from "@/features/settings/actions";
import { OrderFormClient } from "@/features/orders/components/order-form-client";

async function EditOrderLoader({ id }: { id: string }) {
  await connection();
  const [order, customers, deliveryLoadMap, settings, garmentTypes] =
    await Promise.all([
      getOrderDetail(id),
      listCustomers(),
      getDeliveryLoadMap(),
      getBoutiqueSettings(),
      listGarmentTypes({ includeInactive: true }),
    ]);

  if (!order) {
    notFound();
  }

  return (
    <OrderFormClient
      customers={customers}
      garmentTypes={garmentTypes}
      existingOrder={order}
      deliveryLoadMap={deliveryLoadMap}
      maxOrdersPerDay={settings.max_orders_per_day}
      festivalDates={settings.festival_dates}
    />
  );
}

export default async function EditOrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-40 animate-pulse rounded bg-stone-200" />
          <div className="h-48 w-full animate-pulse rounded bg-stone-200" />
        </div>
      }
    >
      <EditOrderLoader id={id} />
    </Suspense>
  );
}
