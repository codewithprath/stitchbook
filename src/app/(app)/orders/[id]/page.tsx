import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getOrderKarigarContext } from "@/features/karigars/actions";
import { getOrderDetail } from "@/features/orders/actions";
import { getBoutiqueSettings } from "@/features/settings/actions";
import { OrderDetailClient } from "@/features/orders/components/order-detail-client";

async function OrderDetailLoader({ id }: { id: string }) {
  await connection();
  const [order, settings, karigarContext] = await Promise.all([
    getOrderDetail(id),
    getBoutiqueSettings(),
    getOrderKarigarContext(id),
  ]);
  if (!order) {
    notFound();
  }
  return (
    <OrderDetailClient
      order={order}
      settings={settings}
      karigarContext={karigarContext}
    />
  );
}

export default async function OrderDetailPage({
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
      <OrderDetailLoader id={id} />
    </Suspense>
  );
}

