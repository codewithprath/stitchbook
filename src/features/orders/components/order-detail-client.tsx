"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Calendar,
  Check,
  CheckCircle2,
  Landmark,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Printer,
  Ruler,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDateDDMMYYYY, formatINR } from "@/lib/format";
import { getGarmentLabel } from "@/features/measurements/utils";
import {
  buildWhatsAppDeepLink,
  renderWhatsAppTemplate,
} from "@/features/messaging/templates";
import {
  deleteOrder,
  deletePayment,
  updateOrderNumber,
  updateOrderStatus,
} from "@/features/orders/actions";
import { computeExtraLineTotal } from "@/features/orders/utils/totals";
import { OrderItemPhotos } from "@/features/designs/components/order-item-photos";
import { RecordPaymentDialog } from "@/features/orders/components/record-payment-dialog";
import {
  ORDER_STATUS_PIPELINE,
  getNextStatus,
  getStatusMeta,
} from "@/features/orders/constants";
import type { OrderStatus } from "@/features/customers/types";
import type { OrderDetailData } from "@/features/orders/types";
import { AddKarigarJobDialog } from "@/features/karigars/components/add-karigar-job-dialog";
import type {
  KarigarJobRow,
  KarigarRow,
  KarigarWorkTypeRow,
} from "@/features/karigars/types";
import type { BoutiqueSettings } from "@/features/settings/types";

