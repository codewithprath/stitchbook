export type KarigarJobStatus = "given" | "returned" | "paid";

export type KarigarRow = {
  id: string;
  name: string;
  phone: string | null;
  speciality: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  pending_amount?: number;
  active_jobs_count?: number;
};

export type KarigarWorkTypeRow = {
  id: string;
  name: string;
  default_rate: number;
  is_active: boolean;
};

export type KarigarJobRow = {
  id: string;
  karigar_id: string;
  karigar_name: string;
  karigar_phone: string | null;
  work_type_id: string;
  work_type_name: string;
  order_id: string | null;
  order_no: number | null;
  order_item_id: string | null;
  given_date: string;
  due_date: string | null;
  returned_date: string | null;
  quantity: number;
  rate: number;
  amount: number;
  status: KarigarJobStatus;
  paid_amount: number;
  balance: number;
  paid_date: string | null;
  payment_mode: "cash" | "upi" | "bank" | null;
  note: string | null;
  created_at: string;
};

export type KarigarPaymentRow = {
  id: string;
  job_id: string;
  karigar_id: string;
  karigar_name: string;
  work_type_name: string;
  order_no: number | null;
  amount: number;
  mode: "cash" | "upi" | "bank";
  paid_on: string;
  note: string | null;
  created_at: string;
};

export type KarigarDetailData = {
  karigar: KarigarRow;
  workTypes: KarigarWorkTypeRow[];
  jobs: KarigarJobRow[];
  payments: KarigarPaymentRow[];
  orders: Array<{ id: string; order_no: number; customer_name: string }>;
  summary: {
    totalWorkGiven: number;
    totalPaid: number;
    pendingToPay: number;
  };
};

export type KarigarsListData = {
  karigars: KarigarRow[];
  workTypes: KarigarWorkTypeRow[];
  orders: Array<{ id: string; order_no: number; customer_name: string }>;
};

export type KarigarDashboardSummary = {
  totalDues: number;
  unreturnedJobs: KarigarJobRow[];
};
