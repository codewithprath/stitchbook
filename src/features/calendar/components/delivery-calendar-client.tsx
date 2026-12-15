"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  Star,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDateDDMMYYYY, formatINR } from "@/lib/format";
import { updateOrderStatus } from "@/features/orders/actions";
import { getNextStatus, getStatusMeta } from "@/features/orders/constants";
import {
  addDaysISO,
  getLoadLevel,
  getMonthGridDays,
  getWeekDays,
  type LoadLevel,
} from "@/features/calendar/utils";
import type { OrderStatus } from "@/features/customers/types";
import type { OrderListItem } from "@/features/orders/types";
import type { BoutiqueSettings } from "@/features/settings/types";

const LOAD_STYLES: Record<LoadLevel, string> = {
  none: "bg-card border-border text-foreground",
  light:
    "bg-[#FFF9E6] border-[#E6D5B8] text-[#2A1620] dark:bg-[#2E2216] dark:border-[#523E24] dark:text-[#FFF6EE]",
  medium:
    "bg-[#F9E8EE] border-[#B84C74]/40 text-[#7A1F48] dark:bg-[#3B1829] dark:border-[#B84C74]/50 dark:text-[#F3B7CE]",
  heavy:
    "bg-[#7A1F48]/18 border-[#7A1F48]/45 text-[#7A1F48] dark:bg-[#7A1F48]/50 dark:border-[#B84C74] dark:text-[#FFF6EE]",
};

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

type DeliveryCalendarClientProps = {
  todayIso: string;
  orders: OrderListItem[];
  settings: BoutiqueSettings;
};

