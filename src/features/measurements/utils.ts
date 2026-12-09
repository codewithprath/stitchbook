import type { MeasurementUnit } from "@/features/measurements/types";

export const COMMON_MEASUREMENT_FIELDS: Array<{ key: string; label: string }> = [
  { key: "full_length", label: "Full Length" },
  { key: "shoulder", label: "Shoulder" },
  { key: "bust", label: "Bust" },
  { key: "waist", label: "Waist" },
  { key: "hip", label: "Hip" },
  { key: "sleeve_length", label: "Sleeve Length" },
];

export function formatGarmentKeyFallback(garmentType: string): string {
  if (!garmentType) return "";
  return garmentType
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getGarmentLabel(
  garmentType: string,
  garmentTypes?: Array<{ key: string; label: string }>
): string {
  if (garmentTypes && garmentTypes.length > 0) {
    const found = garmentTypes.find((g) => g.key === garmentType);
    if (found) return found.label;
  }
  return formatGarmentKeyFallback(garmentType);
}

export function slugifyGarmentKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

const CM_PER_INCH = 2.54;

/**
 * Convert a measurement value between inches and centimetres.
 * Rounds to 2 decimal places for clean display (supports 0.25 / 0.5 / 0.75 in).
 */
export function convertMeasurement(
  value: number,
  from: MeasurementUnit,
  to: MeasurementUnit
): number {
  if (from === to) return roundTwo(value);
  const converted =
    from === "in" ? value * CM_PER_INCH : value / CM_PER_INCH;
  return roundTwo(converted);
}

export function roundTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Format an array of numeric values like [16.5, 13] -> "16.5 / 13".
 */
export function formatMeasurementValues(
  values: number[],
  fromUnit: MeasurementUnit,
  displayUnit: MeasurementUnit
): string {
  if (!values || values.length === 0) return "—";
  return values
    .map((v) => convertMeasurement(v, fromUnit, displayUnit))
    .join(" / ");
}
