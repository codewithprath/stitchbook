import type {
  GarmentTypeRecord,
  MeasurementFieldDef,
  MeasurementSetWithValues,
} from "@/features/measurements/types";

export type CustomerRow = {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  notes: string | null;
  created_at: string;
  pending_balance?: number;
};

export type OrderStatus =
  | "received"
  | "cutting"
  | "stitching"
  | "ready"
  | "delivered";

export type CustomerOrderSummary = {
  id: string;
  order_no: number;
  order_date: string;
  delivery_date: string | null;
  status: OrderStatus;
  is_urgent: boolean;
  discount: number;
  total_amount: number;
  paid_amount: number;
  balance: number;
};

export type CustomerDetailData = {
  customer: CustomerRow;
  stats: {
    totalOrders: number;
    totalSpent: number;
    totalPaid: number;
    pendingBalance: number;
  };
  orders: CustomerOrderSummary[];
  measurementSets: MeasurementSetWithValues[];
  fieldDefs: MeasurementFieldDef[];
  garmentTypes: GarmentTypeRecord[];
};