function DayOrdersList({
  orders,
  updatingId,
  isPending,
  onAdvance,
}: {
  orders: OrderListItem[];
  updatingId: string | null;
  isPending: boolean;
  onAdvance: (id: string, nextStatus: OrderStatus) => void;
}) {
  if (orders.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        No deliveries scheduled for this date.
      </p>
    );
  }

  return (
    <div className="space-y-2.5">
      {orders.map((order) => {
        const statusMeta = getStatusMeta(order.status);
        const nextStatus = getNextStatus(order.status);
        const nextMeta = nextStatus ? getStatusMeta(nextStatus) : null;
        const busy = isPending && updatingId === order.id;

        return (
          <div
            key={order.id}
            className="rounded-2xl border border-border bg-card p-3.5 space-y-2.5"
          >
            <Link href={`/orders/${order.id}`} className="block space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold">#{order.order_no}</span>
                  {order.is_urgent && (
                    <span
                      className="h-2.5 w-2.5 rounded-full bg-[#EF4444]"
                      title="Urgent"
                    />
                  )}
                </div>
                <Badge
                  variant="secondary"
                  className={`rounded-full border gap-1.5 ${statusMeta.badgeClass}`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                  />
                  {statusMeta.label}
                </Badge>
              </div>
              <p className="font-semibold text-sm">{order.customer_name}</p>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="truncate pr-2">{order.items_summary}</span>
                <span className="font-bold text-foreground shrink-0">
                  {formatINR(order.total_amount)}
                </span>
              </div>
            </Link>

            {nextStatus && nextMeta && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => onAdvance(order.id, nextStatus)}
                className="w-full min-h-[40px] justify-between"
              >
                <span>Next: {nextMeta.label}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function DeliveryCalendarClient({
  todayIso,
  orders,
  settings,
}: DeliveryCalendarClientProps) {
  const router = useRouter();
  const [view, setView] = useState<"month" | "week">("month");
  const [selectedIso, setSelectedIso] = useState<string>(todayIso);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [anchorIso, setAnchorIso] = useState<string>(todayIso);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [anchorYear, anchorMonth] = useMemo(() => {
    const [y, m] = anchorIso.split("-").map(Number);
    return [y, m - 1];
  }, [anchorIso]);

  const dayDataMap = useMemo(() => {
    const map = new Map<
      string,
      { orders: OrderListItem[]; activeCount: number; hasUrgent: boolean }
    >();

    for (const order of orders) {
      if (!order.delivery_date) continue;
      const entry = map.get(order.delivery_date) ?? {
        orders: [],
        activeCount: 0,
        hasUrgent: false,
      };
      entry.orders.push(order);
      if (order.status !== "delivered") {
        entry.activeCount += 1;
        if (order.is_urgent) {
          entry.hasUrgent = true;
        }
      }
      map.set(order.delivery_date, entry);
    }

    return map;
  }, [orders]);

  const festivalMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of settings.festival_dates) {
      map.set(f.date, f.name);
    }
    return map;
  }, [settings.festival_dates]);

  const monthDays = useMemo(
    () => getMonthGridDays(anchorYear, anchorMonth),
    [anchorYear, anchorMonth]
  );

  const weekDays = useMemo(() => getWeekDays(anchorIso), [anchorIso]);

  function handlePrev() {
    if (view === "month") {
      const prev = new Date(Date.UTC(anchorYear, anchorMonth - 1, 1));
      setAnchorIso(prev.toISOString().slice(0, 10));
    } else {
      setAnchorIso(addDaysISO(anchorIso, -7));
    }
  }

  function handleNext() {
    if (view === "month") {
      const next = new Date(Date.UTC(anchorYear, anchorMonth + 1, 1));
      setAnchorIso(next.toISOString().slice(0, 10));
    } else {
      setAnchorIso(addDaysISO(anchorIso, 7));
    }
  }

  function handleToday() {
    setAnchorIso(todayIso);
    setSelectedIso(todayIso);
  }

  function handleSelectDay(iso: string) {
    setSelectedIso(iso);
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setSheetOpen(true);
    }
  }

  function handleAdvanceStatus(orderId: string, nextStatus: OrderStatus) {
    setUpdatingId(orderId);
    startTransition(async () => {
      await updateOrderStatus(orderId, nextStatus);
      setUpdatingId(null);
      router.refresh();
    });
  }

  const selectedData = dayDataMap.get(selectedIso);
  const selectedOrders = selectedData?.orders ?? [];
  const selectedFestival = festivalMap.get(selectedIso);
  const selectedLoad = getLoadLevel(
    selectedData?.activeCount ?? 0,
    settings.max_orders_per_day
  );

  return (
    <div className="space-y-4">
      {/* Header + Segmented Pill Toggle */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
            Delivery Calendar
          </h1>
          <p className="text-sm text-muted-foreground">
            Max {settings.max_orders_per_day} orders/day · Tap any day to see
            deliveries
          </p>
        </div>

        <div className="inline-flex rounded-full border border-border bg-muted p-1 self-start">
          <button
            type="button"
            onClick={() => setView("month")}
            className={`min-h-[40px] rounded-full px-5 text-sm font-semibold transition-colors ${
              view === "month"
                ? "bg-[#7A1F48] text-white shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Month
          </button>
          <button
            type="button"
            onClick={() => setView("week")}
            className={`min-h-[40px] rounded-full px-5 text-sm font-semibold transition-colors ${
              view === "week"
                ? "bg-[#7A1F48] text-white shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Week
          </button>
        </div>
      </div>

      {/* Navigation + Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={handlePrev}
            aria-label="Previous"
            className="bg-card"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-0 flex-1 truncate text-center font-heading text-base sm:text-lg font-semibold">
            {MONTH_NAMES[anchorMonth]} {anchorYear}
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={handleNext}
            aria-label="Next"
            className="bg-card"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleToday}
            className="bg-card"
          >
            Today
          </Button>
        </div>

        {/* Shade Legend */}
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded-md border border-[#E6D5B8] bg-[#FFF9E6] dark:bg-[#2E2216]" />
            1–2 Light
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded-md border border-[#B84C74]/40 bg-[#F9E8EE] dark:bg-[#3B1829]" />
            3–4 Medium
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded-md border border-[#7A1F48]/45 bg-[#7A1F48]/20 dark:bg-[#7A1F48]/50" />
            5+ Heavy
          </span>
          <span className="inline-flex items-center gap-1">
            <Star className="h-3.5 w-3.5 fill-[#D4AF37] text-[#D4AF37]" />
            Festival
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]" />
            Urgent
          </span>
        </div>
      </div>

      {/* Calendar Grid (left) + Selected Day Panel (right on desktop) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="p-3.5 lg:col-span-2">
          {view === "month" ? (
            <div className="space-y-1.5">
              <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted-foreground">
                {WEEKDAYS.map((w) => (
                  <div key={w} className="py-1">
                    {w}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {monthDays.map((d) => {
                  const info = dayDataMap.get(d.iso);
                  const activeCount = info?.activeCount ?? 0;
                  const load = getLoadLevel(
                    activeCount,
                    settings.max_orders_per_day
                  );
                  const isSelected = d.iso === selectedIso;
                  const isToday = d.iso === todayIso;
                  const festival = festivalMap.get(d.iso);

                  return (
                    <button
                      key={d.iso}
                      type="button"
                      onClick={() => handleSelectDay(d.iso)}
                      className={`relative flex min-h-[58px] sm:min-h-[70px] flex-col items-start justify-between rounded-2xl border p-1.5 text-left transition-all ${
                        LOAD_STYLES[load]
                      } ${!d.inMonth ? "opacity-40" : ""} ${
                        isToday
                          ? "ring-2 ring-[#7A1F48] dark:ring-[#D4AF37]"
                          : isSelected
                            ? "ring-2 ring-[#B84C74]"
                            : ""
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span
                          className={`text-xs font-bold ${
                            isToday ? "text-[#7A1F48] dark:text-[#D4AF37]" : ""
                          }`}
                        >
                          {d.day}
                        </span>
                        {info?.hasUrgent && (
                          <span
                            className="h-2 w-2 rounded-full bg-[#EF4444] shrink-0"
                            aria-label="Urgent order"
                          />
                        )}
                      </div>

                      <div className="flex w-full items-center justify-between gap-1">
                        {activeCount > 0 ? (
                          <span className="rounded-full bg-card/85 px-1.5 py-0.5 text-[11px] font-bold text-foreground">
                            {activeCount}
                          </span>
                        ) : (
                          <span />
                        )}
                        {festival && (
                          <Star
                            className="h-3.5 w-3.5 fill-[#D4AF37] text-[#D4AF37] shrink-0"
                            aria-label={festival}
                          />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-7">
              {weekDays.map((d) => {
                const info = dayDataMap.get(d.iso);
                const activeCount = info?.activeCount ?? 0;
                const load = getLoadLevel(
                  activeCount,
                  settings.max_orders_per_day
                );
                const isSelected = d.iso === selectedIso;
                const isToday = d.iso === todayIso;
                const festival = festivalMap.get(d.iso);

                return (
                  <button
                    key={d.iso}
                    type="button"
                    onClick={() => handleSelectDay(d.iso)}
                    className={`flex min-h-[64px] sm:min-h-[124px] sm:flex-col items-center sm:items-start justify-between rounded-2xl border p-3 text-left transition-all ${
                      LOAD_STYLES[load]
                    } ${
                      isToday
                        ? "ring-2 ring-[#7A1F48] dark:ring-[#D4AF37]"
                        : isSelected
                          ? "ring-2 ring-[#B84C74]"
                          : ""
                    }`}
                  >
                    <div className="flex items-center gap-2 sm:w-full sm:justify-between">
                      <div>
                        <p className="text-xs text-muted-foreground">
                          {d.weekday}
                        </p>
                        <p className="text-sm font-bold">{d.day}</p>
                      </div>
                      {info?.hasUrgent && (
                        <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]" />
                      )}
                    </div>

                    <div className="flex flex-col items-end sm:items-start gap-1">
                      <span className="text-xs font-semibold">
                        {activeCount}{" "}
                        {activeCount === 1 ? "delivery" : "deliveries"}
                      </span>
                      {festival && (
                        <Badge variant="secondary" className="gap-1 text-[10px]">
                          <Star className="h-2.5 w-2.5 fill-current" />
                          {festival}
                        </Badge>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        {/* Desktop Selected Day Details Panel */}
        <Card className="hidden lg:block">
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <CalendarIcon className="h-4 w-4 text-[#7A1F48] dark:text-[#F3B7CE]" />
                  {formatDateDDMMYYYY(selectedIso)}
                </CardTitle>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {selectedData?.activeCount ?? 0} /{" "}
                  {settings.max_orders_per_day} active orders
                  {selectedLoad === "heavy" ? " (Heavy)" : ""}
                </p>
              </div>
              <Link
                href={`/orders/new?deliveryDate=${selectedIso}`}
                className={buttonVariants({
                  size: "sm",
                  className: "gap-1",
                })}
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </Link>
            </div>
            {selectedFestival && (
              <Badge variant="secondary" className="mt-2 w-fit gap-1">
                <Star className="h-3 w-3 fill-current" />
                {selectedFestival}
              </Badge>
            )}
          </CardHeader>

          <CardContent>
            <DayOrdersList
              orders={selectedOrders}
              updatingId={updatingId}
              isPending={isPending}
              onAdvance={handleAdvanceStatus}
            />
          </CardContent>
        </Card>
      </div>

      {/* Mobile Bottom Sheet for Selected Day */}
      <Dialog open={sheetOpen} onOpenChange={setSheetOpen}>
        <DialogContent className="fixed bottom-0 left-0 right-0 top-auto max-h-[80dvh] overflow-y-auto translate-x-0 translate-y-0 rounded-t-[24px] rounded-b-none lg:hidden">
          <DialogHeader>
            <div className="flex items-center justify-between gap-2 pr-6">
              <div>
                <DialogTitle className="flex items-center gap-2 text-lg">
                  <CalendarIcon className="h-4 w-4 text-[#7A1F48] dark:text-[#F3B7CE]" />
                  {formatDateDDMMYYYY(selectedIso)}
                </DialogTitle>
                <DialogDescription>
                  {selectedData?.activeCount ?? 0} /{" "}
                  {settings.max_orders_per_day} active deliveries
                  {selectedFestival ? ` · ${selectedFestival}` : ""}
                </DialogDescription>
              </div>
              <Link
                href={`/orders/new?deliveryDate=${selectedIso}`}
                className={buttonVariants({
                  size: "sm",
                  className: "gap-1 shrink-0",
                })}
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </Link>
            </div>
          </DialogHeader>

          <DayOrdersList
            orders={selectedOrders}
            updatingId={updatingId}
            isPending={isPending}
            onAdvance={handleAdvanceStatus}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
