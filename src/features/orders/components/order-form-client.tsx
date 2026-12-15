"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Flame,
  Pencil,
  Plus,
  Ruler,
  Search,
  Trash2,
  UserPlus,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDateDDMMYYYY, formatINR } from "@/lib/format";
import { createCustomer } from "@/features/customers/actions";
import { getNearestLighterDates } from "@/features/calendar/utils";
import { getGarmentLabel } from "@/features/measurements/utils";
import type { GarmentTypeRecord } from "@/features/measurements/types";
import {
  checkOrderNumberAvailability,
  createOrder,
  getCustomerMeasurementOptions,
  updateOrder,
} from "@/features/orders/actions";
import {
  computeExtraLineTotal,
  computeOrderTotals,
} from "@/features/orders/utils/totals";
import type { CustomerRow } from "@/features/customers/types";
import type {
  CustomerMeasurementOption,
  OrderDetailData,
} from "@/features/orders/types";
import type { FestivalDate } from "@/features/settings/types";

type DraftItem = {
  key: string;
  garmentType: string;
  description: string;
  designNote: string;
  price: string;
  measurementSetId: string;
};

type DraftExtra = {
  key: string;
  name: string;
  quantity: string;
  unitPrice: string;
};

type RecentExtraSuggestion = {
  name: string;
  unitPrice: number;
};

const QUICK_PICK_EXTRAS = [
  "Lining",
  "Latkan",
  "Hooks and eyes",
  "Buttons",
  "Piping",
  "Other",
] as const;

const RECENT_EXTRAS_KEY = "stitchbook_recent_extras";

function loadRecentExtras(): RecentExtraSuggestion[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_EXTRAS_KEY);
    const parsed = raw ? (JSON.parse(raw) as RecentExtraSuggestion[]) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 8) : [];
  } catch {
    return [];
  }
}

