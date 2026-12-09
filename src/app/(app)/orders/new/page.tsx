import { Suspense } from "react";
import { connection } from "next/server";
import { listCustomers } from "@/features/customers/actions";
import { listGarmentTypes } from "@/features/measurements/actions";
import {
  getDeliveryLoadMap,
  getNextOrderNumber,
} from "@/features/orders/actions";
import { getBoutiqueSettings } from "@/features/settings/actions";
import { OrderFormClient } from "@/features/orders/components/order-form-client";

async function NewOrderLoader({
  customerId,
  deliveryDate,
}: {
  customerId?: string;
  deliveryDate?: string;
}) {
  await connection();
  const [customers, deliveryLoadMap, settings, garmentTypes, nextOrderNo] =
    await Promise.all([
      listCustomers(),
      getDeliveryLoadMap(),
      getBoutiqueSettings(),
      listGarmentTypes({ includeInactive: true }),
      getNextOrderNumber(),
    ]);

  return (
    <OrderFormClient
      customers={customers}
      garmentTypes={garmentTypes}
      nextOrderNo={nextOrderNo}
      initialCustomerId={customerId}
      initialDeliveryDate={deliveryDate}
      deliveryLoadMap={deliveryLoadMap}
      maxOrdersPerDay={settings.max_orders_per_day}
      festivalDates={settings.festival_dates}
    />
  );
}

export default async function NewOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ customerId?: string; deliveryDate?: string }>;
}) {
  const { customerId, deliveryDate } = await searchParams;

  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-40 animate-pulse rounded bg-stone-200" />
          <div className="h-48 w-full animate-pulse rounded bg-stone-200" />
        </div>
      }
    >
      <NewOrderLoader customerId={customerId} deliveryDate={deliveryDate} />
    </Suspense>
  );
}
