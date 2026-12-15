export type ExpenseRow = {
  id: string;
  title: string;
  category: string | null;
  amount: number;
  expense_date: string;
  note: string | null;
};

export type ReportPaymentRow = {
  id: string;
  order_no: number | null;
  customer_name: string;
  amount: number;
  mode: "cash" | "upi" | "bank";
  paid_on: string;
  note: string | null;
};

export type GarmentPopularityRow = {
  garment_type: string;
  label: string;
  count: number;
  revenue: number;
};

export type TopCustomerRow = {
  id: string;
  name: string;
  phone: string | null;
  orders_count: number;
  total_spent: number;
  total_paid: number;
  pending_balance: number;
};

export type ExportCustomerRow = {
  name: string;
  phone: string;
  address: string;
  notes: string;
  created_at: string;
};

export type ExportOrderRow = {
  order_no: number;
  customer_name: string;
  customer_phone: string;
  order_date: string;
  delivery_date: string;
  status: string;
  is_urgent: string;
  items_count: number;
  subtotal: number;
  discount: number;
  total: number;
  paid: number;
  balance: number;
  paid_date: string;
};

import type {
  JewelleryItemRow,
  JewelleryPurchaseRow,
  JewellerySaleRow,
} from "@/features/jewellery/types";
import type {
  KarigarJobRow,
  KarigarPaymentRow,
} from "@/features/karigars/types";

export type KarigarBreakdownRow = {
  label: string;
  amount: number;
};

export type JewelleryBreakdownRow = {
  label: string;
  units: number;
  sales: number;
  profit: number;
};

export type ReportsData = {
  month: string; // YYYY-MM
  orderIncomeTotal: number;
  incomeTotal: number;
  incomeByMode: { cash: number; upi: number; bank: number };
  expensesTotal: number;
  jewellerySalesTotal: number;
  jewelleryCostTotal: number;
  jewelleryProfitTotal: number;
  jewelleryUnitsSold: number;
  jewelleryBoughtThisMonth: number;
  jewelleryBestSellers: JewelleryBreakdownRow[];
  jewelleryByChannel: JewelleryBreakdownRow[];
  jewelleryItems: JewelleryItemRow[];
  jewelleryPurchases: JewelleryPurchaseRow[];
  jewellerySales: JewellerySaleRow[];
  karigarPaymentsTotal: number;
  karigarDuesPending: number;
  karigarPaidByWorker: KarigarBreakdownRow[];
  karigarPaidByWorkType: KarigarBreakdownRow[];
  karigarJobs: KarigarJobRow[];
  karigarPayments: KarigarPaymentRow[];
  netProfit: number;
  monthlyPayments: ReportPaymentRow[];
  monthlyExpenses: ExpenseRow[];
  popularGarmentsAll: GarmentPopularityRow[];
  popularGarmentsMonth: GarmentPopularityRow[];
  topCustomers: TopCustomerRow[];
  exportCustomers: ExportCustomerRow[];
  exportOrders: ExportOrderRow[];
};