export function OrderDetailClient({
  order,
  settings,
  karigarContext,
}: {
  order: OrderDetailData;
  settings: BoutiqueSettings;
  karigarContext?: {
    jobs: KarigarJobRow[];
    karigars: KarigarRow[];
    workTypes: KarigarWorkTypeRow[];
  };
}) {
  const router = useRouter();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [karigarJobOpen, setKarigarJobOpen] = useState(false);
  const karigarJobs = karigarContext?.jobs ?? [];
  const karigarCost = karigarJobs.reduce((sum, j) => sum + j.amount, 0);
  const orderProfit = Math.round((order.total_amount - karigarCost) * 100) / 100;
  const [editingOrderNo, setEditingOrderNo] = useState(false);
  const [orderNoDraft, setOrderNoDraft] = useState(String(order.order_no));
  const [orderNoError, setOrderNoError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSaveOrderNo() {
    setOrderNoError(null);
    const num = Number(orderNoDraft);
    if (!Number.isInteger(num) || num < 1) {
      setOrderNoError("Order number must be a positive whole number.");
      return;
    }
    startTransition(async () => {
      const res = await updateOrderNumber(order.id, num);
      if (!res.ok) {
        setOrderNoError(res.error ?? "Could not update order number.");
        return;
      }
      setEditingOrderNo(false);
      router.refresh();
    });
  }

  const nextStatus = getNextStatus(order.status);
  const nextMeta = nextStatus ? getStatusMeta(nextStatus) : null;
  const currentStepIdx = ORDER_STATUS_PIPELINE.findIndex(
    (s) => s.value === order.status
  );

  function handleStatusChange(status: OrderStatus) {
    if (status === order.status || isPending) return;
    setError(null);
    startTransition(async () => {
      const res = await updateOrderStatus(order.id, status);
      if (!res.ok) {
        setError(res.error ?? "Could not update status.");
        return;
      }
      router.refresh();
    });
  }

  function handleCancelOrder() {
    setError(null);
    startTransition(async () => {
      const res = await deleteOrder(order.id);
      if (!res.ok) {
        setError(res.error ?? "Could not cancel order.");
        return;
      }
      setCancelOpen(false);
      router.push("/orders");
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/orders"
            className="inline-flex min-h-[36px] items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            All orders
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            {editingOrderNo ? (
              <div className="space-y-1">
                <div className="flex items-center gap-1.5">
                  <Input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={orderNoDraft}
                    onChange={(e) => {
                      setOrderNoDraft(e.target.value.replace(/\D/g, ""));
                      setOrderNoError(null);
                    }}
                    className="h-10 w-32 rounded-xl text-base font-bold"
                  />
                  <Button
                    type="button"
                    size="icon"
                    disabled={isPending}
                    onClick={handleSaveOrderNo}
                    aria-label="Save order number"
                    className="h-10 w-10 rounded-full bg-[#7A1F48] text-white"
                  >
                    <Check className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => {
                      setEditingOrderNo(false);
                      setOrderNoDraft(String(order.order_no));
                      setOrderNoError(null);
                    }}
                    aria-label="Cancel edit order number"
                    className="h-10 w-10 rounded-full"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                {orderNoError && (
                  <p className="text-xs font-medium text-[#EF4444]">
                    {orderNoError}
                  </p>
                )}
              </div>
            ) : (
              <>
                <h1 className="text-3xl font-semibold tracking-tight text-[#7A1F48] dark:text-[#FFF6EE]">
                  #{order.order_no}
                </h1>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => {
                    setOrderNoDraft(String(order.order_no));
                    setOrderNoError(null);
                    setEditingOrderNo(true);
                  }}
                  aria-label="Edit order number"
                  className="h-9 w-9 rounded-full text-muted-foreground hover:text-foreground"
                >
                  <Pencil className="h-4 w-4" />
                </Button>
              </>
            )}
            {order.is_urgent && (
              <Badge className="rounded-full bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/30 gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[#EF4444]" />
                Urgent
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-sm">
            <Link
              href={`/customers/${order.customer_id}`}
              className="font-semibold text-[#7A1F48] dark:text-[#F3B7CE] hover:underline"
            >
              {order.customer_name}
            </Link>
            {order.customer_phone && (
              <a
                href={`tel:${order.customer_phone}`}
                className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
              >
                <Phone className="h-3.5 w-3.5" />
                {order.customer_phone}
              </a>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/orders/${order.id}/receipt`}
            className={buttonVariants({
              variant: "secondary",
              className: "min-h-[44px] flex-1 sm:flex-initial gap-2 font-semibold",
            })}
          >
            <Printer className="h-4 w-4" />
            View receipt
          </Link>
          <Link
            href={`/orders/${order.id}/edit`}
            className={buttonVariants({
              variant: "outline",
              className: "min-h-[44px] flex-1 sm:flex-initial gap-2",
            })}
          >
            <Pencil className="h-4 w-4" />
            Edit
          </Link>
          <Button
            type="button"
            variant="outline"
            onClick={() => setCancelOpen(true)}
            className="min-h-[44px] flex-1 sm:flex-initial gap-2 text-[#EF4444] hover:text-[#EF4444]"
          >
            <Trash2 className="h-4 w-4" />
            Cancel
          </Button>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-2xl bg-[#EF4444]/10 px-4 py-3 text-sm text-[#EF4444]"
        >
          {error}
        </p>
      )}

      {/* Visual 5-Step Status Pipeline */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Order Stage</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {ORDER_STATUS_PIPELINE.map((stage, idx) => {
              const isCurrent = stage.value === order.status;
              const isCompleted = idx < currentStepIdx;
              return (
                <button
                  key={stage.value}
                  type="button"
                  disabled={isPending}
                  onClick={() => handleStatusChange(stage.value)}
                  className={`flex min-h-[46px] items-center justify-center gap-2 rounded-full border px-3 text-xs font-semibold transition-all ${
                    isCurrent
                      ? `${stage.badgeClass} ring-2 ring-[#7A1F48] ring-offset-1`
                      : isCompleted
                        ? "border-[#D4AF37]/50 bg-[#FFF5DF]/60 text-foreground dark:bg-[#2E1522]"
                        : "border-border bg-card text-muted-foreground hover:bg-muted"
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${stage.dotClass}`} />
                  <span>{stage.label}</span>
                </button>
              );
            })}
          </div>

          {nextStatus && nextMeta && (
            <Button
              type="button"
              disabled={isPending}
              onClick={() => handleStatusChange(nextStatus)}
              className="w-full min-h-[52px] gap-2 text-base"
            >
              <span>Move to {nextMeta.label}</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          )}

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
                  "w-full min-h-[48px] gap-2 border-[#22C55E]/40 bg-[#22C55E]/10 text-[#15803D] dark:text-[#86EFAC]",
              })}
            >
              <MessageCircle className="h-4 w-4" />
              Send ready message
            </a>
          )}

          {order.delivery_date && order.status !== "delivered" && (
            <a
              href={buildWhatsAppDeepLink(
                order.customer_phone,
                renderWhatsAppTemplate(settings.msg_reminder_template, {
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
                className: "w-full min-h-[44px] gap-2 bg-card",
              })}
            >
              <MessageCircle className="h-4 w-4 text-[#22C55E]" />
              Send delivery reminder
            </a>
          )}
        </CardContent>
      </Card>

      {/* Dates */}
      <div className="grid grid-cols-2 gap-3">
        <Card className="p-4">
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Calendar className="h-3.5 w-3.5" />
            Order Date
          </p>
          <p className="mt-1 font-semibold">
            {formatDateDDMMYYYY(order.order_date)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Calendar className="h-3.5 w-3.5" />
            Delivery Date
          </p>
          <p className="mt-1 font-semibold text-[#7A1F48] dark:text-[#F3B7CE]">
            {formatDateDDMMYYYY(order.delivery_date)}
          </p>
        </Card>
      </div>

      {/* Garment Items */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold">
          Garments ({order.items.length})
        </h2>
        {order.items.map((item) => (
          <Card key={item.id}>
            <CardContent className="pt-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-foreground">
                    {getGarmentLabel(item.garment_type)}
                  </p>
                  {item.description && (
                    <p className="text-sm text-muted-foreground">
                      {item.description}
                    </p>
                  )}
                </div>
                <span className="font-bold text-foreground">
                  {formatINR(item.price)}
                </span>
              </div>

              {item.design_note && (
                <p className="rounded-2xl border border-[#D4AF37]/30 bg-[#FFF5DF]/70 dark:bg-[#2E1522] px-3.5 py-2 text-sm text-foreground">
                  {item.design_note}
                </p>
              )}

              {item.measurement_set && (
                <Link
                  href={`/customers/${order.customer_id}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#B84C74]/30 bg-[#F9E8EE] dark:bg-[#361928] px-3 py-1 text-xs font-semibold text-[#7A1F48] dark:text-[#F3B7CE]"
                >
                  <Ruler className="h-3.5 w-3.5" />
                  {getGarmentLabel(item.measurement_set.garment_type)} (
                  {formatDateDDMMYYYY(item.measurement_set.measured_on)} ·{" "}
                  {item.measurement_set.unit})
                </Link>
              )}

              <OrderItemPhotos
                orderId={order.id}
                orderItemId={item.id}
                photos={item.photos}
              />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Extras (only shown when present) */}
      {order.extras.length > 0 && (
        <Card className="p-4 space-y-2.5">
          <CardTitle className="text-base">
            Extras ({order.extras.length})
          </CardTitle>
          <div className="divide-y divide-border">
            {order.extras.map((ext) => (
              <div
                key={ext.id}
                className="flex items-center justify-between gap-2 py-2 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-semibold">{ext.name}</p>
                  {ext.quantity !== 1 && (
                    <p className="text-xs text-muted-foreground">
                      {ext.quantity} × {formatINR(ext.unit_price)}
                    </p>
                  )}
                </div>
                <span className="font-semibold shrink-0">
                  {formatINR(computeExtraLineTotal(ext.quantity, ext.unit_price))}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Payment Summary */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Payment Summary</CardTitle>
            <div className="flex items-center gap-2">
              <Link
                href={`/orders/${order.id}/receipt`}
                className={buttonVariants({
                  variant: "secondary",
                  size: "sm",
                  className: "gap-1.5 font-semibold",
                })}
              >
                <Printer className="h-3.5 w-3.5" />
                View receipt
              </Link>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setPaymentOpen(true)}
                className="gap-1.5 font-semibold"
              >
                <Plus className="h-3.5 w-3.5" />
                Add payment
              </Button>
            </div>
          </div>
          {order.balance > 0 && (
            <a
              href={buildWhatsAppDeepLink(
                order.customer_phone,
                renderWhatsAppTemplate(settings.msg_balance_template, {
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
                size: "sm",
                className:
                  "mt-2 w-fit gap-1.5 border-[#22C55E]/40 bg-[#22C55E]/10 text-[#15803D] dark:text-[#86EFAC]",
              })}
            >
              <MessageCircle className="h-4 w-4" />
              Send balance reminder
            </a>
          )}
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span>{formatINR(order.subtotal)}</span>
            </div>
            {order.discount > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Discount</span>
                <span className="text-[#22C55E]">
                  -{formatINR(order.discount)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between border-t border-border pt-2 font-semibold">
              <span>Total</span>
              <span>{formatINR(order.total_amount)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Paid</span>
              <span className="text-[#22C55E] font-semibold">
                {formatINR(order.paid_amount)}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-border pt-2 text-base font-bold">
              <span>Balance Due</span>
              <span
                className={
                  order.balance > 0
                    ? "text-[#7A1F48] dark:text-[#F3B7CE]"
                    : "text-[#22C55E]"
                }
              >
                {formatINR(order.balance)}
              </span>
            </div>
            {order.paid_date && order.balance === 0 && (
              <p className="flex items-center gap-1.5 pt-1 text-xs font-medium text-[#22C55E]">
                <CheckCircle2 className="h-4 w-4" />
                Paid in full on {formatDateDDMMYYYY(order.paid_date)}
              </p>
            )}
          </div>

          {order.payments.length > 0 && (
            <div className="border-t border-border pt-3 space-y-2">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Payment History
              </p>
              <div className="space-y-1.5">
                {order.payments.map((p) => {
                  const ModeIcon =
                    p.mode === "upi"
                      ? Smartphone
                      : p.mode === "bank"
                        ? Landmark
                        : Banknote;
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-2xl bg-muted/60 px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F9E8EE] dark:bg-[#361928] text-[#7A1F48] dark:text-[#F3B7CE]">
                          <ModeIcon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold">
                              {formatINR(p.amount)}
                            </span>
                            <Badge
                              variant="outline"
                              className="rounded-full uppercase text-[11px]"
                            >
                              {p.mode}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {formatDateDDMMYYYY(p.paid_on)}
                            {p.note ? ` · ${p.note}` : ""}
                          </p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        disabled={isPending}
                        aria-label="Delete payment"
                        onClick={() =>
                          startTransition(async () => {
                            await deletePayment(p.id, order.id);
                            router.refresh();
                          })
                        }
                        className="text-muted-foreground hover:text-[#EF4444]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <RecordPaymentDialog
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
        orderId={order.id}
        orderNo={order.order_no}
        balanceDue={order.balance}
      />

      {/* Owner-only Karigar Work & Profit Card (NEVER shown on receipt) */}
      {karigarContext && (
        <Card className="rounded-[24px] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">
                Karigar Work (Owner Only)
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Order total {formatINR(order.total_amount)} − Karigar cost{" "}
                {formatINR(karigarCost)} ={" "}
                <strong className="text-[#7A1F48] dark:text-[#D4AF37]">
                  Profit {formatINR(orderProfit)}
                </strong>
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={karigarContext.karigars.length === 0}
              onClick={() => setKarigarJobOpen(true)}
              className="min-h-[44px] rounded-full border-[#D4AF37] px-4 text-xs font-semibold"
            >
              <Plus className="mr-1 h-4 w-4" />
              Add karigar job
            </Button>
          </div>

          {karigarJobs.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              {karigarContext.karigars.length === 0
                ? "Add a karigar under More → Karigars to assign outside work."
                : "No outside karigar jobs linked to this order yet."}
            </p>
          ) : (
            <div className="divide-y divide-border">
              {karigarJobs.map((j) => (
                <div
                  key={j.id}
                  className="flex items-center justify-between gap-2 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/more/karigars/${j.karigar_id}`}
                        className="font-semibold text-[#7A1F48] hover:underline dark:text-[#F3B7CE]"
                      >
                        {j.karigar_name}
                      </Link>
                      <Badge
                        variant="secondary"
                        className="rounded-full text-xs capitalize"
                      >
                        {j.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {j.work_type_name} · Qty {j.quantity} × {formatINR(j.rate)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-semibold">{formatINR(j.amount)}</p>
                    {j.balance > 0 && (
                      <p className="text-xs text-[#EF4444]">
                        Due {formatINR(j.balance)}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <AddKarigarJobDialog
            open={karigarJobOpen}
            onOpenChange={setKarigarJobOpen}
            karigars={karigarContext.karigars}
            workTypes={karigarContext.workTypes}
            defaultOrderId={order.id}
            orderItems={order.items.map((it) => ({
              id: it.id,
              label: `${getGarmentLabel(it.garment_type)}${
                it.description ? ` — ${it.description}` : ""
              }`,
            }))}
          />
        </Card>
      )}

      {/* Cancel Order Confirmation */}
      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent className="sm:max-w-md rounded-[24px]">
          <DialogHeader>
            <DialogTitle>Cancel Order #{order.order_no}?</DialogTitle>
            <DialogDescription>
              This will permanently delete this order and its items. This action
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setCancelOpen(false)}
            >
              Keep order
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isPending}
              onClick={handleCancelOrder}
            >
              {isPending ? "Cancelling..." : "Cancel order"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
