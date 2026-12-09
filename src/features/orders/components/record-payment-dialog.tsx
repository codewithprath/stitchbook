"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Banknote, Landmark, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatINR } from "@/lib/format";
import { recordPayment } from "@/features/orders/actions";

type RecordPaymentDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orderId: string;
  orderNo: number;
  balanceDue: number;
};

function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function RecordPaymentDialog({
  open,
  onOpenChange,
  orderId,
  orderNo,
  balanceDue,
}: RecordPaymentDialogProps) {
  const router = useRouter();
  const [amount, setAmount] = useState(
    balanceDue > 0 ? String(balanceDue) : ""
  );
  const [mode, setMode] = useState<"cash" | "upi" | "bank">("cash");
  const [paidOn, setPaidOn] = useState(todayISO());
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      setAmount(balanceDue > 0 ? String(balanceDue) : "");
      setMode("cash");
      setPaidOn(todayISO());
      setNote("");
      setError(null);
    }
    onOpenChange(nextOpen);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setError("Enter a valid payment amount greater than 0.");
      return;
    }

    startTransition(async () => {
      const res = await recordPayment({
        orderId,
        amount: num,
        mode,
        paidOn,
        note: note.trim() || undefined,
      });

      if (!res.ok) {
        setError(res.error ?? "Could not record payment.");
        return;
      }

      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {/* Bottom sheet on mobile, centered dialog on desktop */}
      <DialogContent className="fixed bottom-0 left-0 right-0 top-auto translate-x-0 translate-y-0 rounded-t-[24px] rounded-b-none sm:bottom-auto sm:left-1/2 sm:right-auto sm:top-1/2 sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[24px]">
        <DialogHeader>
          <DialogTitle className="text-xl">
            Add Payment — #{orderNo}
          </DialogTitle>
          <DialogDescription>
            Balance due:{" "}
            <span className="font-semibold text-[#7A1F48] dark:text-[#F3B7CE]">
              {formatINR(balanceDue)}
            </span>
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="pay-amount">Amount (₹) *</Label>
              {balanceDue > 0 && (
                <button
                  type="button"
                  onClick={() => setAmount(String(balanceDue))}
                  className="text-xs font-semibold text-[#7A1F48] dark:text-[#F3B7CE] hover:underline"
                >
                  Full balance ({formatINR(balanceDue)})
                </button>
              )}
            </div>
            <Input
              id="pay-amount"
              type="number"
              inputMode="decimal"
              step="any"
              min="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              className="text-lg font-semibold"
            />
          </div>

          <div className="space-y-1.5">
            <Label>Mode</Label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { value: "cash", label: "Cash", icon: Banknote },
                  { value: "upi", label: "UPI", icon: Smartphone },
                  { value: "bank", label: "Bank", icon: Landmark },
                ] as const
              ).map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setMode(value)}
                  className={`flex min-h-[46px] items-center justify-center gap-1.5 rounded-full border text-sm font-semibold transition-colors ${
                    mode === value
                      ? "border-[#7A1F48] bg-[#7A1F48] text-white"
                      : "border-border bg-card text-foreground hover:bg-accent"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pay-date">Date</Label>
            <Input
              id="pay-date"
              type="date"
              value={paidOn}
              onChange={(e) => setPaidOn(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pay-note">Note (optional)</Label>
            <Input
              id="pay-note"
              placeholder="e.g. Final settlement, GPay ref..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-2xl bg-[#EF4444]/10 px-3.5 py-2.5 text-sm text-[#EF4444]"
            >
              {error}
            </p>
          )}

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving..." : "Save payment"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
