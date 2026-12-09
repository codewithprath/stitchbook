"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpDown,
  CalendarDays,
  Camera,
  ClipboardList,
  Flame,
  MessageCircle,
  Plus,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SewingPatternOverlay } from "@/components/brand/stitchbook-assets";
import { formatDateDDMMYYYY, formatINR } from "@/lib/format";
import {
  buildWhatsAppDeepLink,
  renderWhatsAppTemplate,
} from "@/features/messaging/templates";
import { updateOrderStatus } from "@/features/orders/actions";
import {
  ORDER_STATUS_PIPELINE,
  getNextStatus,
  getStatusMeta,
} from "@/features/orders/constants";
import type { OrderStatus } from "@/features/customers/types";
import type { OrderListItem } from "@/features/orders/types";
import type { BoutiqueSettings } from "@/features/settings/types";

type ScopeTab = "all" | "active" | "delivered";
type StatusChip = "all" | OrderStatus | "overdue";

function getTodayIST(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function OrdersListClient({
  initialOrders,
  settings,
}: {
  initialOrders: OrderListItem[];
  settings: BoutiqueSettings;
}) {
  const router = useRouter();
  const todayIso = useMemo(() => getTodayIST(), []);

  const [scopeTab, setScopeTab] = useState<ScopeTab>("all");
  const [statusFilter, setStatusFilter] = useState<StatusChip>("all");
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sortAsc, setSortAsc] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const list = initialOrders.filter((order) => {
      if (scopeTab === "active" && order.status === "delivered") return false;
      if (scopeTab === "delivered" && order.status !== "delivered") return false;

      const isOverdue =
        order.status !== "delivered" &&
        Boolean(order.delivery_date) &&
        order.delivery_date! < todayIso;

      if (statusFilter === "overdue") {
        if (!isOverdue) return false;
      } else if (statusFilter !== "all" && order.status !== statusFilter) {
        return false;
      }

      if (urgentOnly && !order.is_urgent) return false;
      if (fromDate && (!order.delivery_date || order.delivery_date < fromDate)) {
        return false;
      }
      if (toDate && (!order.delivery_date || order.delivery_date > toDate)) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (!a.delivery_date && !b.delivery_date) return b.order_no - a.order_no;
      if (!a.delivery_date) return 1;
      if (!b.delivery_date) return -1;
      const cmp = a.delivery_date.localeCompare(b.delivery_date);
      if (cmp !== 0) return sortAsc ? cmp : -cmp;
      return b.order_no - a.order_no;
    });
  }, [
    initialOrders,
    scopeTab,
    statusFilter,
    urgentOnly,
    fromDate,
    toDate,
    sortAsc,
    todayIso,
  ]);

  function handleAdvanceStatus(orderId: string, nextStatus: OrderStatus) {
    setUpdatingId(orderId);
    startTransition(async () => {
      await updateOrderStatus(orderId, nextStatus);
      setUpdatingId(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
            Orders
          </h1>
          <p className="text-sm text-muted-foreground">
            {initialOrders.length}{" "}
            {initialOrders.length === 1 ? "order" : "orders"} total
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/orders/scan"
            className={buttonVariants({
              variant: "outline",
              className: "min-h-[44px] gap-2 bg-card",
            })}
          >
            <Camera className="h-4 w-4" />
            Scan slip
          </Link>
          <Link
            href="/calendar"
            className={buttonVariants({
              variant: "outline",
              className: "min-h-[44px] gap-2 bg-card",
            })}
          >
            <CalendarDays className="h-4 w-4" />
            Calendar
          </Link>
          <Link
            href="/orders/new"
            className={buttonVariants({
              className: "min-h-[48px] gap-2",
            })}
          >
            <Plus className="h-4 w-4 text-[#D4AF37]" />
            New order
          </Link>
        </div>
      </div>

      {/* Segmented Pill Tabs: All | Active | Delivered */}
      <div className="inline-flex w-full sm:w-auto rounded-full border border-border bg-muted p-1">
        {(
          [
            { key: "all", label: "All" },
            { key: "active", label: "Active" },
            { key: "delivered", label: "Delivered" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setScopeTab(tab.key)}
            className={`min-h-[40px] flex-1 sm:flex-initial rounded-full px-5 text-sm font-semibold transition-colors ${
              scopeTab === tab.key
                ? "bg-[#7A1F48] text-white shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Status Filter Pills (Received, Cutting, Stitching, Ready, Overdue) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setStatusFilter("all")}
          className={`min-h-[38px] shrink-0 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
            statusFilter === "all"
              ? "border-[#7A1F48] bg-[#7A1F48] text-white"
              : "border-border bg-card text-foreground hover:bg-accent"
          }`}
        >
          All stages
        </button>
        {ORDER_STATUS_PIPELINE.filter((s) => s.value !== "delivered").map(
          (st) => (
            <button
              key={st.value}
              type="button"
              onClick={() => setStatusFilter(st.value)}
              className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                statusFilter === st.value
                  ? "border-[#7A1F48] bg-[#7A1F48] text-white"
                  : "border-border bg-card text-foreground hover:bg-accent"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  statusFilter === st.value ? "bg-white" : st.dotClass
                }`}
              />
              {st.label}
            </button>
          )
        )}
        <button
          type="button"
          onClick={() => setStatusFilter("overdue")}
          className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
            statusFilter === "overdue"
              ? "border-[#EF4444] bg-[#EF4444] text-white"
              : "border-[#EF4444]/30 bg-[#EF4444]/10 text-[#EF4444]"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              statusFilter === "overdue" ? "bg-white" : "bg-[#EF4444]"
            }`}
          />
          Overdue
        </button>
      </div>

      {/* Urgent, Sort, Date range */}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant={urgentOnly ? "destructive" : "outline"}
          onClick={() => setUrgentOnly((v) => !v)}
          className="min-h-[44px] gap-1.5"
        >
          <Flame className="h-4 w-4" />
          Urgent
        </Button>

        <Button
          type="button"
          variant="outline"
          onClick={() => setSortAsc((v) => !v)}
          className="min-h-[44px] gap-1.5 bg-card"
        >
          <ArrowUpDown className="h-4 w-4" />
          Delivery: {sortAsc ? "Earliest" : "Latest"}
        </Button>

        <div className="flex items-center gap-1.5">
          <Input
            type="date"
            aria-label="Delivery from"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-auto bg-card text-sm"
          />
          <span className="text-xs text-muted-foreground">to</span>
          <Input
            type="date"
            aria-label="Delivery to"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-auto bg-card text-sm"
          />
          {(fromDate || toDate) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setFromDate("");
                setToDate("");
              }}
            >
              Clear
            </Button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-2 p-8 text-center">
          <ClipboardList className="h-8 w-8 text-muted-foreground" />
          <p className="font-medium">No matching orders</p>
          <p className="text-sm text-muted-foreground">
            {initialOrders.length === 0
              ? "Tap New order to create your first order slip."
              : "Try clearing a filter to see more orders."}
          </p>
        </Card>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {filtered.map((order) => {
              const statusMeta = getStatusMeta(order.status);
              const nextStatus = getNextStatus(order.status);
              const nextMeta = nextStatus ? getStatusMeta(nextStatus) : null;
              const busy = isPending && updatingId === order.id;

              return (
                <Card
                  key={order.id}
                  className="relative overflow-hidden p-4 space-y-3"
                >
                  <div className="pointer-events-none absolute right-1 top-1 h-24 w-24 overflow-hidden">
                    <SewingPatternOverlay />
                  </div>

                  <Link
                    href={`/orders/${order.id}`}
                    className="relative z-10 block space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-base font-semibold">
                          #{order.order_no}
                        </span>
                        {order.is_urgent && (
                          <Badge className="rounded-full bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/30 gap-1">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#EF4444]" />
                            Urgent
                          </Badge>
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

                    <p className="font-semibold text-foreground">
                      {order.customer_name}
                    </p>
                    <p className="truncate text-sm text-muted-foreground">
                      {order.items_summary}
                    </p>

                    <div className="flex items-center justify-between pt-1 text-sm">
                      <span className="text-xs font-medium text-[#7A1F48] dark:text-[#F3B7CE]">
                        Delivery: {formatDateDDMMYYYY(order.delivery_date)}
                      </span>
                      <span className="font-bold">
                        {formatINR(order.total_amount)}
                      </span>
                    </div>
                  </Link>

                  <div className="relative z-10 space-y-2">
                    {order.status === "ready" && (
                      <a
                        href={buildWhatsAppDeepLink(
                          order.customer_phone,
                          renderWhatsAppTemplate(settings.msg_ready_template, {
                            no: order.order_no,
                            name: order.customer_name,
                            boutique: settings.boutique_name,
                            amount: order.balance,
                            date: formatDateDDMMYYYY(order.delivery_date),
                          })
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonVariants({
                          variant: "outline",
                          className:
                            "w-full min-h-[44px] gap-1.5 border-[#22C55E]/40 bg-[#22C55E]/10 text-[#15803D] dark:text-[#86EFAC]",
                        })}
                      >
                        <MessageCircle className="h-4 w-4" />
                        Send ready message
                      </a>
                    )}

                    {nextStatus && nextMeta && (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={busy}
                        onClick={() =>
                          handleAdvanceStatus(order.id, nextStatus)
                        }
                        className="w-full min-h-[44px] justify-between bg-card"
                      >
                        <span>Move to {nextMeta.label}</span>
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Desktop Table */}
          <Card className="hidden overflow-hidden p-0 md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order #</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Garments</TableHead>
                  <TableHead>Delivery</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((order) => {
                  const statusMeta = getStatusMeta(order.status);
                  const nextStatus = getNextStatus(order.status);
                  const nextMeta = nextStatus ? getStatusMeta(nextStatus) : null;
                  const busy = isPending && updatingId === order.id;

                  return (
                    <TableRow
                      key={order.id}
                      className="cursor-pointer transition-colors hover:bg-accent/40"
                      onClick={() => router.push(`/orders/${order.id}`)}
                    >
                      <TableCell className="font-semibold">
                        <span className="mr-2">#{order.order_no}</span>
                        {order.is_urgent && (
                          <Badge className="rounded-full bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/30">
                            Urgent
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="font-medium">
                        {order.customer_name}
                      </TableCell>
                      <TableCell className="max-w-xs truncate text-muted-foreground">
                        {order.items_summary}
                      </TableCell>
                      <TableCell>
                        {formatDateDDMMYYYY(order.delivery_date)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="secondary"
                          className={`rounded-full border gap-1.5 ${statusMeta.badgeClass}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                          />
                          {statusMeta.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatINR(order.total_amount)}
                      </TableCell>
                      <TableCell
                        className="text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {nextStatus && nextMeta ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() =>
                              handleAdvanceStatus(order.id, nextStatus)
                            }
                            className="min-h-[38px] gap-1"
                          >
                            Next: {nextMeta.label}
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            Completed
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        </>
      )}
    </div>
  );
}
