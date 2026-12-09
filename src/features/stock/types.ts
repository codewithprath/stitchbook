export type ProductCategory = "fabric" | "top" | "kurti" | "accessory";

export const PRODUCT_CATEGORIES: Array<{
  value: ProductCategory;
  label: string;
}> = [
  { value: "fabric", label: "Fabric" },
  { value: "top", label: "Top" },
  { value: "kurti", label: "Kurti" },
  { value: "accessory", label: "Accessory" },
];

export type ProductRow = {
  id: string;
  name: string;
  category: ProductCategory;
  unit: string;
  cost_price: number;
  selling_price: number;
  quantity_in_stock: number;
  low_stock_level: number;
};

export type StockTransactionRow = {
  id: string;
  product_id: string;
  product_name: string;
  product_unit: string;
  type: "sale" | "restock";
  quantity: number;
  unit_price: number;
  total_amount: number;
  mode: "cash" | "upi" | "bank";
  customer_name: string | null;
  tx_date: string;
  note: string | null;
};

