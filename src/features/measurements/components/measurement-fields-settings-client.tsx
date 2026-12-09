"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  addCustomFieldDef,
  moveFieldDef,
  renameFieldDef,
  toggleFieldDefActive,
} from "@/features/measurements/actions";
import type {
  GarmentTypeRecord,
  MeasurementFieldDef,
} from "@/features/measurements/types";

export function MeasurementFieldsSettingsClient({
  initialGarmentTypes,
  initialFields,
}: {
  initialGarmentTypes: GarmentTypeRecord[];
  initialFields: MeasurementFieldDef[];
}) {
  const router = useRouter();
  const [selectedGarment, setSelectedGarment] = useState<string>(
    initialGarmentTypes[0]?.key ?? "blouse"
  );
  const [newLabel, setNewLabel] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingLabel, setEditingLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const fields = useMemo(() => {
    return initialFields
      .filter((f) => f.garment_type === selectedGarment)
      .sort((a, b) => a.sort_order - b.sort_order);
  }, [initialFields, selectedGarment]);

  function handleAddField(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!newLabel.trim()) return;

    startTransition(async () => {
      const res = await addCustomFieldDef(selectedGarment, newLabel);
      if (!res.ok) {
        setError(res.error ?? "Could not add field");
        return;
      }
      setNewLabel("");
      router.refresh();
    });
  }

  function handleRename(id: string) {
    setError(null);
    startTransition(async () => {
      const res = await renameFieldDef(id, editingLabel);
      if (!res.ok) {
        setError(res.error ?? "Could not rename field");
        return;
      }
      setEditingId(null);
      setEditingLabel("");
      router.refresh();
    });
  }

  function handleToggleActive(field: MeasurementFieldDef) {
    setError(null);
    startTransition(async () => {
      const res = await toggleFieldDefActive(field.id, !field.is_active);
      if (!res.ok) {
        setError(res.error ?? "Could not update field");
        return;
      }
      router.refresh();
    });
  }

  function handleMove(id: string, direction: "up" | "down") {
    setError(null);
    startTransition(async () => {
      const res = await moveFieldDef(selectedGarment, id, direction);
      if (!res.ok) {
        setError(res.error ?? "Could not reorder field");
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <Link
          href="/more"
          className="inline-flex min-h-[36px] items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to More
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">
          Measurement Fields
        </h1>
        <p className="text-sm text-muted-foreground">
          Add, rename, reorder, or hide fields for each garment type.
        </p>
      </div>

      {/* Garment preset selector */}
      <div className="flex flex-wrap gap-2">
        {initialGarmentTypes.map((preset) => {
          const active = preset.key === selectedGarment;
          return (
            <Button
              key={preset.key}
              type="button"
              variant={active ? "default" : "outline"}
              onClick={() => {
                setSelectedGarment(preset.key);
                setEditingId(null);
                setError(null);
              }}
              className={`min-h-[44px] ${
                active
                  ? "bg-rose-900 hover:bg-rose-800 text-white"
                  : "bg-card"
              }`}
            >
              {preset.label}
            </Button>
          );
        })}
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      {/* Fields list */}
      <Card className="divide-y divide-stone-200 overflow-hidden">
        {fields.map((field, index) => {
          const isEditing = editingId === field.id;
          return (
            <div
              key={field.id}
              className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3 ${
                !field.is_active ? "bg-stone-50 opacity-65" : "bg-card"
              }`}
            >
              {isEditing ? (
                <div className="flex flex-1 items-center gap-2 min-w-[200px]">
                  <Input
                    value={editingLabel}
                    onChange={(e) => setEditingLabel(e.target.value)}
                    className="min-h-[44px] text-base"
                    autoFocus
                  />
                  <Button
                    type="button"
                    size="icon"
                    disabled={isPending}
                    onClick={() => handleRename(field.id)}
                    aria-label="Save name"
                    className="min-h-[44px] min-w-[44px] bg-rose-900 hover:bg-rose-800 text-white"
                  >
                    <Check className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    disabled={isPending}
                    onClick={() => setEditingId(null)}
                    aria-label="Cancel rename"
                    className="min-h-[44px] min-w-[44px]"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="font-medium truncate">{field.label}</span>
                    {field.is_custom && (
                      <Badge variant="secondary" className="text-xs">
                        Custom
                      </Badge>
                    )}
                    {!field.is_active && (
                      <Badge variant="outline" className="text-xs">
                        Hidden
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={isPending || index === 0}
                      onClick={() => handleMove(field.id, "up")}
                      aria-label={`Move ${field.label} up`}
                      className="min-h-[44px] min-w-[44px]"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={isPending || index === fields.length - 1}
                      onClick={() => handleMove(field.id, "down")}
                      aria-label={`Move ${field.label} down`}
                      className="min-h-[44px] min-w-[44px]"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={isPending}
                      onClick={() => {
                        setEditingId(field.id);
                        setEditingLabel(field.label);
                      }}
                      aria-label={`Rename ${field.label}`}
                      className="min-h-[44px] min-w-[44px]"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={isPending}
                      onClick={() => handleToggleActive(field)}
                      aria-label={
                        field.is_active
                          ? `Hide ${field.label}`
                          : `Show ${field.label}`
                      }
                      className="min-h-[44px] min-w-[44px]"
                    >
                      {field.is_active ? (
                        <Eye className="h-4 w-4" />
                      ) : (
                        <EyeOff className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </Card>

      {/* Add custom field */}
      <form onSubmit={handleAddField} className="flex items-center gap-2">
        <Input
          placeholder="Add custom field (e.g. Dart Point, Flare)..."
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
          className="min-h-[44px] bg-card text-base"
        />
        <Button
          type="submit"
          disabled={isPending || !newLabel.trim()}
          className="min-h-[44px] gap-2 shrink-0 bg-rose-900 hover:bg-rose-800 text-white"
        >
          <Plus className="h-4 w-4" />
          Add field
        </Button>
      </form>
    </div>
  );
}

