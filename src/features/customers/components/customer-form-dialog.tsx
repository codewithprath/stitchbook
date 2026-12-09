"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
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
import { Textarea } from "@/components/ui/textarea";
import { normalizeIndianPhone } from "@/lib/format";
import { createCustomer, updateCustomer } from "@/features/customers/actions";
import type { CustomerRow } from "@/features/customers/types";

type CustomerFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer?: CustomerRow;
  onSuccess?: (id: string) => void;
};

export function CustomerFormDialog({
  open,
  onOpenChange,
  customer,
  onSuccess,
}: CustomerFormDialogProps) {
  const router = useRouter();
  const isEdit = Boolean(customer);

  const [name, setName] = useState(customer?.name ?? "");
  const [phone, setPhone] = useState(customer?.phone ?? "");
  const [address, setAddress] = useState(customer?.address ?? "");
  const [notes, setNotes] = useState(customer?.notes ?? "");
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const normalizedPhone = normalizeIndianPhone(phone);
  const isPhoneValid = /^[6-9]\d{9}$/.test(normalizedPhone);
  const showInlinePhoneError =
    phoneTouched && phone.trim().length > 0 && !isPhoneValid;

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      setName(customer?.name ?? "");
      setPhone(customer?.phone ?? "");
      setAddress(customer?.address ?? "");
      setNotes(customer?.notes ?? "");
      setPhoneTouched(false);
      setError(null);
    }
    onOpenChange(nextOpen);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPhoneTouched(true);
    setError(null);

    if (!isPhoneValid) {
      return;
    }

    startTransition(async () => {
      const payload = { name, phone, address, notes };
      const res =
        isEdit && customer
          ? await updateCustomer(customer.id, payload)
          : await createCustomer(payload);

      if (!res.ok) {
        setError(res.error ?? "Could not save customer");
        return;
      }

      onOpenChange(false);
      router.refresh();
      if (res.id && onSuccess) {
        onSuccess(res.id);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md rounded-[24px]">
        <DialogHeader>
          <DialogTitle className="text-xl">
            {isEdit ? "Edit customer" : "Add customer"}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update customer contact details and notes."
              : "Save a new customer to your boutique book."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="customer-name" className="text-sm font-semibold">
              Name *
            </Label>
            <Input
              id="customer-name"
              placeholder="e.g. Priya Deshmukh"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="text-base"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="customer-phone" className="text-sm font-semibold">
              Phone (10-digit Indian mobile) *
            </Label>
            <Input
              id="customer-phone"
              type="tel"
              inputMode="numeric"
              placeholder="9876543210"
              value={phone}
              aria-invalid={showInlinePhoneError}
              onChange={(e) => setPhone(e.target.value)}
              onBlur={() => setPhoneTouched(true)}
              required
              className="text-base"
            />
            {showInlinePhoneError && (
              <p className="text-xs font-medium text-[#EF4444]">
                Enter a valid 10-digit Indian mobile number (starts with 6–9).
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="customer-address" className="text-sm font-semibold">
              Address
            </Label>
            <Textarea
              id="customer-address"
              placeholder="Area, landmark, or street"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              rows={2}
              className="text-base"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="customer-notes" className="text-sm font-semibold">
              Notes
            </Label>
            <Textarea
              id="customer-notes"
              placeholder="Fit preferences, fabric notes, etc."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="text-base"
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
              {isPending ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
