"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock,
  Gem,
  IndianRupee,
  MessageCircle,
  Phone,
  Plus,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DressBannerIllustration,
  SewingMachineIllustration,
  SewingPatternOverlay,
} from "@/components/brand/stitchbook-assets";
import { formatDateDDMMYYYY, formatINR } from "@/lib/format";
import {
  buildWhatsAppDeepLink,
  renderWhatsAppTemplate,
} from "@/features/messaging/templates";
import { updateOrderStatus } from "@/features/orders/actions";
import { getNextStatus, getStatusMeta } from "@/features/orders/constants";
import type { OrderStatus } from "@/features/customers/types";
import type { OrderListItem } from "@/features/orders/types";
import type { DashboardData } from "@/features/dashboard/actions";

function buildPaymentReminderUrl(
  order: OrderListItem,
  template: string,
  boutiqueName: string,
  upiId: string | null
): string {
  const base = renderWhatsAppTemplate(template, {
    no: order.order_no,
    amount: order.balance,
    date: formatDateDDMMYYYY(order.delivery_date),
    name: order.customer_name,
    boutique: boutiqueName,
  });
  const text = upiId ? `${base}\nUPI ID: ${upiId}` : base;
  return buildWhatsAppDeepLink(order.customer_phone, text);
}

function buildDeliveryReminderUrl(
  order: OrderListItem,
  template: string,
  boutiqueName: string
): string {
  const text = renderWhatsAppTemplate(template, {
    no: order.order_no,
    amount: order.balance,
    date: formatDateDDMMYYYY(order.delivery_date),
    name: order.customer_name,
    boutique: boutiqueName,
  });
  return buildWhatsAppDeepLink(order.customer_phone, text);
}

