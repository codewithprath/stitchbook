import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getOrderDetail } from "@/features/orders/actions";
import { getBoutiqueSettings } from "@/features/settings/actions";
import { OrderReceiptClient } from "@/features/orders/components/order-receipt-client";

async function OrderReceiptLoader({ id }: { id: string }) {
  await connection();
  const [order, settings] = await Promise.all([
    getOrderDetail(id),
    getBoutiqueSettings(),
  ]);

  if (!order) {
    notFound();
  }

  return <OrderReceiptClient order={order} settings={settings} />;
}

export default async function OrderReceiptPage({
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
          <div className="h-96 w-full animate-pulse rounded bg-stone-200" />
        </div>
      }
    >
      <OrderReceiptLoader id={id} />
    </Suspense>
  );
}

