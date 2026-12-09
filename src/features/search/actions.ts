"use server";

import { createClient } from "@/lib/supabase/server";

export type GlobalSearchResult = {
  customers: Array<{
    id: string;
    name: string;
    phone: string | null;
  }>;
  orders: Array<{
    id: string;
    order_no: number;
    status: string;
    customer_id: string;
    customer_name: string;
  }>;
};

export async function globalSearch(rawQuery: string): Promise<GlobalSearchResult> {
  const q = rawQuery.trim();
  if (!q) {
    return { customers: [], orders: [] };
  }

  const supabase = await createClient();
  const safePattern = q.replace(/[%_]/g, "");

  const customerPromise = supabase
    .from("customers")
    .select("id, name, phone")
    .or(`name.ilike.%${safePattern}%,phone.ilike.%${safePattern}%`)
    .order("name", { ascending: true })
    .limit(6);

  const numericPart = q.replace(/^#/, "").trim();
  const orderNo = /^\d+$/.test(numericPart) ? Number(numericPart) : null;

  const orderPromise =
    orderNo !== null
      ? supabase
          .from("orders")
          .select("id, order_no, status, customer_id, customers(name)")
          .eq("order_no", orderNo)
          .limit(6)
      : Promise.resolve({ data: [] });

  const [{ data: customers }, { data: orders }] = await Promise.all([
    customerPromise,
    orderPromise,
  ]);

  return {
    customers: (customers ?? []) as GlobalSearchResult["customers"],
    orders: (orders ?? []).map((o) => {
      const cust = o.customers as { name?: string } | { name?: string }[] | null;
      const customerName = Array.isArray(cust)
        ? (cust[0]?.name ?? "Unknown")
        : (cust?.name ?? "Unknown");
      return {
        id: o.id as string,
        order_no: o.order_no as number,
        status: o.status as string,
        customer_id: o.customer_id as string,
        customer_name: customerName,
      };
    }),
  };
}