function DeliveryOrderCard({
  order,
  variant = "default",
  updatingId,
  isPending,
  onAdvance,
  reminderTemplate,
  boutiqueName,
}: {
  order: OrderListItem;
  variant?: "default" | "warning";
  updatingId: string | null;
  isPending: boolean;
  onAdvance: (id: string, nextStatus: OrderStatus) => void;
  reminderTemplate: string;
  boutiqueName: string;
}) {
  const statusMeta = getStatusMeta(order.status);
  const nextStatus = getNextStatus(order.status);
  const nextMeta = nextStatus ? getStatusMeta(nextStatus) : null;
  const busy = isPending && updatingId === order.id;

  return (
    <div
      className={`relative overflow-hidden rounded-[24px] border p-4 space-y-3 shadow-[0_4px_16px_rgba(122,31,72,0.05)] ${variant === "warning"
          ? "border-[#EF4444]/45 bg-[#EF4444]/8 dark:bg-[#EF4444]/15"
          : "border-border bg-card"
        }`}
    >
      {/* Pattern sits strictly behind top content and never overlaps buttons */}
      <div className="pointer-events-none absolute right-1 top-1 h-24 w-24 overflow-hidden">
        <SewingPatternOverlay />
      </div>

      <Link href={`/orders/${order.id}`} className="relative z-10 block space-y-1">
        <div className="flex items-start justify-between gap-2">
          <p className="font-semibold text-foreground truncate">
            {order.customer_name}
          </p>
          <div className="flex items-center gap-1.5 shrink-0">
            {order.is_urgent && (
              <Badge className="rounded-full bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/30 gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[#EF4444]" />
                Urgent
              </Badge>
            )}
            <Badge
              variant="secondary"
              className={`rounded-full border gap-1.5 ${statusMeta.badgeClass}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
              {statusMeta.label}
            </Badge>
          </div>
        </div>

        <p className="text-sm text-muted-foreground truncate">
          #{order.order_no} · {order.items_summary} ·{" "}
          <span className="font-semibold text-foreground">
            {formatINR(order.total_amount)}
          </span>
        </p>

        <p className="text-xs font-medium text-[#7A1F48] dark:text-[#F3B7CE]">
          Delivery: {formatDateDDMMYYYY(order.delivery_date)}
        </p>
      </Link>

      <div className="relative z-10 flex items-center gap-2 pt-0.5">
        {nextStatus && nextMeta && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => onAdvance(order.id, nextStatus)}
            className="min-h-[42px] flex-1 gap-1.5 bg-card"
          >
            <span>Next: {nextMeta.label}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        )}

        {order.customer_phone && (
          <a
            href={`tel:${order.customer_phone}`}
            aria-label={`Call ${order.customer_name}`}
            className={buttonVariants({
              variant: "outline",
              size: "icon",
              className: "min-h-[42px] min-w-[42px] bg-card",
            })}
          >
            <Phone className="h-4 w-4" />
          </a>
        )}

        <a
          href={buildDeliveryReminderUrl(order, reminderTemplate, boutiqueName)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`WhatsApp ${order.customer_name}`}
          className={buttonVariants({
            variant: "outline",
            size: "icon",
            className:
              "min-h-[42px] min-w-[42px] border-[#22C55E]/40 bg-[#22C55E]/10 text-[#15803D] dark:text-[#86EFAC]",
          })}
        >
          <MessageCircle className="h-4 w-4" />
        </a>
      </div>
    </div>
  );
}

export function DashboardClient({ data }: { data: DashboardData }) {
  const router = useRouter();
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleAdvanceStatus(orderId: string, nextStatus: OrderStatus) {
    setUpdatingId(orderId);
    startTransition(async () => {
      await updateOrderStatus(orderId, nextStatus);
      setUpdatingId(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {/* ==================== PHONE LAYOUT (< md) ==================== */}
      <div className="space-y-5 md:hidden">
        {/* Greeting */}
        <div className="flex items-baseline justify-between gap-2">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Namaste, Shital
          </h1>
          <span className="text-sm font-medium text-muted-foreground">
            Active orders: {data.summary.inProgressCount}
          </span>
        </div>

        {/* Plum Banner Card */}
        <div className="relative flex items-center justify-between gap-3 overflow-hidden rounded-[24px] bg-[#7A1F48] p-5 text-[#FFF6EE] shadow-[0_8px_24px_rgba(122,31,72,0.22)]">
          <div className="space-y-3 z-10">
            <p
              style={{ fontFamily: "var(--font-heading)" }}
              className="text-lg leading-snug font-semibold"
            >
              Stitching Dreams,
              <br />
              One Order at a Time
            </p>
            <Link
              href="/orders/new"
              className={buttonVariants({
                variant: "secondary",
                size: "sm",
                className: "min-h-[42px] px-4 font-semibold",
              })}
            >
              <Plus className="h-4 w-4" />
              New Order
            </Link>
          </div>

          <DressBannerIllustration className="shrink-0" />
        </div>

        {/* Today's Status Pills */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Today&apos;s Status</h2>
            <Link
              href="/orders"
              className="inline-flex items-center text-xs font-semibold text-[#7A1F48] dark:text-[#F3B7CE]"
            >
              View all <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <Link
              href="/orders"
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border border-[#F59E0B]/30 bg-[#F59E0B]/15 px-3.5 text-xs font-semibold text-[#B45309] dark:text-[#FCD34D]"
            >
              Cutting <span className="font-bold">{data.statusCounts.cutting}</span>
            </Link>
            <Link
              href="/orders"
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border border-[#8B5CF6]/30 bg-[#8B5CF6]/15 px-3.5 text-xs font-semibold text-[#6D28D9] dark:text-[#C4B5FD]"
            >
              Stitching{" "}
              <span className="font-bold">{data.statusCounts.stitching}</span>
            </Link>
            <Link
              href="/orders"
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border border-[#22C55E]/30 bg-[#22C55E]/15 px-3.5 text-xs font-semibold text-[#15803D] dark:text-[#86EFAC]"
            >
              Ready <span className="font-bold">{data.statusCounts.ready}</span>
            </Link>
            <Link
              href="/orders"
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border border-[#EF4444]/30 bg-[#EF4444]/15 px-3.5 text-xs font-semibold text-[#EF4444]"
            >
              Overdue <span className="font-bold">{data.statusCounts.overdue}</span>
            </Link>
          </div>
        </div>

        {/* Three Summary Cards */}
        <div className="grid grid-cols-1 min-[360px]:grid-cols-3 gap-2">
          <Card className="p-3 text-center">
            <p className="text-[11px] font-medium text-muted-foreground">
              In Progress
            </p>
            <p className="mt-1 text-xl font-bold">
              {data.summary.inProgressCount}
            </p>
          </Card>
          <Card className="p-3 text-center">
            <p className="text-[11px] font-medium text-muted-foreground">
              This Week
            </p>
            <p className="mt-1 text-xl font-bold">
              {data.summary.deliveriesThisWeekCount}
            </p>
          </Card>
          <Card className="p-3 text-center">
            <p className="text-[11px] font-medium text-muted-foreground">
              Pending
            </p>
            <p className="mt-1 text-base font-bold text-[#7A1F48] dark:text-[#F3B7CE]">
              {formatINR(data.summary.totalPendingBalance)}
            </p>
          </Card>
        </div>

        {/* Today's Deliveries */}
        <section className="space-y-2.5">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <CalendarClock className="h-5 w-5 text-[#7A1F48] dark:text-[#F3B7CE]" />
            Today&apos;s deliveries ({data.todaysDeliveries.length})
          </h2>
          {data.todaysDeliveries.length === 0 ? (
            <Card className="p-4 text-sm text-muted-foreground">
              No deliveries scheduled for today ({formatDateDDMMYYYY(data.todayIso)}).
            </Card>
          ) : (
            <div className="space-y-2.5">
              {data.todaysDeliveries.map((order) => (
                <DeliveryOrderCard
                  key={order.id}
                  order={order}
                  updatingId={updatingId}
                  isPending={isPending}
                  onAdvance={handleAdvanceStatus}
                  reminderTemplate={data.settings.msg_reminder_template}
                  boutiqueName={data.settings.boutique_name}
                />
              ))}
            </div>
          )}
        </section>

        {/* Overdue */}
        {data.overdueOrders.length > 0 && (
          <section className="space-y-2.5">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-[#EF4444]">
              <AlertTriangle className="h-5 w-5" />
              Overdue ({data.overdueOrders.length})
            </h2>
            <div className="space-y-2.5">
              {data.overdueOrders.map((order) => (
                <DeliveryOrderCard
                  key={order.id}
                  order={order}
                  variant="warning"
                  updatingId={updatingId}
                  isPending={isPending}
                  onAdvance={handleAdvanceStatus}
                  reminderTemplate={data.settings.msg_reminder_template}
                  boutiqueName={data.settings.boutique_name}
                />
              ))}
            </div>
          </section>
        )}

        {/* Pending Balances */}
        <section className="space-y-2.5">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <IndianRupee className="h-5 w-5 text-[#7A1F48] dark:text-[#F3B7CE]" />
            Pending balances ({data.pendingBalances.length})
          </h2>
          {data.pendingBalances.length === 0 ? (
            <Card className="p-4 text-sm text-muted-foreground">
              All orders are paid in full.
            </Card>
          ) : (
            <div className="space-y-2.5">
              {data.pendingBalances.map((order) => (
                <Card key={order.id} className="p-4 space-y-2.5">
                  <Link
                    href={`/orders/${order.id}`}
                    className="flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold truncate">
                        {order.customer_name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Order #{order.order_no} · Delivery:{" "}
                        {formatDateDDMMYYYY(order.delivery_date)}
                      </p>
                    </div>
                    <span className="text-base font-bold text-[#7A1F48] dark:text-[#F3B7CE] shrink-0">
                      {formatINR(order.balance)}
                    </span>
                  </Link>

                  <a
                    href={buildPaymentReminderUrl(
                      order,
                      data.settings.msg_balance_template,
                      data.settings.boutique_name,
                      data.settings.upi_id
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonVariants({
                      variant: "secondary",
                      size: "sm",
                      className: "w-full min-h-[44px] gap-2 font-semibold",
                    })}
                  >
                    <MessageCircle className="h-4 w-4" />
                    WhatsApp reminder
                  </a>
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* ==================== DESKTOP LAYOUT (md+) ==================== */}
      <div className="hidden md:block space-y-6">
        {/* Welcome Banner */}
        <Card className="overflow-hidden border-border bg-gradient-to-r from-[#FFF6EE] via-[#FFFCF9] to-[#F9E8EE]/70 dark:from-[#24111B] dark:via-[#24111B] dark:to-[#361928]">
          <CardContent className="flex items-center justify-between gap-6 py-6">
            <div className="space-y-2">
              <h1 className="text-3xl font-semibold tracking-tight text-[#7A1F48] dark:text-[#FFF6EE]">
                Welcome back, Shital!
              </h1>
              <p className="text-sm text-muted-foreground">
                Let&apos;s keep {data.settings.boutique_name} running smoothly ·{" "}
                {formatDateDDMMYYYY(data.todayIso)}
              </p>
              <div className="pt-2">
                <Link
                  href="/orders/new"
                  className={buttonVariants({
                    className: "min-h-[48px] gap-2 bg-[#7A1F48] hover:bg-[#64183A] text-white",
                  })}
                >
                  <Plus className="h-4 w-4 text-[#D4AF37]" />
                  New Order
                </Link>
              </div>
            </div>

            <SewingMachineIllustration className="h-32 w-48" />
          </CardContent>
        </Card>

        {/* Quick Stats Row (4 Cards with Trend Arrows) */}
        <div className="grid grid-cols-4 gap-4">
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#7A1F48]/10 text-[#7A1F48] dark:text-[#F3B7CE]">
                <Clock className="h-5 w-5" />
              </span>
              <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#22C55E]">
                <ArrowUpRight className="h-3.5 w-3.5" />
                Active
              </span>
            </div>
            <p className="mt-3 text-2xl font-bold">
              {data.summary.inProgressCount}
            </p>
            <p className="text-xs text-muted-foreground">In progress</p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#22C55E]/15 text-[#15803D] dark:text-[#86EFAC]">
                <CheckCircle2 className="h-5 w-5" />
              </span>
              <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#22C55E]">
                <ArrowUpRight className="h-3.5 w-3.5" />
                Done
              </span>
            </div>
            <p className="mt-3 text-2xl font-bold">
              {data.summary.deliveredCount}
            </p>
            <p className="text-xs text-muted-foreground">Delivered</p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F59E0B]/15 text-[#B45309] dark:text-[#FCD34D]">
                <IndianRupee className="h-5 w-5" />
              </span>
              <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#B45309] dark:text-[#FCD34D]">
                <ArrowDownRight className="h-3.5 w-3.5" />
                Due
              </span>
            </div>
            <p className="mt-3 text-2xl font-bold">
              {formatINR(data.summary.totalPendingBalance)}
            </p>
            <p className="text-xs text-muted-foreground">Pending balance</p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EF4444]/15 text-[#EF4444]">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#EF4444]">
                <ArrowUpRight className="h-3.5 w-3.5" />
                Alert
              </span>
            </div>
            <p className="mt-3 text-2xl font-bold">
              {data.summary.overdueCount}
            </p>
            <p className="text-xs text-muted-foreground">Overdue</p>
          </Card>
        </div>

        {/* Orders Overview Chart + Recent Orders */}
        <div className="grid grid-cols-3 gap-5">
          <Card className="col-span-2">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">Orders Overview</CardTitle>
                <div className="flex items-center gap-4 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#7A1F48]" />
                    This Month
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#B84C74]" />
                    Last Month
                  </span>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-64 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={200}>
                  <AreaChart
                    data={data.ordersOverview}
                    margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="plumFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#7A1F48" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#7A1F48" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="roseFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#B84C74" stopOpacity={0.18} />
                        <stop offset="95%" stopColor="#B84C74" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 12, fill: "currentColor" }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 12, fill: "currentColor" }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--card)",
                        borderColor: "var(--border)",
                        color: "var(--card-foreground)",
                        borderRadius: "12px",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="lastMonth"
                      name="Last Month"
                      stroke="#B84C74"
                      strokeWidth={2}
                      fill="url(#roseFill)"
                    />
                    <Area
                      type="monotone"
                      dataKey="thisMonth"
                      name="This Month"
                      stroke="#7A1F48"
                      strokeWidth={2.5}
                      fill="url(#plumFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="col-span-1">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">Recent Orders</CardTitle>
                <Link
                  href="/orders"
                  className="text-xs font-semibold text-[#7A1F48] dark:text-[#F3B7CE] hover:underline"
                >
                  View All →
                </Link>
              </div>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {data.recentOrders.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No orders yet.
                </p>
              ) : (
                data.recentOrders.map((order) => {
                  const statusMeta = getStatusMeta(order.status);
                  return (
                    <Link
                      key={order.id}
                      href={`/orders/${order.id}`}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-background/60 p-3 transition-colors hover:bg-accent/50"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-sm truncate">
                          #{order.order_no} · {order.customer_name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Delivery: {formatDateDDMMYYYY(order.delivery_date)}
                        </p>
                      </div>
                      <Badge
                        variant="secondary"
                        className={`rounded-full border gap-1.5 shrink-0 ${statusMeta.badgeClass}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                        />
                        {statusMeta.label}
                      </Badge>
                    </Link>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>

        {/* Desktop Actionable Sections: Overdue, Today's Deliveries, Pending Balances */}
        <div className="grid grid-cols-2 gap-5">
          <Card
            className={
              data.overdueOrders.length > 0
                ? "border-[#EF4444]/40 bg-[#EF4444]/5"
                : undefined
            }
          >
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <AlertTriangle className="h-5 w-5 text-[#EF4444]" />
                Overdue ({data.overdueOrders.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {data.overdueOrders.length === 0 ? (
                <p className="py-4 text-sm text-muted-foreground">
                  No overdue orders right now.
                </p>
              ) : (
                data.overdueOrders.map((order) => (
                  <DeliveryOrderCard
                    key={order.id}
                    order={order}
                    variant="warning"
                    updatingId={updatingId}
                    isPending={isPending}
                    onAdvance={handleAdvanceStatus}
                    reminderTemplate={data.settings.msg_reminder_template}
                    boutiqueName={data.settings.boutique_name}
                  />
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <CalendarClock className="h-5 w-5 text-[#7A1F48] dark:text-[#F3B7CE]" />
                Today&apos;s Deliveries ({data.todaysDeliveries.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {data.todaysDeliveries.length === 0 ? (
                <p className="py-4 text-sm text-muted-foreground">
                  No deliveries scheduled for today.
                </p>
              ) : (
                data.todaysDeliveries.map((order) => (
                  <DeliveryOrderCard
                    key={order.id}
                    order={order}
                    updatingId={updatingId}
                    isPending={isPending}
                    onAdvance={handleAdvanceStatus}
                    reminderTemplate={data.settings.msg_reminder_template}
                    boutiqueName={data.settings.boutique_name}
                  />
                ))
              )}
            </CardContent>
          </Card>

          <Card className="col-span-2">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <IndianRupee className="h-5 w-5 text-[#7A1F48] dark:text-[#F3B7CE]" />
                Pending Balances ({data.pendingBalances.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.pendingBalances.length === 0 ? (
                <p className="py-4 text-sm text-muted-foreground">
                  All orders are paid in full.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {data.pendingBalances.map((order) => (
                    <div
                      key={order.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3.5"
                    >
                      <Link href={`/orders/${order.id}`} className="min-w-0">
                        <p className="font-semibold truncate">
                          #{order.order_no} · {order.customer_name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Balance:{" "}
                          <span className="font-semibold text-[#7A1F48] dark:text-[#F3B7CE]">
                            {formatINR(order.balance)}
                          </span>{" "}
                          · Delivery: {formatDateDDMMYYYY(order.delivery_date)}
                        </p>
                      </Link>
                      <a
                        href={buildPaymentReminderUrl(
                          order,
                          data.settings.msg_balance_template,
                          data.settings.boutique_name,
                          data.settings.upi_id
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonVariants({
                          variant: "secondary",
                          size: "sm",
                          className: "min-h-[40px] gap-1.5 shrink-0 font-semibold",
                        })}
                      >
                        <MessageCircle className="h-4 w-4" />
                        WhatsApp reminder
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Jewellery Profit & Low Stock (shared Phone & Desktop) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="rounded-[24px] border-[#D4AF37]/40 bg-[#FFFDF9] dark:bg-[#24111B]">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Gem className="h-5 w-5 text-[#7A1F48] dark:text-[#D4AF37]" />
                Jewellery Profit (This Month)
              </CardTitle>
              <Link
                href="/jewellery"
                className="text-xs font-semibold text-[#7A1F48] dark:text-[#F3B7CE] hover:underline"
              >
                Open
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-[#7A1F48] dark:text-[#D4AF37]">
              {formatINR(data.jewelleryProfitThisMonth)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              From online &amp; shop jewellery sales
            </p>
          </CardContent>
        </Card>

        <Card
          className={`lg:col-span-2 ${
            data.lowStockJewellery.length > 0
              ? "border-[#F59E0B]/40 bg-[#F59E0B]/8"
              : ""
          }`}
        >
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Gem className="h-5 w-5 text-[#B45309] dark:text-[#FCD34D]" />
                Jewellery Low Stock ({data.lowStockJewellery.length})
              </CardTitle>
              <Link
                href="/jewellery"
                className="text-xs font-semibold text-[#7A1F48] dark:text-[#F3B7CE] hover:underline"
              >
                Open Jewellery
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {data.lowStockJewellery.length === 0 ? (
              <p className="py-2 text-sm text-muted-foreground">
                All jewellery items are above low-stock levels.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {data.lowStockJewellery.map((p) => (
                  <Link
                    key={p.id}
                    href="/jewellery"
                    className="flex items-center justify-between rounded-2xl border border-[#F59E0B]/30 bg-card px-3.5 py-2.5 hover:bg-accent/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{p.name}</p>
                      <p className="text-xs capitalize text-muted-foreground">
                        {p.category}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className="ml-2 shrink-0 rounded-full border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#B45309] dark:text-[#FCD34D]"
                    >
                      {p.quantity_in_stock} pcs
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Karigar Dues & Work Not Yet Returned */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="rounded-[24px]">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">Karigar Dues</CardTitle>
              <Link
                href="/more/karigars"
                className="text-xs font-semibold text-[#7A1F48] dark:text-[#F3B7CE] hover:underline"
              >
                Open
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            <p
              className={`text-2xl font-bold ${
                data.karigarSummary.totalDues > 0
                  ? "text-[#EF4444]"
                  : "text-foreground"
              }`}
            >
              {formatINR(data.karigarSummary.totalDues)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Total pending payable to outside workers
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-[24px] lg:col-span-2">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">
                Work Not Yet Returned ({data.karigarSummary.unreturnedJobs.length})
              </CardTitle>
              <Link
                href="/more/karigars"
                className="text-xs font-semibold text-[#7A1F48] dark:text-[#F3B7CE] hover:underline"
              >
                View Karigars
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {data.karigarSummary.unreturnedJobs.length === 0 ? (
              <p className="py-2 text-sm text-muted-foreground">
                No pending karigar work right now.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {data.karigarSummary.unreturnedJobs.map((job) => {
                  const isOverdue =
                    Boolean(job.due_date) && job.due_date! < data.todayIso;
                  return (
                    <Link
                      key={job.id}
                      href={`/more/karigars/${job.karigar_id}`}
                      className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 hover:bg-accent/40 ${
                        isOverdue
                          ? "border-[#EF4444]/40 bg-[#EF4444]/8"
                          : "border-border bg-card"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {job.karigar_name} · {job.work_type_name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {job.order_no ? `#${job.order_no} · ` : ""}
                          Due:{" "}
                          {job.due_date
                            ? formatDateDDMMYYYY(job.due_date)
                            : "Not set"}
                        </p>
                      </div>
                      {isOverdue && (
                        <Badge className="ml-2 shrink-0 rounded-full bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/30">
                          Overdue
                        </Badge>
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
