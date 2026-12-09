export type FestivalDate = {
  date: string; // YYYY-MM-DD
  name: string;
};

export type BoutiqueSettings = {
  boutique_name: string;
  logo_url: string | null;
  upi_id: string | null;
  phone: string | null;
  address: string | null;
  receipt_footer: string | null;
  starting_order_no: number;
  max_orders_per_day: number;
  festival_dates: FestivalDate[];
  msg_ready_template: string;
  msg_balance_template: string;
  msg_reminder_template: string;
};
