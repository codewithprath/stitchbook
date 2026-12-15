import type { OrderStatus } from "@/features/customers/types";
import type { OrderItemPhotoRow } from "@/features/designs/types";

export type OrderItemRow = {
  id: string;
  order_id: string;
  garment_type: string;
  description: string | null;
  design_note: string | null;
  price: number;
  measurement_set_id: string | null;
  measurement_set?: {
    id: string;
    garment_type: string;
    unit: "in" | "cm";
    measured_on: string;
    measurement_values?: Array<{
      field_key: string;
      values: number[];
    }>;
  } | null;
  photos: OrderItemPhotoRow[];
};

export type OrderExtraRow = {
  id: string;
  order_id: string;
  order_item_id: string | null;
  name: string;
  quantity: number;
  unit_price: number;
  created_at: string;
};

export type OrderPaymentRow = {
  id: string;
  order_id: string;
  amount: number;
  mode: "cash" | "upi" | "bank";
  paid_on: string;
  note: string | null;
};

export type OrderListItem = {
  id: string;
  order_no: number;
  customer_id: string;
  customer_name: string;
  customer_phone: string | null;
  order_date: string;
  delivery_date: string | null;
  status: OrderStatus;
  is_urgent: boolean;
  discount: number;
  items_count: number;
  items_summary: string;
  total_amount: number;
  paid_amount: number;
  balance: number;
};

export type OrderDetailData = {
  id: string;
  order_no: number;
  customer_id: string;
  customer_name: string;
  customer_phone: string | null;
  order_date: string;
  delivery_date: string | null;
  status: OrderStatus;
  is_urgent: boolean;
  discount: number;
  paid_date: string | null;
  created_at: string;
  items: OrderItemRow[];
  extras: OrderExtraRow[];
  payments: OrderPaymentRow[];
  items_total: number;
  extras_total: number;
  subtotal: number;
  total_amount: number;
  paid_amount: number;
  balance: number;
};

export type CustomerMeasurementOption = {
  id: string;
  garment_type: string;
  unit: "in" | "cm";
  measured_on: string;
};

