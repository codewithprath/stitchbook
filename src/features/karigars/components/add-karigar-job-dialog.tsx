"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createKarigarJob } from "@/features/karigars/actions";
import type {
  KarigarRow,
  KarigarWorkTypeRow,
} from "@/features/karigars/types";
import { computeKarigarAmount } from "@/features/karigars/utils";

function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function AddKarigarJobDialog({
  open,
  onOpenChange,
  karigars,
  workTypes,
  orders,
  defaultKarigarId,
  defaultOrderId,
  orderItems,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  karigars: KarigarRow[];
  workTypes: KarigarWorkTypeRow[];
  orders?: Array<{ id: string; order_no: number; customer_name: string }>;
  defaultKarigarId?: string;
  defaultOrderId?: string;
  orderItems?: Array<{ id: string; label: string }>;
}) {
  const router = useRouter();
  const [karigarId, setKarigarId] = useState(
    defaultKarigarId ?? karigars[0]?.id ?? ""
  );
  const [workTypeId, setWorkTypeId] = useState(workTypes[0]?.id ?? "");
  const [orderId, setOrderId] = useState(defaultOrderId ?? "");
  const [orderItemId, setOrderItemId] = useState("");
  const [givenDate, setGivenDate] = useState(todayISO());
  const [dueDate, setDueDate] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [rate, setRate] = useState(String(workTypes[0]?.default_rate ?? 0));
  const [amount, setAmount] = useState(String(workTypes[0]?.default_rate ?? 0));
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function selectWorkType(wt: KarigarWorkTypeRow) {
    setWorkTypeId(wt.id);
    setRate(String(wt.default_rate));
    setAmount(String(computeKarigarAmount(Number(quantity || 1), wt.default_rate)));
  }

  function handleQtyChange(nextQty: string) {
    setQuantity(nextQty);
    setAmount(String(computeKarigarAmount(Number(nextQty || 0), Number(rate || 0))));
  }

  function handleRateChange(nextRate: string) {
    setRate(nextRate);
    setAmount(String(computeKarigarAmount(Number(quantity || 0), Number(nextRate || 0))));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await createKarigarJob({
        karigarId: defaultKarigarId ?? karigarId,
        workTypeId,
        orderId: (defaultOrderId ?? orderId) || null,
        orderItemId: orderItemId || null,
        givenDate,
        dueDate: dueDate || null,
        quantity: Number(quantity || 1),
        rate: Number(rate || 0),
        amount: Number(amount || 0),
        note: note || undefined,
      });
      if (!res.ok) {
        setError(res.error ?? "Could not add karigar job.");
        return;
      }
      onOpenChange(false);
      setNote("");
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-[24px]">
        <DialogHeader>
          <DialogTitle className="font-serif text-xl">
            Add Karigar Job
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3.5 pt-1">
          {!defaultKarigarId && (
            <div className="space-y-1.5">
              <Label htmlFor="kj-karigar">Karigar *</Label>
              <select
                id="kj-karigar"
                value={karigarId}
                onChange={(e) => setKarigarId(e.target.value)}
                required
                className="flex min-h-[48px] w-full rounded-2xl border border-input bg-card px-3 text-base"
              >
                {karigars.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Work Type *</Label>
            <div className="flex flex-wrap gap-1.5">
              {workTypes.map((wt) => (
                <button
                  key={wt.id}
                  type="button"
                  onClick={() => selectWorkType(wt)}
                  className={`min-h-[40px] rounded-full border px-3.5 text-xs font-semibold transition ${
                    workTypeId === wt.id
                      ? "border-[#7A1F48] bg-[#7A1F48] text-white"
                      : "border-border bg-card text-foreground"
                  }`}
                >
                  {wt.name}
                </button>
              ))}
            </div>
          </div>

          {!defaultOrderId && orders && orders.length > 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="kj-order">Order (optional)</Label>
              <select
                id="kj-order"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                className="flex min-h-[48px] w-full rounded-2xl border border-input bg-card px-3 text-base"
              >
                <option value="">No order linked</option>
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    #{o.order_no} · {o.customer_name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {orderItems && orderItems.length > 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="kj-item">Garment (optional)</Label>
              <select
                id="kj-item"
                value={orderItemId}
                onChange={(e) => setOrderItemId(e.target.value)}
                className="flex min-h-[48px] w-full rounded-2xl border border-input bg-card px-3 text-base"
              >
                <option value="">Whole order</option>
                {orderItems.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 min-[380px]:grid-cols-3 gap-2.5">
            <div className="space-y-1.5">
              <Label htmlFor="kj-qty">Qty *</Label>
              <Input
                id="kj-qty"
                type="number"
                inputMode="decimal"
                step="any"
                min="0.01"
                value={quantity}
                onChange={(e) => handleQtyChange(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="kj-rate">Rate (₹) *</Label>
              <Input
                id="kj-rate"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={rate}
                onChange={(e) => handleRateChange(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="kj-amount">Amount (₹) *</Label>
              <Input
                id="kj-amount"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="kj-given">Given Date *</Label>
              <Input
                id="kj-given"
                type="date"
                value={givenDate}
                onChange={(e) => setGivenDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="kj-due">Due Date</Label>
              <Input
                id="kj-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="kj-note">Note (optional)</Label>
            <Input
              id="kj-note"
              placeholder="e.g. Matching silk thread"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          {error && (
            <p className="rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}

          <Button
            type="submit"
            disabled={isPending || (!defaultKarigarId && !karigarId) || !workTypeId}
            className="w-full min-h-[48px] rounded-full bg-[#7A1F48] text-white"
          >
            {isPending ? "Saving..." : "Save job"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
