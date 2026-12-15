"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Sparkles, X } from "lucide-react";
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
import { formatDateDDMMYYYY } from "@/lib/format";
import {
  addCustomFieldDef,
  createGarmentType,
  createMeasurementSet,
  updateMeasurementSet,
} from "@/features/measurements/actions";
import {
  convertMeasurement,
  formatMeasurementValues,
  getGarmentLabel,
} from "@/features/measurements/utils";
import type {
  GarmentTypeRecord,
  MeasurementFieldDef,
  MeasurementSetWithValues,
  MeasurementUnit,
} from "@/features/measurements/types";

type MeasurementFormClientProps = {
  customerId: string;
  customerName: string;
  garmentTypes: GarmentTypeRecord[];
  fieldDefs: MeasurementFieldDef[];
  existingSets: MeasurementSetWithValues[];
  editingSet?: MeasurementSetWithValues;
};

function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function MeasurementFormClient({
  customerId,
  customerName,
  garmentTypes: initialGarmentTypes,
  fieldDefs: initialFieldDefs,
  existingSets,
  editingSet,
}: MeasurementFormClientProps) {
  const router = useRouter();
  const isEdit = Boolean(editingSet);

  const [garmentTypes, setGarmentTypes] =
    useState<GarmentTypeRecord[]>(initialGarmentTypes);
  const [fieldDefs, setFieldDefs] =
    useState<MeasurementFieldDef[]>(initialFieldDefs);

  const visibleGarmentTypes = useMemo(() => {
    return garmentTypes.filter(
      (g) => g.is_active || g.key === editingSet?.garment_type
    );
  }, [garmentTypes, editingSet?.garment_type]);

  const [garmentType, setGarmentType] = useState<string>(
    editingSet?.garment_type ?? visibleGarmentTypes[0]?.key ?? "blouse"
  );
  const [unit, setUnit] = useState<MeasurementUnit>(editingSet?.unit ?? "in");
  const [measuredOn, setMeasuredOn] = useState<string>(
    editingSet?.measured_on ?? todayISO()
  );
  const [notes, setNotes] = useState(editingSet?.notes ?? "");
  const [chipsByKey, setChipsByKey] = useState<Record<string, number[]>>(() => {
    if (!editingSet) return {};
    const initial: Record<string, number[]> = {};
    for (const v of editingSet.values) {
      initial[v.field_key] = v.values;
    }
    return initial;
  });
  const [draftByKey, setDraftByKey] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Add Garment sheet state
  const [showAddGarment, setShowAddGarment] = useState(false);
  const [newGarmentName, setNewGarmentName] = useState("");
  const [templateMode, setTemplateMode] = useState<"blank" | "copy" | "common">(
    "common"
  );
  const [copyFromKey, setCopyFromKey] = useState<string>(
    visibleGarmentTypes[0]?.key ?? "blouse"
  );
  const [addGarmentError, setAddGarmentError] = useState<string | null>(null);

  // Add Field inline state
  const [showAddField, setShowAddField] = useState(false);
  const [newFieldLabel, setNewFieldLabel] = useState("");
  const [newFieldHint, setNewFieldHint] = useState("");
  const [addFieldError, setAddFieldError] = useState<string | null>(null);

  const activeFields = useMemo(() => {
    return fieldDefs
      .filter((f) => f.garment_type === garmentType && f.is_active)
      .sort((a, b) => a.sort_order - b.sort_order);
  }, [fieldDefs, garmentType]);

  const lastSetForGarment = useMemo(() => {
    return (
      existingSets.find(
        (s) => s.garment_type === garmentType && s.id !== editingSet?.id
      ) ?? null
    );
  }, [existingSets, garmentType, editingSet?.id]);

  function handleUnitToggle(nextUnit: MeasurementUnit) {
    if (nextUnit === unit) return;
    const prevUnit = unit;
    setUnit(nextUnit);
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

  function handleCreateGarment(e: React.FormEvent) {
    e.preventDefault();
    setAddGarmentError(null);
    const trimmed = newGarmentName.trim();
    if (trimmed.length < 2 || trimmed.length > 30) {
      setAddGarmentError("Garment name must be 2 to 30 characters.");
      return;
    }
    const dup = garmentTypes.find(
      (g) => g.label.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (dup) {
      setAddGarmentError(`"${dup.label}" already exists.`);
      return;
    }

    startTransition(async () => {
      const res = await createGarmentType({
        label: trimmed,
        templateMode,
        copyFromKey: templateMode === "copy" ? copyFromKey : undefined,
      });

      if (!res.ok || !res.garment) {
        setAddGarmentError(res.error ?? "Could not add garment.");
        return;
      }

      setGarmentTypes((prev) => [...prev, res.garment!]);
      if (res.fields && res.fields.length > 0) {
        setFieldDefs((prev) => [...prev, ...res.fields!]);
      }
      setGarmentType(res.garment.key);
      setNewGarmentName("");
      setShowAddGarment(false);
      if (templateMode === "blank") {
        setShowAddField(true);
      }
      router.refresh();
    });
  }

  function handleAddField() {
    setAddFieldError(null);
    const label = newFieldLabel.trim();
    if (!label) {
      setAddFieldError("Field name is required.");
      return;
    }

    startTransition(async () => {
      const res = await addCustomFieldDef(
        garmentType,
        label,
        newFieldHint.trim() || undefined
      );
      if (!res.ok || !res.field) {
        setAddFieldError(res.error ?? "Could not add field.");
        return;
      }
      setFieldDefs((prev) => [...prev, res.field!]);
      setNewFieldLabel("");
      setNewFieldHint("");
      setShowAddField(false);
      router.refresh();
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const payloadValues: Array<{ fieldKey: string; values: number[] }> = [];
    for (const field of activeFields) {
      const existingChips = chipsByKey[field.key] ?? [];
      const pendingDraft = (draftByKey[field.key] ?? "").trim();
      const combined = [...existingChips];
      if (pendingDraft) {
        const n = Number(pendingDraft);
        if (!Number.isFinite(n) || n <= 0) {
          setError(`"${field.label}" must be a positive number.`);
          return;
        }
        combined.push(n);
      }
      if (combined.length > 0) {
        payloadValues.push({ fieldKey: field.key, values: combined });
      }
    }

    if (payloadValues.length === 0) {
      setError("Enter at least one measurement value.");
      return;
    }

    startTransition(async () => {
      const payload = {
        customerId,
        garmentType,
        unit,
        measuredOn,
        notes: notes.trim() || undefined,
        values: payloadValues,
      };

      const res = editingSet
        ? await updateMeasurementSet(editingSet.id, payload)
        : await createMeasurementSet(payload);

      if (!res.ok) {
        setError(res.error ?? "Could not save measurements.");
        return;
      }

      router.push(`/customers/${customerId}?tab=measurements`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 pb-24">
      {/* Top Header */}
      <div className="space-y-1">
        <Link
          href={`/customers/${customerId}?tab=measurements`}
          className="inline-flex min-h-[36px] items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to {customerName}
        </Link>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight">
          {isEdit ? "Edit measurement" : "New measurement"}
        </h1>
        <p className="text-sm text-muted-foreground">{customerName}</p>
      </div>

      {/* Garment Preset Pill Selector (horizontally scrollable, plum active, + Add garment at end) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {visibleGarmentTypes.map((preset) => {
          const active = preset.key === garmentType;
          return (
            <button
              key={preset.key}
              type="button"
              onClick={() => setGarmentType(preset.key)}
              className={`min-h-[44px] shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors ${
                active
                  ? "border-[#7A1F48] bg-[#7A1F48] text-white"
                  : "border-border bg-card text-foreground hover:bg-accent"
              }`}
            >
              {preset.label}
            </button>
          );
        })}

        {!isEdit && (
          <button
            type="button"
            onClick={() => {
              setAddGarmentError(null);
              setShowAddGarment(true);
            }}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-dashed border-[#D4AF37] bg-[#FFFDF9] px-4 text-sm font-semibold text-[#8C6A08] hover:bg-[#D4AF37]/10 dark:bg-[#24111B] dark:text-[#F4D984]"
          >
            <Plus className="h-4 w-4" />
            Add garment
          </button>
        )}
      </div>

      {/* Desktop 2-column layout (fields left, last measurement summary right) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 lg:items-start">
        <div className="space-y-4 lg:col-span-2">
          {/* Inches | cm segmented toggle + Date */}
          <Card className="p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="inline-flex rounded-full border border-border bg-muted p-1 self-start">
                <button
                  type="button"
                  onClick={() => handleUnitToggle("in")}
                  className={`min-h-[38px] rounded-full px-4 text-sm font-semibold transition-colors ${
                    unit === "in"
                      ? "bg-[#7A1F48] text-white"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Inches
                </button>
                <button
                  type="button"
                  onClick={() => handleUnitToggle("cm")}
                  className={`min-h-[38px] rounded-full px-4 text-sm font-semibold transition-colors ${
                    unit === "cm"
                      ? "bg-[#7A1F48] text-white"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  cm
                </button>
              </div>

              <div className="flex items-center gap-2">
                <Label
                  htmlFor="m-date"
                  className="text-xs text-muted-foreground shrink-0"
                >
                  Date ({formatDateDDMMYYYY(measuredOn)}):
                </Label>
                <Input
                  id="m-date"
                  type="date"
                  value={measuredOn}
                  onChange={(e) => setMeasuredOn(e.target.value)}
                  required
                  className="w-auto text-sm"
                />
              </div>
            </div>
          </Card>

          {/* Gold-outlined Prefill Banner */}
          {lastSetForGarment && (
            <div className="flex items-center justify-between gap-3 rounded-[20px] border-2 border-[#D4AF37] bg-[#FFF5DF]/80 dark:bg-[#2E1522] px-4 py-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Sparkles className="h-5 w-5 shrink-0 text-[#D4AF37]" />
                <p className="text-sm font-medium text-foreground">
                  Prefill from last measurement (
                  {formatDateDDMMYYYY(lastSetForGarment.measured_on)})
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handlePrefill}
                className="min-h-[40px] shrink-0 px-4 font-semibold"
              >
                Use
              </Button>
            </div>
          )}

          {/* Numeric Fields in Fixed Order */}
          <div className="space-y-3">
            {activeFields.length === 0 ? (
              <Card className="p-6 text-center space-y-3">
                <p className="text-sm font-medium text-foreground">
                  No measurement fields yet for{" "}
                  {getGarmentLabel(garmentType, garmentTypes)}.
                </p>
                <p className="text-xs text-muted-foreground">
                  Tap &ldquo;+ Add field&rdquo; below to add your first field.
                </p>
              </Card>
            ) : (
              activeFields.map((field) => {
                const chips = chipsByKey[field.key] ?? [];
                const draft = draftByKey[field.key] ?? "";

                return (
                  <Card key={field.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Label
                          htmlFor={`field-${field.key}`}
                          className="text-base font-semibold text-foreground"
                        >
                          {field.label}
                        </Label>
                        {field.hint && (
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {field.hint}
                          </p>
                        )}
                      </div>
                      <span className="text-xs font-medium text-muted-foreground">
                        {unit}
                      </span>
                    </div>

                    {/* Input + round "+" button + rose chips */}
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-2 flex-1 min-w-[160px]">
                        <Input
                          id={`field-${field.key}`}
                          type="number"
                          inputMode="decimal"
                          step="any"
                          min="0"
                          placeholder="0.0"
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
                          className="min-h-[50px] text-lg font-semibold"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-lg"
                          onClick={() => addChip(field.key)}
                          aria-label={`Add another value for ${field.label}`}
                          className="h-12 w-12 shrink-0 rounded-full border-[#B84C74]/40 bg-[#F9E8EE] text-[#7A1F48] hover:bg-[#F4D6E2] dark:bg-[#361928] dark:text-[#F3B7CE]"
                        >
                          <Plus className="h-5 w-5" />
                        </Button>
                      </div>

                      {chips.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {chips.map((val, idx) => (
                            <span
                              key={`${field.key}-${idx}`}
                              className="inline-flex items-center gap-1 rounded-full border border-[#B84C74]/30 bg-[#F9E8EE] px-3 py-1.5 text-sm font-semibold text-[#7A1F48] dark:bg-[#361928] dark:text-[#F3B7CE]"
                            >
                              {val}
                              <button
                                type="button"
                                onClick={() => removeChip(field.key, idx)}
                                aria-label={`Remove ${val}`}
                                className="ml-0.5 rounded-full p-0.5 hover:bg-[#B84C74]/20"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })
            )}
          </div>

          {/* Inline "+ Add field" for current garment */}
          {!showAddField ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setAddFieldError(null);
                setShowAddField(true);
              }}
              className="w-full min-h-[46px] rounded-full border-dashed border-[#D4AF37] text-sm font-semibold text-[#8C6A08] hover:bg-[#D4AF37]/10 dark:text-[#F4D984]"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Add field to {getGarmentLabel(garmentType, garmentTypes)}
            </Button>
          ) : (
            <Card className="rounded-[24px] border-[#D4AF37] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">
                  New field for {getGarmentLabel(garmentType, garmentTypes)}
                </p>
                <button
                  type="button"
                  onClick={() => setShowAddField(false)}
                  className="rounded-full p-1 text-muted-foreground hover:bg-muted"
                  aria-label="Cancel add field"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <Input
                  placeholder="Field name (e.g. Flair)"
                  value={newFieldLabel}
                  onChange={(e) => setNewFieldLabel(e.target.value)}
                  className="min-h-[44px] rounded-xl text-sm"
                />
                <Input
                  placeholder="Optional hint (e.g. Full circle at hem)"
                  value={newFieldHint}
                  onChange={(e) => setNewFieldHint(e.target.value)}
                  className="min-h-[44px] rounded-xl text-sm"
                />
              </div>
              {addFieldError && (
                <p className="text-xs font-medium text-destructive">
                  {addFieldError}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAddField(false)}
                  className="min-h-[44px] rounded-full px-4"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={isPending || !newFieldLabel.trim()}
                  onClick={handleAddField}
                  className="min-h-[44px] rounded-full bg-[#7A1F48] px-5 text-white hover:bg-[#64183a]"
                >
                  {isPending ? "Adding..." : "Save field"}
                </Button>
              </div>
            </Card>
          )}

          {/* Optional Notes */}
          <Card className="p-4 space-y-2">
            <Label htmlFor="m-notes" className="text-base font-semibold">
              Notes (optional)
            </Label>
            <Textarea
              id="m-notes"
              placeholder="e.g. Deep back neck, padded, extra margin..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
            />
          </Card>

          {error && (
            <p
              role="alert"
              className="rounded-2xl bg-[#EF4444]/10 px-4 py-3 text-sm font-medium text-[#EF4444]"
            >
              {error}
            </p>
          )}

          {/* Sticky Plum Save Pill */}
          <div className="sticky bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-20 pt-2 md:bottom-4">
            <Button
              type="submit"
              disabled={isPending}
              className="w-full min-h-[52px] text-base shadow-[0_8px_24px_rgba(122,31,72,0.28)]"
            >
              {isPending ? "Saving..." : "Save measurement"}
            </Button>
          </div>
        </div>

        {/* Desktop Right Column: Summary of Last Measurements */}
        <Card className="hidden lg:block lg:sticky lg:top-20">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Last {getGarmentLabel(garmentType, garmentTypes)} Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {!lastSetForGarment ? (
              <p className="text-sm text-muted-foreground">
                No previous{" "}
                {getGarmentLabel(garmentType, garmentTypes).toLowerCase()}{" "}
                measurements recorded for {customerName}.
              </p>
            ) : (
              <>
                <p className="text-xs text-muted-foreground">
                  Measured on {formatDateDDMMYYYY(lastSetForGarment.measured_on)}{" "}
                  (saved in {lastSetForGarment.unit})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {lastSetForGarment.values.map((item) => {
                    const label =
                      activeFields.find((f) => f.key === item.field_key)
                        ?.label ?? item.field_key.replace(/_/g, " ");
                    return (
                      <span
                        key={item.field_key}
                        className="inline-flex items-center gap-1 rounded-full border border-[#B84C74]/30 bg-[#F9E8EE] px-2.5 py-1 text-xs font-semibold text-[#7A1F48] dark:bg-[#361928] dark:text-[#F3B7CE]"
                      >
                        <span className="font-normal opacity-80">{label}:</span>
                        <span>
                          {formatMeasurementValues(
                            item.values,
                            lastSetForGarment.unit,
                            unit
                          )}
                          {unit === "in" ? '"' : " cm"}
                        </span>
                      </span>
                    );
                  })}
                </div>
                {lastSetForGarment.notes && (
                  <p className="rounded-xl bg-muted p-2.5 text-xs text-muted-foreground">
                    {lastSetForGarment.notes}
                  </p>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Add Garment Bottom Sheet (Dialog on desktop) */}
      <Dialog open={showAddGarment} onOpenChange={setShowAddGarment}>
        <DialogContent className="max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:top-auto max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:rounded-t-[24px] sm:max-w-md sm:rounded-[24px]">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              Add Garment Type
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-1">
            <div className="space-y-1.5">
              <Label htmlFor="new-garment-name">Garment Name (2–30 chars)</Label>
              <Input
                id="new-garment-name"
                placeholder="e.g. Lehenga, Kids Frock"
                value={newGarmentName}
                onChange={(e) => setNewGarmentName(e.target.value)}
                maxLength={30}
                className="min-h-[46px] rounded-xl text-base"
              />
            </div>

            <div className="space-y-2">
              <Label>Starting Fields</Label>
              <div className="space-y-2">
                {(
                  [
                    {
                      key: "common",
                      title: "Common fields",
                      desc: "Full Length, Shoulder, Bust, Waist, Hip, Sleeve Length",
                    },
                    {
                      key: "copy",
                      title: "Copy fields from an existing garment",
                      desc: "Clone fields from Blouse, Salwar, etc.",
                    },
                    {
                      key: "blank",
                      title: "Start blank",
                      desc: "Add your own custom fields right after",
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setTemplateMode(opt.key)}
                    className={`w-full min-h-[44px] rounded-2xl border p-3 text-left transition ${
                      templateMode === opt.key
                        ? "border-[#7A1F48] bg-[#7A1F48]/5 dark:bg-[#7A1F48]/20"
                        : "border-border bg-card hover:border-[#B84C74]"
                    }`}
                  >
                    <p className="text-sm font-semibold">{opt.title}</p>
                    <p className="text-xs text-muted-foreground">{opt.desc}</p>
                  </button>
                ))}
              </div>

              {templateMode === "copy" && (
                <div className="pt-1">
                  <Label htmlFor="copy-from-garment" className="text-xs">
                    Copy fields from
                  </Label>
                  <select
                    id="copy-from-garment"
                    value={copyFromKey}
                    onChange={(e) => setCopyFromKey(e.target.value)}
                    className="mt-1 flex min-h-[44px] w-full rounded-xl border border-input bg-card px-3 text-sm font-medium"
                  >
                    {garmentTypes.map((g) => (
                      <option key={g.key} value={g.key}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {addGarmentError && (
              <p
                role="alert"
                className="rounded-xl bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
              >
                {addGarmentError}
              </p>
            )}

            <div className="flex gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowAddGarment(false)}
                className="min-h-[48px] flex-1 rounded-full"
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={isPending}
                onClick={handleCreateGarment}
                className="min-h-[48px] flex-1 rounded-full bg-[#7A1F48] text-white hover:bg-[#64183a]"
              >
                {isPending ? "Creating..." : "Create garment"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </form>
  );
}
