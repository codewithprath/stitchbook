import { Suspense } from "react";
import { connection } from "next/server";
import { listOrders } from "@/features/orders/actions";
import { getBoutiqueSettings } from "@/features/settings/actions";
import { getTodayIST } from "@/features/calendar/utils";
import { DeliveryCalendarClient } from "@/features/calendar/components/delivery-calendar-client";

async function CalendarLoader() {
  await connection();
  const [orders, settings] = await Promise.all([
    listOrders(),
    getBoutiqueSettings(),
  ]);

  return (
    <DeliveryCalendarClient
      todayIso={getTodayIST()}
      orders={orders}
      settings={settings}
    />
  );
}

export default function CalendarPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-48 animate-pulse rounded bg-stone-200" />
          <div className="h-80 w-full animate-pulse rounded-xl bg-stone-200" />
        </div>
      }
    >
      <CalendarLoader />
    </Suspense>
  );
}

