export type ConfidenceLevel = "high" | "medium" | "low";

export type ExtractedField<T> = {
  value: T;
  confidence: ConfidenceLevel;
};

export type ExtractedMeasurement = {
  fieldKey: string;
  label: string;
  values: number[];
  confidence: ConfidenceLevel;
};

export type ExtractedOrderItem = {
  garmentType: string;
  description: string;
  designNote: string;
  price: number;
  confidence: ConfidenceLevel;
};

export type ExtractedSlipData = {
  readable: boolean;
  unreadableReason?: string | null;
  customerName: ExtractedField<string | null>;
  phone: ExtractedField<string | null>;
  orderNumber: ExtractedField<string | null>;
  orderDate: ExtractedField<string | null>;
  deliveryDate: ExtractedField<string | null>;
  paidDate: ExtractedField<string | null>;
  garmentType: ExtractedField<string>;
  measurements: ExtractedMeasurement[];
  items: ExtractedOrderItem[];
  total: ExtractedField<number | null>;
  advance: ExtractedField<number | null>;
  paymentMode: ExtractedField<"cash" | "upi" | "bank" | null>;
  notes: ExtractedField<string | null>;
};

