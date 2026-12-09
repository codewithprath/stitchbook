export type JewelleryCategoryRow = {
  id: string;
  key: string;
  label: string;
  sort_order: number;
  is_custom: boolean;
};

export type JewelleryItemRow = {
  id: string;
  name: string;
  category: string;
  item_code: string | null;
  photo_path: string | null;
  photo_url: string | null;
  purchase_price: number;
  selling_price: number;
  quantity_in_stock: number;
  low_stock_level: number;
  notes: string | null;
  is_active: boolean;
  created_at: string;
};

export type JewelleryPurchaseRow = {
  id: string;
  item_id: string;
  item_name: string;
  supplier_name: string;
  purchase_date: string;
  quantity: number;
  unit_cost: number;
  total_cost: number;
  note: string | null;
  created_at: string;
};

export type JewellerySaleRow = {
  id: string;
  item_id: string;
  item_name: string;
  sale_date: string;
  quantity: number;
  selling_price: number;
  cost_price: number;
  profit: number;
  channel: string;
  customer_id: string | null;
  customer_name: string | null;
  mode: "cash" | "upi" | "bank";
  payment_status: "paid" | "pending";
  amount_received: number;
  note: string | null;
  created_at: string;
};

export type JewelleryPageData = {
  month: string;
  items: JewelleryItemRow[];
  categories: JewelleryCategoryRow[];
  purchases: JewelleryPurchaseRow[];
  sales: JewellerySaleRow[];
  customers: Array<{ id: string; name: string }>;
  summary: {
    stockValueAtCost: number;
    salesThisMonth: number;
    profitThisMonth: number;
    pendingPaymentsFromBuyers: number;
  };
};