function rememberRecentExtra(name: string, unitPrice: number) {
  if (typeof window === "undefined") return;
  try {
    const current = loadRecentExtras().filter(
      (r) => r.name.toLowerCase() !== name.trim().toLowerCase()
    );
    const updated = [{ name: name.trim(), unitPrice }, ...current].slice(0, 8);
    window.localStorage.setItem(RECENT_EXTRAS_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage errors
  }
}

type OrderFormClientProps = {
  customers: CustomerRow[];
  garmentTypes: GarmentTypeRecord[];
  nextOrderNo?: number;
  initialCustomerId?: string;
  initialDeliveryDate?: string;
  existingOrder?: OrderDetailData;
  deliveryLoadMap?: Record<string, number>;
  maxOrdersPerDay?: number;
  festivalDates?: FestivalDate[];
};

const WIZARD_STEPS = [
  { step: 1, label: "Customer" },
  { step: 2, label: "Dates" },
  { step: 3, label: "Garments" },
  { step: 4, label: "Payment" },
  { step: 5, label: "Review" },
] as const;

function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function findLatestSetId(
  options: CustomerMeasurementOption[],
  garmentType: string
): string {
  const match = options.find((o) => o.garment_type === garmentType);
  return match?.id ?? "";
}

export function OrderFormClient({
  customers: initialCustomers,
  garmentTypes,
  nextOrderNo = 1001,
  initialCustomerId,
  initialDeliveryDate,
  existingOrder,
  deliveryLoadMap = {},
  maxOrdersPerDay = 5,
  festivalDates = [],
}: OrderFormClientProps) {
  const router = useRouter();
  const isEdit = Boolean(existingOrder);

  const [step, setStep] = useState<number>(() =>
    existingOrder ? 3 : initialCustomerId ? 2 : 1
  );

  const [customers, setCustomers] = useState<CustomerRow[]>(initialCustomers);
  const [customerId, setCustomerId] = useState<string>(
    existingOrder?.customer_id ?? initialCustomerId ?? ""
  );
  const [customerQuery, setCustomerQuery] = useState("");
  const [showInlineAdd, setShowInlineAdd] = useState(false);
  const [inlineName, setInlineName] = useState("");
  const [inlinePhone, setInlinePhone] = useState("");
  const [inlineError, setInlineError] = useState<string | null>(null);

  const [measurementOptions, setMeasurementOptions] = useState<
    CustomerMeasurementOption[]
  >([]);

  const [orderNo, setOrderNo] = useState(
    String(existingOrder?.order_no ?? nextOrderNo)
  );
  const [orderNoError, setOrderNoError] = useState<string | null>(null);

  const [orderDate, setOrderDate] = useState(
    existingOrder?.order_date ?? todayISO()
  );
  const [deliveryDate, setDeliveryDate] = useState(
    existingOrder?.delivery_date ?? initialDeliveryDate ?? ""
  );
  const [dismissedWarningDate, setDismissedWarningDate] = useState<string | null>(
    null
  );
  const [isUrgent, setIsUrgent] = useState(existingOrder?.is_urgent ?? false);
  const [discountType, setDiscountType] = useState<"amount" | "percent">(
    "amount"
  );
  const [discount, setDiscount] = useState(
    existingOrder ? String(existingOrder.discount || 0) : "0"
  );
  const [advanceAmount, setAdvanceAmount] = useState("");
  const [advanceMode, setAdvanceMode] = useState<"cash" | "upi" | "bank">(
    "cash"
  );
  const [advanceDate, setAdvanceDate] = useState(todayISO());
  const [advanceNote, setAdvanceNote] = useState("");

  const [items, setItems] = useState<DraftItem[]>(() => {
    if (existingOrder && existingOrder.items.length > 0) {
      return existingOrder.items.map((item, idx) => ({
        key: item.id || `item-${idx}`,
        garmentType: item.garment_type,
        description: item.description ?? "",
        designNote: item.design_note ?? "",
        price: String(item.price),
        measurementSetId: item.measurement_set_id ?? "",
      }));
    }
    return [
      {
        key: "item-0",
        garmentType: "blouse",
        description: "",
        designNote: "",
        price: "",
        measurementSetId: "",
      },
    ];
  });

  const [extras, setExtras] = useState<DraftExtra[]>(() => {
    if (existingOrder && existingOrder.extras.length > 0) {
      return existingOrder.extras.map((e) => ({
        key: e.id,
        name: e.name,
        quantity: String(e.quantity),
        unitPrice: String(e.unit_price),
      }));
    }
    return [];
  });
  const [extraDialogOpen, setExtraDialogOpen] = useState(false);
  const [editingExtraKey, setEditingExtraKey] = useState<string | null>(null);
  const [extraName, setExtraName] = useState("");
  const [extraQty, setExtraQty] = useState("1");
  const [extraPrice, setExtraPrice] = useState("");
  const [recentExtras, setRecentExtras] = useState<RecentExtraSuggestion[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function openAddExtra() {
    setRecentExtras(loadRecentExtras());
    setEditingExtraKey(null);
    setExtraName("");
    setExtraQty("1");
    setExtraPrice("");
    setExtraDialogOpen(true);
  }

  function openEditExtra(extra: DraftExtra) {
    setRecentExtras(loadRecentExtras());
    setEditingExtraKey(extra.key);
    setExtraName(extra.name);
    setExtraQty(extra.quantity);
    setExtraPrice(extra.unitPrice);
    setExtraDialogOpen(true);
  }

  function handleSaveExtra() {
    const trimmedName = extraName.trim();
    const qty = Number(extraQty || 1);
    const price = Number(extraPrice || 0);
    if (!trimmedName || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(price) || price < 0) {
      return;
    }

    rememberRecentExtra(trimmedName, price);

    if (editingExtraKey) {
      setExtras((prev) =>
        prev.map((e) =>
          e.key === editingExtraKey
            ? { ...e, name: trimmedName, quantity: String(qty), unitPrice: String(price) }
            : e
        )
      );
    } else {
      setExtras((prev) => [
        ...prev,
        {
          key: `extra-${Date.now()}`,
          name: trimmedName,
          quantity: String(qty),
          unitPrice: String(price),
        },
      ]);
    }
    setExtraDialogOpen(false);
  }

  useEffect(() => {
    if (!customerId) return;
    let cancelled = false;
    getCustomerMeasurementOptions(customerId).then((opts) => {
      if (cancelled) return;
      setMeasurementOptions(opts);
      if (!isEdit) {
        setItems((prev) =>
          prev.map((item) => ({
            ...item,
            measurementSetId:
              item.measurementSetId || findLatestSetId(opts, item.garmentType),
          }))
        );
      }
    });
    return () => {
      cancelled = true;
    };
  }, [customerId, isEdit]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === customerId) ?? null,
    [customers, customerId]
  );

  const filteredCustomers = useMemo(() => {
    const q = customerQuery.trim().toLowerCase();
    if (!q) return customers.slice(0, 8);
    const digits = q.replace(/\D/g, "");
    return customers
      .filter((c) => {
        const nameMatch = c.name.toLowerCase().includes(q);
        const phoneMatch = digits
          ? (c.phone ?? "").includes(digits)
          : (c.phone ?? "").includes(q);
        return nameMatch || phoneMatch;
      })
      .slice(0, 8);
  }, [customers, customerQuery]);

  const subtotal = useMemo(
    () =>
      computeOrderTotals({
        items: items.map((i) => ({ price: Number(i.price) || 0 })),
        extras: extras.map((e) => ({
          quantity: Number(e.quantity) || 0,
          unit_price: Number(e.unitPrice) || 0,
        })),
      }).subtotal,
    [items, extras]
  );

  const discountNum = useMemo(() => {
    const raw = Number(discount);
    if (!Number.isFinite(raw) || raw <= 0) return 0;
    if (discountType === "percent") {
      const pct = Math.min(100, raw);
      return Math.round(((subtotal * pct) / 100) * 100) / 100;
    }
    return raw;
  }, [discount, discountType, subtotal]);

  const total = Math.max(0, subtotal - discountNum);

  const deliveryWarning = useMemo(() => {
    if (!deliveryDate || dismissedWarningDate === deliveryDate) return null;
    const rawLoad = deliveryLoadMap[deliveryDate] ?? 0;
    const effectiveLoad =
      existingOrder?.delivery_date === deliveryDate
        ? Math.max(0, rawLoad - 1)
        : rawLoad;
    const festival = festivalDates.find((f) => f.date === deliveryDate);
    const isHeavy = effectiveLoad >= maxOrdersPerDay;

    if (!isHeavy && !festival) return null;

    const suggestions = getNearestLighterDates(
      deliveryDate,
      deliveryLoadMap,
      maxOrdersPerDay,
      festivalDates,
      3
    );

    return {
      effectiveLoad,
      isHeavy,
      festivalName: festival?.name ?? null,
      suggestions,
    };
  }, [
    deliveryDate,
    dismissedWarningDate,
    deliveryLoadMap,
    existingOrder?.delivery_date,
    festivalDates,
    maxOrdersPerDay,
  ]);

  function handleInlineCreateCustomer() {
    setInlineError(null);
    startTransition(async () => {
      const res = await createCustomer({
        name: inlineName,
        phone: inlinePhone,
      });
      if (!res.ok || !res.id) {
        setInlineError(res.error ?? "Could not add customer");
        return;
      }
      const newCustomer: CustomerRow = {
        id: res.id,
        name: inlineName.trim(),
        phone: inlinePhone.replace(/\D/g, "").slice(-10),
        address: null,
        notes: null,
        created_at: new Date().toISOString(),
      };
      setCustomers((prev) => [newCustomer, ...prev]);
      setCustomerId(newCustomer.id);
      setShowInlineAdd(false);
      setInlineName("");
      setInlinePhone("");
    });
  }

  function addGarment() {
    const defaultType = "blouse";
    setItems((prev) => [
      ...prev,
      {
        key: `item-${Date.now()}`,
        garmentType: defaultType,
        description: "",
        designNote: "",
        price: "",
        measurementSetId: findLatestSetId(measurementOptions, defaultType),
      },
    ]);
  }

  function removeGarment(key: string) {
    setItems((prev) => prev.filter((i) => i.key !== key));
  }

  function updateItem(key: string, patch: Partial<DraftItem>) {
    setItems((prev) =>
      prev.map((item) => {
        if (item.key !== key) return item;
        const next = { ...item, ...patch };
        if (patch.garmentType && patch.garmentType !== item.garmentType) {
          next.measurementSetId = findLatestSetId(
            measurementOptions,
            patch.garmentType
          );
        }
        return next;
      })
    );
  }

  function handleNextStep() {
    setError(null);
    if (step === 1 && !customerId) {
      setError("Please select or add a customer first.");
      return;
    }
    if (step === 3) {
      if (
        items.some((i) => !Number.isFinite(Number(i.price || 0)) || Number(i.price || 0) < 0)
      ) {
        setError("Enter valid non-negative prices for all garments.");
        return;
      }
    }
    setStep((s) => Math.min(5, s + 1));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!customerId) {
      setError("Please select or add a customer.");
      setStep(1);
      return;
    }

    const parsedOrderNo = Number(orderNo);
    if (!Number.isInteger(parsedOrderNo) || parsedOrderNo < 1) {
      setOrderNoError("Order number must be a positive whole number.");
      setError("Enter a valid Order / Receipt No.");
      return;
    }

    const parsedItems = items.map((item) => ({
      garmentType: item.garmentType,
      description: item.description.trim() || undefined,
      designNote: item.designNote.trim() || undefined,
      price: Number(item.price || 0),
      measurementSetId: item.measurementSetId || null,
    }));

    if (parsedItems.some((i) => !Number.isFinite(i.price) || i.price < 0)) {
      setError("Enter valid non-negative prices for all garments.");
      setStep(3);
      return;
    }

    const adv = Number(advanceAmount);
    if (advanceAmount.trim() && (!Number.isFinite(adv) || adv < 0)) {
      setError("Enter a valid advance payment amount.");
      setStep(4);
      return;
    }

    startTransition(async () => {
      const payload = {
        orderNo: parsedOrderNo,
        customerId,
        orderDate,
        deliveryDate: deliveryDate || null,
        isUrgent,
        discount: discountNum,
        items: parsedItems,
        extras: extras.map((e) => ({
          name: e.name.trim(),
          quantity: Number(e.quantity || 1),
          unitPrice: Number(e.unitPrice || 0),
        })),
        ...(!isEdit && adv > 0
          ? {
              advancePayment: {
                amount: adv,
                mode: advanceMode,
                paidOn: advanceDate,
                note: advanceNote.trim() || "Advance",
              },
            }
          : {}),
      };

      const res =
        isEdit && existingOrder
          ? await updateOrder(existingOrder.id, payload)
          : await createOrder(payload);

      if (!res.ok || !res.id) {
        setError(res.error ?? "Could not save order.");
        return;
      }

      router.push(`/orders/${res.id}`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-1">
        <Link
          href={existingOrder ? `/orders/${existingOrder.id}` : "/orders"}
          className="inline-flex min-h-[36px] items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {existingOrder ? `Back to #${existingOrder.order_no}` : "All orders"}
        </Link>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
          {existingOrder
            ? `Edit Order #${existingOrder.order_no}`
            : "New Order"}
        </h1>
      </div>

      {/* Order / Receipt No. at top */}
      <Card className="p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Label htmlFor="order-no-input" className="text-sm font-semibold">
              Order / Receipt No. *
            </Label>
            <p className="text-xs text-muted-foreground">
              Matches your paper slip number
            </p>
          </div>
          <div className="flex flex-col items-start sm:items-end gap-1">
            <div className="relative flex items-center">
              <span className="pointer-events-none absolute left-3.5 text-sm font-bold text-[#7A1F48] dark:text-[#F3B7CE]">
                #
              </span>
              <Input
                id="order-no-input"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={orderNo}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, "");
                  setOrderNo(digits);
                  setOrderNoError(null);
                }}
                onBlur={async () => {
                  const num = Number(orderNo);
                  if (!Number.isInteger(num) || num < 1) {
                    setOrderNoError("Enter a positive whole number.");
                    return;
                  }
                  const res = await checkOrderNumberAvailability(
                    num,
                    existingOrder?.id
                  );
                  setOrderNoError(res.available ? null : res.error ?? null);
                }}
                required
                className={`min-h-[46px] w-40 pl-8 text-base font-bold rounded-2xl ${
                  orderNoError ? "border-[#EF4444] bg-[#EF4444]/5" : ""
                }`}
              />
            </div>
            {orderNoError && (
              <p role="alert" className="text-xs font-medium text-[#EF4444]">
                {orderNoError}
              </p>
            )}
          </div>
        </div>
      </Card>

      {/* Plum & Gold Step Progress Indicator */}
      <Card className="p-4 space-y-3">
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="text-[#7A1F48] dark:text-[#F3B7CE]">
            Step {step} of 5 · {WIZARD_STEPS[step - 1].label}
          </span>
          <span className="text-[#D4AF37]">
            {Math.round((step / 5) * 100)}%
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {WIZARD_STEPS.map((s) => {
            const done = s.step < step;
            const current = s.step === step;
            return (
              <button
                key={s.step}
                type="button"
                onClick={() => {
                  if (s.step <= step || customerId) setStep(s.step);
                }}
                className="group flex flex-col items-center gap-1"
              >
                <span
                  className={`h-2 w-full rounded-full transition-colors ${
                    current
                      ? "bg-[#7A1F48]"
                      : done
                        ? "bg-[#D4AF37]"
                        : "bg-muted"
                  }`}
                />
                <span
                  className={`text-[11px] font-medium ${
                    current
                      ? "text-[#7A1F48] dark:text-[#F3B7CE]"
                      : "text-muted-foreground"
                  }`}
                >
                  {s.label}
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      {/* STEP 1: Customer */}
      {step === 1 && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">Choose Customer</CardTitle>
              {!isEdit && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowInlineAdd((v) => !v)}
                  className="gap-1.5"
                >
                  <UserPlus className="h-4 w-4" />
                  {showInlineAdd ? "Pick existing" : "Add new"}
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {showInlineAdd ? (
              <div className="space-y-3 rounded-2xl border border-border bg-muted/40 p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="inline-name">Name *</Label>
                    <Input
                      id="inline-name"
                      placeholder="Customer name"
                      value={inlineName}
                      onChange={(e) => setInlineName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="inline-phone">10-digit Phone *</Label>
                    <Input
                      id="inline-phone"
                      type="tel"
                      inputMode="numeric"
                      placeholder="9876543210"
                      value={inlinePhone}
                      onChange={(e) => setInlinePhone(e.target.value)}
                    />
                  </div>
                </div>
                {inlineError && (
                  <p className="text-sm text-[#EF4444]">{inlineError}</p>
                )}
                <Button
                  type="button"
                  disabled={isPending}
                  onClick={handleInlineCreateCustomer}
                >
                  Save &amp; Select Customer
                </Button>
              </div>
            ) : selectedCustomer ? (
              <div className="flex items-center justify-between rounded-2xl border-2 border-[#D4AF37] bg-[#FFF5DF]/70 dark:bg-[#2E1522] px-4 py-3">
                <div>
                  <p className="font-semibold text-foreground">
                    {selectedCustomer.name}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {selectedCustomer.phone ?? "No phone"}
                  </p>
                </div>
                {!isEdit && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setCustomerId("");
                      setMeasurementOptions([]);
                    }}
                  >
                    Change
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="relative flex items-center">
                  <Input
                    type="search"
                    value={customerQuery}
                    onChange={(e) => setCustomerQuery(e.target.value)}
                    placeholder="Search customer by name or phone..."
                    className="rounded-full pl-4 pr-12"
                  />
                  <span className="pointer-events-none absolute right-1.5 flex h-9 w-9 items-center justify-center rounded-full bg-[#D4AF37] text-[#2A1620]">
                    <Search className="h-4 w-4" />
                  </span>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {filteredCustomers.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCustomerId(c.id)}
                      className="flex min-h-[52px] items-center justify-between rounded-2xl border border-border bg-card px-4 py-2 text-left hover:border-[#7A1F48] hover:bg-accent/40"
                    >
                      <span className="font-semibold truncate">{c.name}</span>
                      <span className="ml-2 text-xs text-muted-foreground shrink-0">
                        {c.phone}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* STEP 2: Dates */}
      {step === 2 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Order &amp; Delivery Dates</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="order-date">Order date</Label>
                <Input
                  id="order-date"
                  type="date"
                  value={orderDate}
                  onChange={(e) => setOrderDate(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="delivery-date">Delivery date</Label>
                <Input
                  id="delivery-date"
                  type="date"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                />
              </div>
            </div>

            {deliveryWarning && (
              <div className="rounded-2xl border-2 border-[#F59E0B] bg-[#F59E0B]/10 p-4 text-sm space-y-3">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309] dark:text-[#FCD34D]" />
                  <p className="font-semibold text-foreground">
                    {deliveryWarning.effectiveLoad}{" "}
                    {deliveryWarning.effectiveLoad === 1
                      ? "delivery"
                      : "deliveries"}{" "}
                    already on {formatDateDDMMYYYY(deliveryDate)}
                    {deliveryWarning.festivalName
                      ? ` (${deliveryWarning.festivalName})`
                      : ""}
                  </p>
                </div>

                {deliveryWarning.suggestions.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs text-muted-foreground">
                      Suggested lighter dates:
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {deliveryWarning.suggestions.map((s) => (
                        <button
                          key={s.date}
                          type="button"
                          onClick={() => setDeliveryDate(s.date)}
                          className="min-h-[38px] rounded-full border border-[#D4AF37] bg-card px-3.5 text-xs font-semibold hover:bg-accent"
                        >
                          {formatDateDDMMYYYY(s.date).slice(0, 5)}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setDismissedWarningDate(deliveryDate)}
                        className="min-h-[38px] px-3 text-xs font-semibold text-[#7A1F48] dark:text-[#F3B7CE] hover:underline"
                      >
                        Keep this date
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* STEP 3: Garments */}
      {step === 3 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">
              Garments ({items.length})
            </h2>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={addGarment}
              className="gap-1.5 font-semibold"
            >
              <Plus className="h-4 w-4" />
              Add another garment
            </Button>
          </div>

          {items.map((item, idx) => {
            const matchingSets = measurementOptions.filter(
              (m) => m.garment_type === item.garmentType
            );

            return (
              <Card key={item.key}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">
                      Garment #{idx + 1}
                    </CardTitle>
                    {items.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeGarment(item.key)}
                        className="text-[#EF4444]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Garment type</Label>
                      <select
                        value={item.garmentType}
                        onChange={(e) =>
                          updateItem(item.key, { garmentType: e.target.value })
                        }
                        className="flex min-h-[46px] w-full rounded-2xl border border-input bg-[#FFF9F4] dark:bg-[#2E1522] px-3.5 py-2 text-base"
                      >
                        {garmentTypes
                          .filter(
                            (g) => g.is_active || g.key === item.garmentType
                          )
                          .map((g) => (
                            <option key={g.key} value={g.key}>
                              {g.label}
                            </option>
                          ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <Label>Price (₹) *</Label>
                      <Input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="0"
                        placeholder="e.g. 650"
                        value={item.price}
                        onChange={(e) =>
                          updateItem(item.key, { price: e.target.value })
                        }
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Description</Label>
                    <Input
                      placeholder="e.g. Red silk blouse"
                      value={item.description}
                      onChange={(e) =>
                        updateItem(item.key, { description: e.target.value })
                      }
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label>Design note</Label>
                    <Textarea
                      placeholder="e.g. U neck front & back, piping, pad"
                      value={item.designNote}
                      onChange={(e) =>
                        updateItem(item.key, { designNote: e.target.value })
                      }
                      rows={2}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="flex items-center gap-1.5">
                      <Ruler className="h-3.5 w-3.5 text-[#B84C74]" />
                      Linked measurement set
                    </Label>
                    <select
                      value={item.measurementSetId}
                      onChange={(e) =>
                        updateItem(item.key, {
                          measurementSetId: e.target.value,
                        })
                      }
                      className="flex min-h-[46px] w-full rounded-2xl border border-input bg-[#FFF9F4] dark:bg-[#2E1522] px-3.5 py-2 text-base"
                    >
                      <option value="">No measurement linked</option>
                      {matchingSets.map((ms) => (
                        <option key={ms.id} value={ms.id}>
                          {getGarmentLabel(ms.garment_type, garmentTypes)} —{" "}
                          {formatDateDDMMYYYY(ms.measured_on)} ({ms.unit})
                        </option>
                      ))}
                    </select>
                  </div>
                </CardContent>
              </Card>
            );
          })}

          {/* Optional Extras Section (starts empty; shows only + Add item) */}
          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold">Extras (optional)</h2>
                {extras.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    Lining, latkan, hooks, buttons, piping
                  </p>
                )}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={openAddExtra}
                className="min-h-[44px] rounded-full border-[#D4AF37] px-4 text-xs font-semibold text-[#8C6A08] dark:text-[#F4D984]"
              >
                <Plus className="mr-1 h-4 w-4" />
                Add item
              </Button>
            </div>

            {extras.length > 0 && (
              <div className="divide-y divide-border">
                {extras.map((ext) => {
                  const lineTotal = computeExtraLineTotal(
                    Number(ext.quantity || 1),
                    Number(ext.unitPrice || 0)
                  );
                  return (
                    <div
                      key={ext.key}
                      className="flex items-center justify-between gap-2 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{ext.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {ext.quantity} × {formatINR(Number(ext.unitPrice || 0))}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="font-semibold mr-1">
                          {formatINR(lineTotal)}
                        </span>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => openEditExtra(ext)}
                          aria-label={`Edit ${ext.name}`}
                          className="h-9 w-9 rounded-full"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() =>
                            setExtras((prev) =>
                              prev.filter((row) => row.key !== ext.key)
                            )
                          }
                          aria-label={`Remove ${ext.name}`}
                          className="h-9 w-9 rounded-full text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Add / Edit Extra Item Bottom Sheet */}
          <Dialog open={extraDialogOpen} onOpenChange={setExtraDialogOpen}>
            <DialogContent className="sm:max-w-md rounded-[24px]">
              <DialogHeader>
                <DialogTitle className="font-serif text-lg">
                  {editingExtraKey ? "Edit Extra Item" : "Add Extra Item"}
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-1">
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PICK_EXTRAS.map((label) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setExtraName(label === "Other" ? "" : label)}
                      className={`min-h-[38px] rounded-full border px-3.5 text-xs font-semibold transition ${
                        extraName === label
                          ? "border-[#7A1F48] bg-[#7A1F48] text-white"
                          : "border-border bg-card text-foreground hover:border-[#B84C74]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {recentExtras.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Recent suggestions
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {recentExtras.map((rec) => (
                        <button
                          key={rec.name}
                          type="button"
                          onClick={() => {
                            setExtraName(rec.name);
                            setExtraPrice(String(rec.unitPrice));
                          }}
                          className="min-h-[34px] rounded-full border border-[#D4AF37]/50 bg-[#FFFDF9] px-3 text-xs font-medium text-foreground dark:bg-[#24111B]"
                        >
                          {rec.name} · {formatINR(rec.unitPrice)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="extra-name">Item Name *</Label>
                  <Input
                    id="extra-name"
                    placeholder="e.g. Cotton Lining, Tassels"
                    value={extraName}
                    onChange={(e) => setExtraName(e.target.value)}
                    className="min-h-[48px]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="extra-qty">Quantity</Label>
                    <Input
                      id="extra-qty"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min="0.01"
                      value={extraQty}
                      onChange={(e) => setExtraQty(e.target.value)}
                      className="min-h-[48px]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="extra-price">Price / unit (₹) *</Label>
                    <Input
                      id="extra-price"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min="0"
                      placeholder="e.g. 150"
                      value={extraPrice}
                      onChange={(e) => setExtraPrice(e.target.value)}
                      className="min-h-[48px]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-2xl bg-muted/50 px-3.5 py-2.5 text-sm">
                  <span className="text-muted-foreground">Line total</span>
                  <span className="font-bold">
                    {formatINR(
                      computeExtraLineTotal(
                        Number(extraQty || 1),
                        Number(extraPrice || 0)
                      )
                    )}
                  </span>
                </div>

                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setExtraDialogOpen(false)}
                    className="min-h-[48px] flex-1 rounded-full"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    disabled={!extraName.trim()}
                    onClick={handleSaveExtra}
                    className="min-h-[48px] flex-1 rounded-full bg-[#7A1F48] text-white"
                  >
                    Save item
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      )}

      {/* STEP 4: Urgent & Advance Payment */}
      {step === 4 && (
        <div className="space-y-4">
          <Card className="p-4 space-y-4">
            <button
              type="button"
              onClick={() => setIsUrgent((v) => !v)}
              className={`flex min-h-[52px] w-full items-center justify-between rounded-2xl border px-4 py-2.5 transition-colors ${
                isUrgent
                  ? "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]"
                  : "border-border bg-card text-foreground"
              }`}
            >
              <span className="flex items-center gap-2 font-semibold">
                <Flame className="h-4 w-4" />
                Mark as Urgent
              </span>
              {isUrgent ? (
                <Badge className="rounded-full bg-[#EF4444] text-white">
                  Urgent
                </Badge>
              ) : (
                <span className="text-xs text-muted-foreground">Off</span>
              )}
            </button>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2">
                <Label htmlFor="order-discount" className="text-sm font-semibold">
                  Discount
                </Label>
                <div className="flex items-center rounded-full border border-border bg-muted p-0.5">
                  <button
                    type="button"
                    onClick={() => setDiscountType("amount")}
                    className={`min-h-[32px] rounded-full px-3 text-xs font-semibold ${
                      discountType === "amount"
                        ? "bg-[#7A1F48] text-white"
                        : "text-muted-foreground"
                    }`}
                  >
                    ₹
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiscountType("percent")}
                    className={`min-h-[32px] rounded-full px-3 text-xs font-semibold ${
                      discountType === "percent"
                        ? "bg-[#7A1F48] text-white"
                        : "text-muted-foreground"
                    }`}
                  >
                    %
                  </button>
                </div>
                {discountType === "percent" && discountNum > 0 && (
                  <span className="text-xs text-muted-foreground">
                    = {formatINR(discountNum)}
                  </span>
                )}
              </div>

              <Input
                id="order-discount"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                max={discountType === "percent" ? "100" : undefined}
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="w-32 text-right"
              />
            </div>
          </Card>

          {!isEdit && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">
                  Advance Payment (optional)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="advance-amount">Advance Amount (₹)</Label>
                    <Input
                      id="advance-amount"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min="0"
                      placeholder="0"
                      value={advanceAmount}
                      onChange={(e) => setAdvanceAmount(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="advance-date">Payment Date</Label>
                    <Input
                      id="advance-date"
                      type="date"
                      value={advanceDate}
                      onChange={(e) => setAdvanceDate(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Payment Mode</Label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { value: "cash", label: "Cash" },
                        { value: "upi", label: "UPI" },
                        { value: "bank", label: "Bank" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.value}
                        type="button"
                        onClick={() => setAdvanceMode(m.value)}
                        className={`min-h-[46px] rounded-full border text-sm font-semibold transition-colors ${
                          advanceMode === m.value
                            ? "border-[#7A1F48] bg-[#7A1F48] text-white"
                            : "border-border bg-card text-foreground hover:bg-accent"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="advance-note">Payment Note (optional)</Label>
                  <Input
                    id="advance-note"
                    placeholder="e.g. Advance on booking"
                    value={advanceNote}
                    onChange={(e) => setAdvanceNote(e.target.value)}
                  />
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* STEP 5: Review */}
      {step === 5 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Review Order</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <p className="text-xs text-muted-foreground">Customer</p>
                <p className="font-semibold text-base">
                  {selectedCustomer?.name ?? "—"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {selectedCustomer?.phone ?? ""}
                </p>
              </div>
              {isUrgent && (
                <Badge className="rounded-full bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/30">
                  Urgent
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 border-b border-border pb-3">
              <div>
                <p className="text-xs text-muted-foreground">Order Date</p>
                <p className="font-semibold">{formatDateDDMMYYYY(orderDate)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Delivery Date</p>
                <p className="font-semibold">
                  {formatDateDDMMYYYY(deliveryDate)}
                </p>
              </div>
            </div>

            <div className="space-y-2 border-b border-border pb-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Garments ({items.length})
              </p>
              {items.map((item, idx) => (
                <div
                  key={item.key}
                  className="flex items-start justify-between gap-2"
                >
                  <div>
                    <p className="font-semibold">
                      {idx + 1}. {getGarmentLabel(item.garmentType, garmentTypes)}
                      {item.description ? ` — ${item.description}` : ""}
                    </p>
                    {item.designNote && (
                      <p className="text-xs text-muted-foreground">
                        {item.designNote}
                      </p>
                    )}
                  </div>
                  <span className="font-semibold shrink-0">
                    {formatINR(Number(item.price || 0))}
                  </span>
                </div>
              ))}
            </div>

            {extras.length > 0 && (
              <div className="space-y-2 border-b border-border pb-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Extras ({extras.length})
                </p>
                {extras.map((ext) => (
                  <div
                    key={ext.key}
                    className="flex items-center justify-between gap-2 text-sm"
                  >
                    <span>
                      {ext.name}
                      {Number(ext.quantity) !== 1
                        ? ` (${ext.quantity} × ${formatINR(Number(ext.unitPrice || 0))})`
                        : ""}
                    </span>
                    <span className="font-semibold shrink-0">
                      {formatINR(
                        computeExtraLineTotal(
                          Number(ext.quantity || 1),
                          Number(ext.unitPrice || 0)
                        )
                      )}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span>{formatINR(subtotal)}</span>
              </div>
              {discountNum > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Discount</span>
                  <span className="text-[#22C55E]">
                    -{formatINR(discountNum)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold pt-1">
                <span>Order Total</span>
                <span className="text-[#7A1F48] dark:text-[#F3B7CE]">
                  {formatINR(total)}
                </span>
              </div>
              {!isEdit && Number(advanceAmount || 0) > 0 && (
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Advance ({advanceMode.toUpperCase()})</span>
                  <span>{formatINR(Number(advanceAmount))}</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-2xl bg-[#EF4444]/10 px-4 py-3 text-sm font-medium text-[#EF4444]"
        >
          {error}
        </p>
      )}

      {/* Wizard Navigation Controls */}
      <div className="flex items-center gap-3 pt-1">
        {step > 1 && (
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => {
              setError(null);
              setStep((s) => Math.max(1, s - 1));
            }}
            className="min-h-[50px] flex-1"
          >
            Back
          </Button>
        )}

        {step < 5 ? (
          <Button
            type="button"
            onClick={handleNextStep}
            className="min-h-[50px] flex-1 gap-2"
          >
            <span>Next</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button
            type="submit"
            disabled={isPending}
            className="min-h-[50px] flex-1 gap-2"
          >
            <Check className="h-4 w-4" />
            {isPending
              ? "Saving order..."
              : isEdit
                ? "Save changes"
                : "Create order"}
          </Button>
        )}
      </div>
    </form>
  );
}
