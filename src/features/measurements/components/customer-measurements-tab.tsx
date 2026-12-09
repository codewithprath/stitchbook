"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClipboardList, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DressFormMark } from "@/components/brand/stitchbook-assets";
import { formatDateDDMMYYYY } from "@/lib/format";
import { deleteMeasurementSet } from "@/features/measurements/actions";
import {
  formatMeasurementValues,
  getGarmentLabel,
} from "@/features/measurements/utils";
import type {
  GarmentTypeRecord,
  MeasurementFieldDef,
  MeasurementSetWithValues,
  MeasurementUnit,
} from "@/features/measurements/types";

type CustomerMeasurementsTabProps = {
  customerId: string;
  customerName: string;
  measurementSets: MeasurementSetWithValues[];
  fieldDefs: MeasurementFieldDef[];
  garmentTypes?: GarmentTypeRecord[];
};

export function CustomerMeasurementsTab({
  customerId,
  customerName,
  measurementSets,
  fieldDefs,
  garmentTypes,
}: CustomerMeasurementsTabProps) {
  const router = useRouter();
  const [displayUnit, setDisplayUnit] = useState<MeasurementUnit>("in");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const fieldLabelMap = useMemo(() => {
    const map = new Map<string, { label: string; sortOrder: number }>();
    for (const def of fieldDefs) {
      map.set(`${def.garment_type}:${def.key}`, {
        label: def.label,
        sortOrder: def.sort_order,
      });
    }
    return map;
  }, [fieldDefs]);

  function handleDeleteSet(setId: string) {
    startTransition(async () => {
      const res = await deleteMeasurementSet(setId, customerId);
      if (res.ok) {
        setConfirmDeleteId(null);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-full border border-border bg-card p-1">
          <span className="px-2.5 text-xs font-medium text-muted-foreground">
            Show in:
          </span>
          <button
            type="button"
            onClick={() => setDisplayUnit("in")}
            className={`min-h-[34px] rounded-full px-3 text-xs font-semibold transition-colors ${
              displayUnit === "in"
                ? "bg-[#7A1F48] text-white"
                : "text-muted-foreground hover:bg-muted"
            }`}
          >
            in
          </button>
          <button
            type="button"
            onClick={() => setDisplayUnit("cm")}
            className={`min-h-[34px] rounded-full px-3 text-xs font-semibold transition-colors ${
              displayUnit === "cm"
                ? "bg-[#7A1F48] text-white"
                : "text-muted-foreground hover:bg-muted"
            }`}
          >
            cm
          </button>
        </div>

        <Link
          href={`/customers/${customerId}/measurements/new`}
          className={buttonVariants({ className: "gap-2" })}
        >
          <Plus className="h-4 w-4" />
          New measurement
        </Link>
      </div>

      {measurementSets.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-3 p-10 text-center">
          <DressFormMark className="h-16 w-16" />
          <p className="font-heading text-lg font-semibold">
            No measurements recorded yet
          </p>
          <p className="text-sm text-muted-foreground">
            Tap New measurement to record {customerName}&apos;s measurements.
          </p>
        </Card>
      ) : (
        /* Timeline of dated measurement sets */
        <div className="relative space-y-4 pl-6 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-[#D4AF37]/45">
          {measurementSets.map((set) => {
            const sortedValues = [...set.values].sort((a, b) => {
              const orderA =
                fieldLabelMap.get(`${set.garment_type}:${a.field_key}`)
                  ?.sortOrder ?? 999;
              const orderB =
                fieldLabelMap.get(`${set.garment_type}:${b.field_key}`)
                  ?.sortOrder ?? 999;
              return orderA - orderB;
            });

            return (
              <div key={set.id} className="relative">
                {/* Timeline Dot */}
                <span
                  aria-hidden="true"
                  className="absolute -left-[22px] top-5 h-3.5 w-3.5 rounded-full border-2 border-[#D4AF37] bg-[#7A1F48]"
                />

                <Card>
                  <CardHeader className="pb-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-base">
                          {getGarmentLabel(set.garment_type, garmentTypes)}
                        </CardTitle>
                        <Badge variant="secondary" className="rounded-full">
                          {formatDateDDMMYYYY(set.measured_on)}
                        </Badge>
                        <Badge variant="outline" className="rounded-full text-xs">
                          Saved in {set.unit}
                        </Badge>
                      </div>

                      {confirmDeleteId === set.id ? (
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            disabled={isPending}
                            onClick={() => handleDeleteSet(set.id)}
                          >
                            Confirm
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={isPending}
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="ghost"
                          aria-label="Delete measurement set"
                          onClick={() => setConfirmDeleteId(set.id)}
                          className="text-muted-foreground hover:text-[#EF4444]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-3">
                    {/* Rose-tinted measurement chips */}
                    <div className="flex flex-wrap gap-2">
                      {sortedValues.map((item) => {
                        const label =
                          fieldLabelMap.get(
                            `${set.garment_type}:${item.field_key}`
                          )?.label ?? item.field_key.replace(/_/g, " ");
                        const unitSuffix = displayUnit === "in" ? '"' : " cm";
                        return (
                          <span
                            key={item.field_key}
                            className="inline-flex items-center gap-1 rounded-full border border-[#B84C74]/30 bg-[#F9E8EE] px-3 py-1 text-xs font-semibold text-[#7A1F48] dark:bg-[#361928] dark:text-[#F3B7CE]"
                          >
                            <span className="font-normal opacity-85">
                              {label}:
                            </span>
                            <span>
                              {formatMeasurementValues(
                                item.values,
                                set.unit,
                                displayUnit
                              )}
                              {unitSuffix}
                            </span>
                          </span>
                        );
                      })}
                    </div>

                    {set.notes && (
                      <p className="rounded-2xl border border-[#D4AF37]/30 bg-[#FFF5DF]/60 dark:bg-[#2E1522] px-3.5 py-2 text-sm text-foreground">
                        {set.notes}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Link
                        href={`/customers/${customerId}/measurements/new?edit=${set.id}`}
                        className={buttonVariants({
                          variant: "outline",
                          size: "sm",
                          className: "gap-1.5",
                        })}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Link>
                      <Link
                        href={`/orders/new?customerId=${customerId}`}
                        className={buttonVariants({
                          variant: "secondary",
                          size: "sm",
                          className: "gap-1.5 font-semibold",
                        })}
                      >
                        <ClipboardList className="h-3.5 w-3.5" />
                        Use for new order
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
