"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Sparkles, X } from "lucide-react";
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
import { createMeasurementSet } from "@/features/measurements/actions";
import {
  convertMeasurement,
  getGarmentLabel,
} from "@/features/measurements/utils";
import type {
  GarmentPresetKey,
  GarmentTypeRecord,
  MeasurementFieldDef,
  MeasurementSetWithValues,
  MeasurementUnit,
} from "@/features/measurements/types";

type NewMeasurementDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerId: string;
  garmentTypes?: GarmentTypeRecord[];
  fieldDefs: MeasurementFieldDef[];
  existingSets: MeasurementSetWithValues[];
};

function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function NewMeasurementDialog({
  open,
  onOpenChange,
  customerId,
  garmentTypes,
  fieldDefs,
  existingSets,
}: NewMeasurementDialogProps) {
  const activePresets = useMemo(() => {
    if (garmentTypes && garmentTypes.length > 0) {
      return garmentTypes.filter((g) => g.is_active);
    }
    const keys = Array.from(new Set(fieldDefs.map((f) => f.garment_type)));
    return keys.map((k) => ({ key: k, label: getGarmentLabel(k) }));
  }, [garmentTypes, fieldDefs]);
  const router = useRouter();
  const [garmentType, setGarmentType] = useState<GarmentPresetKey | null>(null);
  const [unit, setUnit] = useState<MeasurementUnit>("in");
  const [measuredOn, setMeasuredOn] = useState<string>(todayISO);
  const [notes, setNotes] = useState("");
  const [chipsByKey, setChipsByKey] = useState<Record<string, number[]>>({});
  const [draftByKey, setDraftByKey] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const activeFields = useMemo(() => {
    if (!garmentType) return [];
    return fieldDefs
      .filter((f) => f.garment_type === garmentType && f.is_active)
      .sort((a, b) => a.sort_order - b.sort_order);
  }, [fieldDefs, garmentType]);

  const lastSetForGarment = useMemo(() => {
    if (!garmentType) return null;
    return existingSets.find((s) => s.garment_type === garmentType) ?? null;
  }, [existingSets, garmentType]);

  function resetForm() {
    setGarmentType(null);
    setUnit("in");
    setMeasuredOn(todayISO());
    setNotes("");
    setChipsByKey({});
    setDraftByKey({});
    setError(null);
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      resetForm();
    } else {
      setMeasuredOn(todayISO());
      setError(null);
    }
    onOpenChange(nextOpen);
  }

  function handleUnitToggle(nextUnit: MeasurementUnit) {
    if (nextUnit === unit) return;
    const prevUnit = unit;
    setUnit(nextUnit);

    // Convert any already-entered chips so values stay accurate
    setChipsByKey((prev) => {
      const updated: Record<string, number[]> = {};
      for (const [k, arr] of Object.entries(prev)) {
        updated[k] = arr.map((v) => convertMeasurement(v, prevUnit, nextUnit));
      }
      return updated;
    });
  }

  function handlePrefill() {
    if (!lastSetForGarment) return;
    const nextChips: Record<string, number[]> = {};
    for (const item of lastSetForGarment.values) {
      nextChips[item.field_key] = item.values.map((v) =>
        convertMeasurement(v, lastSetForGarment.unit, unit)
      );
    }
    setChipsByKey(nextChips);
    setDraftByKey({});
    setError(null);
  }

  function addChip(fieldKey: string) {
    const raw = (draftByKey[fieldKey] ?? "").trim();
    if (!raw) return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError("Enter a valid positive number.");
      return;
    }
    setError(null);
    setChipsByKey((prev) => ({
      ...prev,
      [fieldKey]: [...(prev[fieldKey] ?? []), parsed],
    }));
    setDraftByKey((prev) => ({ ...prev, [fieldKey]: "" }));
  }

  function removeChip(fieldKey: string, idx: number) {
    setChipsByKey((prev) => ({
      ...prev,
      [fieldKey]: (prev[fieldKey] ?? []).filter((_, i) => i !== idx),
    }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!garmentType) {
      setError("Pick a garment preset first.");
      return;
    }
    setError(null);

    // Include any un-chipped positive draft number so nothing typed is lost
    const mergedValues: Array<{ fieldKey: string; values: number[] }> = [];
    for (const field of activeFields) {
      const existing = [...(chipsByKey[field.key] ?? [])];
      const draftRaw = (draftByKey[field.key] ?? "").trim();
      if (draftRaw) {
        const num = Number(draftRaw);
        if (!Number.isFinite(num) || num <= 0) {
          setError(`Invalid number in "${field.label}".`);
          return;
        }
        existing.push(num);
      }
      if (existing.length > 0) {
        mergedValues.push({ fieldKey: field.key, values: existing });
      }
    }

    if (mergedValues.length === 0) {
      setError("Enter at least one measurement value.");
      return;
    }

    startTransition(async () => {
      const res = await createMeasurementSet({
        customerId,
        garmentType,
        unit,
        measuredOn,
        notes,
        values: mergedValues,
      });

      if (!res.ok) {
        setError(res.error ?? "Could not save measurement.");
        return;
      }

      handleOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {garmentType
              ? `New ${getGarmentLabel(garmentType)} Measurement`
              : "New measurement"}
          </DialogTitle>
          <DialogDescription>
            {garmentType
              ? "Tap + to add multiple values (e.g. 16.5 / 13) for any field."
              : "Pick a garment preset to load its paper-slip fields."}
          </DialogDescription>
        </DialogHeader>

        {!garmentType ? (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 py-2">
            {activePresets.map((preset) => (
              <Button
                key={preset.key}
                type="button"
                variant="outline"
                onClick={() => setGarmentType(preset.key)}
                className="min-h-[52px] justify-start px-4 text-base font-medium hover:border-rose-900 hover:bg-rose-50"
              >
                {preset.label}
              </Button>
            ))}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Top controls: unit toggle, date, prefill */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-stone-50 p-2.5">
              <div className="flex items-center gap-1 rounded-md bg-card p-1 border border-border">
                <button
                  type="button"
                  onClick={() => handleUnitToggle("in")}
                  className={`min-h-[36px] rounded px-3 text-sm font-medium transition-colors ${
                    unit === "in"
                      ? "bg-rose-900 text-white"
                      : "text-stone-600 hover:bg-stone-100"
                  }`}
                >
                  Inches (in)
                </button>
                <button
                  type="button"
                  onClick={() => handleUnitToggle("cm")}
                  className={`min-h-[36px] rounded px-3 text-sm font-medium transition-colors ${
                    unit === "cm"
                      ? "bg-rose-900 text-white"
                      : "text-stone-600 hover:bg-stone-100"
                  }`}
                >
                  cm
                </button>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setGarmentType(null);
                  setChipsByKey({});
                  setDraftByKey({});
                  setError(null);
                }}
                className="min-h-[40px] text-xs text-muted-foreground"
              >
                Change garment
              </Button>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-1.5 flex-1">
                <Label htmlFor="measured-on">Measured date</Label>
                <Input
                  id="measured-on"
                  type="date"
                  value={measuredOn}
                  onChange={(e) => setMeasuredOn(e.target.value)}
                  required
                  className="min-h-[44px] text-base"
                />
              </div>

              {lastSetForGarment && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handlePrefill}
                  className="min-h-[44px] gap-2 border-rose-200 bg-rose-50/60 text-rose-900 dark:text-rose-300 hover:bg-rose-100"
                >
                  <Sparkles className="h-4 w-4" />
                  Prefill from last
                </Button>
              )}
            </div>

            {/* Garment fields in fixed order */}
            <div className="space-y-3">
              {activeFields.map((field) => {
                const chips = chipsByKey[field.key] ?? [];
                const draft = draftByKey[field.key] ?? "";

                return (
                  <div
                    key={field.id}
                    className="rounded-lg border border-border bg-card p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Label
                        htmlFor={`field-${field.key}`}
                        className="text-sm font-medium"
                      >
                        {field.label}
                      </Label>
                      <span className="text-xs text-muted-foreground">
                        {unit}
                      </span>
                    </div>

                    {chips.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {chips.map((val, idx) => (
                          <span
                            key={`${field.key}-${idx}`}
                            className="inline-flex items-center gap-1 rounded-full bg-[#F9E8EE] dark:bg-[#361928] px-3 py-1 text-sm font-medium text-[#7A1F48] dark:text-[#F3B7CE] border border-[#B84C74]/30"
                          >
                            {val}
                            <button
                              type="button"
                              onClick={() => removeChip(field.key, idx)}
                              aria-label={`Remove ${val}`}
                              className="ml-0.5 rounded-full p-0.5 hover:bg-rose-200/70"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <Input
                        id={`field-${field.key}`}
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="0"
                        placeholder="e.g. 16.5"
                        value={draft}
                        onChange={(e) =>
                          setDraftByKey((prev) => ({
                            ...prev,
                            [field.key]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addChip(field.key);
                          }
                        }}
                        className="min-h-[44px] text-base"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => addChip(field.key)}
                        aria-label={`Add another value for ${field.label}`}
                        className="min-h-[44px] min-w-[44px] shrink-0 px-3"
                      >
                        <Plus className="h-5 w-5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="measurement-notes">Notes (optional)</Label>
              <Textarea
                id="measurement-notes"
                placeholder="e.g. Deep back neck, padded, extra margin..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                className="text-base"
              />
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {error}
              </p>
            )}

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => handleOpenChange(false)}
                className="min-h-[44px]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                className="min-h-[44px] bg-rose-900 hover:bg-rose-800 text-white"
              >
                {isPending ? "Saving..." : "Save measurement"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

