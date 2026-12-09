export type MeasurementUnit = "in" | "cm";

export type GarmentPresetKey = string;

export type GarmentTypeRecord = {
  id: string;
  key: string;
  label: string;
  sort_order: number;
  is_active: boolean;
  is_custom: boolean;
  created_at: string;
};

export type MeasurementFieldDef = {
  id: string;
  garment_type: string;
  key: string;
  label: string;
  hint?: string | null;
  sort_order: number;
  is_custom: boolean;
  is_active: boolean;
};

export type MeasurementValueItem = {
  field_key: string;
  values: number[];
};

export type MeasurementSetWithValues = {
  id: string;
  customer_id: string;
  garment_type: string;
  unit: MeasurementUnit;
  measured_on: string;
  notes: string | null;
  created_at: string;
  values: MeasurementValueItem[];
};
