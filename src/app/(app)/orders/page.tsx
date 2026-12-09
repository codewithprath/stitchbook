import { Suspense } from "react";
import { connection } from "next/server";
import { listOrders } from "@/features/orders/actions";
import { getBoutiqueSettings } from "@/features/settings/actions";
import { OrdersListClient } from "@/features/orders/components/orders-list-client";

async function OrdersLoader() {
  await connection();
  const [orders, settings] = await Promise.all([
    listOrders(),
    getBoutiqueSettings(),
  ]);
  return <OrdersListClient initialOrders={orders} settings={settings} />;
}

export default function OrdersPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-40 animate-pulse rounded bg-stone-200" />
          <div className="h-32 w-full animate-pulse rounded bg-stone-200" />
        </div>
      }
    >
      <OrdersLoader />
    </Suspense>
  );
}
