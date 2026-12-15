"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as XLSX from "xlsx";
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Download,
  FileSpreadsheet,
  Gem,
  Plus,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateDDMMYYYY, formatINR } from "@/lib/format";
import { createExpense, deleteExpense } from "@/features/reports/actions";
import type { ReportsData } from "@/features/reports/types";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

function exportWorkbook(
  filename: string,
  sheets: Array<{ name: string; rows: Record<string, unknown>[] }>
) {
  const wb = XLSX.utils.book_new();
  for (const sheet of sheets) {
    const ws = XLSX.utils.json_to_sheet(
      sheet.rows.length > 0 ? sheet.rows : [{ Info: "No records" }]
    );
    XLSX.utils.book_append_sheet(wb, ws, sheet.name.slice(0, 31));
  }
  XLSX.writeFile(wb, filename);
}

export function ReportsClient({ data }: { data: ReportsData }) {
  const router = useRouter();
  const [garmentScope, setGarmentScope] = useState<"all" | "month">("all");
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [expTitle, setExpTitle] = useState("");
  const [expCategory, setExpCategory] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expDate, setExpDate] = useState(`${data.month}-01`);
  const [expNote, setExpNote] = useState("");
  const [expError, setExpError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const garmentRows =
    garmentScope === "all"
      ? data.popularGarmentsAll
      : data.popularGarmentsMonth;

  function handleMonthChange(nextMonth: string) {
    if (!nextMonth) return;
    router.push(`/reports?month=${nextMonth}`);
  }

  function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    setExpError(null);
    const amount = Number(expAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setExpError("Enter a valid positive amount.");
      return;
    }

    startTransition(async () => {
      const res = await createExpense({
        title: expTitle,
        category: expCategory || undefined,
        amount,
        expenseDate: expDate,
        note: expNote || undefined,
      });

      if (!res.ok) {
        setExpError(res.error ?? "Could not save investment.");
        return;
      }

      setExpenseOpen(false);
      setExpTitle("");
      setExpCategory("");
      setExpAmount("");
      setExpNote("");
      router.refresh();
    });
  }

  function handleDeleteExpense(id: string) {
    startTransition(async () => {
      await deleteExpense(id);
      router.refresh();
    });
  }

  function handleExportAllExcel() {
    exportWorkbook(`StitchBook-Report-${data.month}.xlsx`, [
      {
        name: "Summary",
        rows: [
          {
            Month: data.month,
            Tailoring_Income_INR: data.orderIncomeTotal,
            Jewellery_Sales_INR: data.jewellerySalesTotal,
            Jewellery_Cost_INR: data.jewelleryCostTotal,
            Jewellery_Profit_INR: data.jewelleryProfitTotal,
            Jewellery_Stock_Bought_INR: data.jewelleryBoughtThisMonth,
            Karigar_Payments_INR: data.karigarPaymentsTotal,
            Karigar_Dues_Pending_INR: data.karigarDuesPending,
            Cash_INR: data.incomeByMode.cash,
            UPI_INR: data.incomeByMode.upi,
            Bank_INR: data.incomeByMode.bank,
            Investments_INR: data.expensesTotal,
            Net_Profit_INR: data.netProfit,
          },
        ],
      },
      {
        name: "Popular Garments",
        rows: garmentRows.map((g) => ({
          Garment: g.label,
          Orders_Count: g.count,
          Revenue_INR: g.revenue,
        })),
      },
      {
        name: "Top Customers",
        rows: data.topCustomers.map((c, idx) => ({
          Rank: idx + 1,
          Name: c.name,
          Phone: c.phone ?? "",
          Orders: c.orders_count,
          Total_Spent_INR: c.total_spent,
          Total_Paid_INR: c.total_paid,
          Pending_Balance_INR: c.pending_balance,
        })),
      },
      {
        name: "Order Payments",
        rows: data.monthlyPayments.map((p) => ({
          Date: p.paid_on,
          Order_No: p.order_no ?? "",
          Customer: p.customer_name,
          Mode: p.mode.toUpperCase(),
          Amount_INR: p.amount,
          Note: p.note ?? "",
        })),
      },
      {
        name: "Jewellery Items",
        rows: data.jewelleryItems.map((i) => ({
          Name: i.name,
          Category: i.category,
          Code: i.item_code ?? "",
          Purchase_Price_INR: i.purchase_price,
          Selling_Price_INR: i.selling_price,
          Stock_Qty: i.quantity_in_stock,
          Low_Stock_Level: i.low_stock_level,
        })),
      },
      {
        name: "Jewellery Purchases",
        rows: data.jewelleryPurchases.map((p) => ({
          Date: p.purchase_date,
          Item: p.item_name,
          Supplier: p.supplier_name,
          Quantity: p.quantity,
          Unit_Cost_INR: p.unit_cost,
          Total_Cost_INR: p.total_cost,
          Note: p.note ?? "",
        })),
      },
      {
        name: "Jewellery Sales",
        rows: data.jewellerySales.map((s) => ({
          Date: s.sale_date,
          Item: s.item_name,
          Channel: s.channel,
          Quantity: s.quantity,
          Selling_Price_INR: s.selling_price,
          Cost_Price_INR: s.cost_price,
          Profit_INR: s.profit,
          Status: s.payment_status,
          Mode: s.mode.toUpperCase(),
          Customer: s.customer_name ?? "",
        })),
      },
      {
        name: "Karigar Jobs",
        rows: data.karigarJobs.map((j) => ({
          Given_Date: j.given_date,
          Due_Date: j.due_date ?? "",
          Karigar: j.karigar_name,
          Work_Type: j.work_type_name,
          Order_No: j.order_no ?? "",
          Quantity: j.quantity,
          Rate_INR: j.rate,
          Amount_INR: j.amount,
          Paid_INR: j.paid_amount,
          Balance_INR: j.balance,
          Status: j.status,
        })),
      },
      {
        name: "Karigar Payments",
        rows: data.karigarPayments.map((p) => ({
          Paid_Date: p.paid_on,
          Karigar: p.karigar_name,
          Work_Type: p.work_type_name,
          Order_No: p.order_no ?? "",
          Mode: p.mode.toUpperCase(),
          Amount_INR: p.amount,
          Note: p.note ?? "",
        })),
      },
      {
        name: "Investments",
        rows: data.monthlyExpenses.map((e) => ({
          Date: e.expense_date,
          Title: e.title,
          Category: e.category ?? "",
          Amount_INR: e.amount,
          Note: e.note ?? "",
        })),
      },
    ]);
  }

  return (
    <div className="space-y-6">
      {/* Header + Month Picker Pill + Gold Export Pill */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
            Reports
          </h1>
          <p className="text-sm text-muted-foreground">
            Income, investments, garment trends, and Excel exports
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            id="report-month"
            aria-label="Select month"
            type="month"
            value={data.month}
            onChange={(e) => handleMonthChange(e.target.value)}
            className="w-auto rounded-full bg-card px-4 text-sm font-semibold"
          />
          <Button
            type="button"
            variant="secondary"
            onClick={handleExportAllExcel}
            className="gap-2 font-semibold"
          >
            <Download className="h-4 w-4" />
            Export to Excel
          </Button>
        </div>
      </div>

      {/* 1. Monthly Summary Cards */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">
            Monthly Summary ({data.month})
          </h2>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setExpDate(`${data.month}-01`);
              setExpError(null);
              setExpenseOpen(true);
            }}
            className="gap-1.5 bg-card"
          >
            <Plus className="h-4 w-4" />
            Add investment
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Tailoring Income
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              <p className="text-2xl font-bold text-[#22C55E]">
                {formatINR(data.orderIncomeTotal)}
              </p>
              <p className="text-xs text-muted-foreground">
                Cash {formatINR(data.incomeByMode.cash)} · UPI{" "}
                {formatINR(data.incomeByMode.upi)} · Bank{" "}
                {formatINR(data.incomeByMode.bank)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Investments
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-foreground">
                {formatINR(data.expensesTotal)}
              </p>
              <p className="text-xs text-muted-foreground">
                {data.monthlyExpenses.length}{" "}
                {data.monthlyExpenses.length === 1 ? "entry" : "entries"}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Net Profit
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p
                className={`text-2xl font-bold ${data.netProfit >= 0
                    ? "text-[#7A1F48] dark:text-[#D4AF37]"
                    : "text-[#EF4444]"
                  }`}
              >
                {formatINR(data.netProfit)}
              </p>
              <p className="text-xs text-muted-foreground">
                Tailoring income + jewellery profit − karigar payments − investments
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Monthly Summary Breakdown + Jewellery Section */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="rounded-[24px]">
            <CardHeader className="pb-2">
              <CardTitle className="font-serif text-base">
                Monthly Summary ({data.month})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tailoring income</span>
                <span className="font-semibold">
                  {formatINR(data.orderIncomeTotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Jewellery sales</span>
                <span className="font-semibold">
                  {formatINR(data.jewellerySalesTotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Jewellery cost (COGS)
                </span>
                <span className="font-semibold">
                  {formatINR(data.jewelleryCostTotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Jewellery profit</span>
                <span className="font-semibold text-[#7A1F48] dark:text-[#D4AF37]">
                  {formatINR(data.jewelleryProfitTotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Karigar payments (cost)
                </span>
                <span className="font-semibold">
                  {formatINR(data.karigarPaymentsTotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Investments</span>
                <span className="font-semibold">
                  {formatINR(data.expensesTotal)}
                </span>
              </div>
              <div className="flex justify-between border-t border-border pt-2 font-bold">
                <span>Net profit</span>
                <span
                  className={
                    data.netProfit >= 0
                      ? "text-[#7A1F48] dark:text-[#D4AF37]"
                      : "text-[#EF4444]"
                  }
                >
                  {formatINR(data.netProfit)}
                </span>
              </div>
              <p className="rounded-xl bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                Info: Jewellery stock bought this month:{" "}
                <strong className="text-foreground">
                  {formatINR(data.jewelleryBoughtThisMonth)}
                </strong>{" "}
                · Karigar dues pending:{" "}
                <strong className="text-foreground">
                  {formatINR(data.karigarDuesPending)}
                </strong>{" "}
                (neither counted in net profit)
              </p>
            </CardContent>
          </Card>

          <Card className="rounded-[24px]">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 font-serif text-base">
                <Gem className="h-4 w-4 text-[#7A1F48] dark:text-[#D4AF37]" />
                Jewellery ({data.month})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-center">
                <div className="rounded-2xl bg-muted/40 p-2.5">
                  <p className="text-[11px] text-muted-foreground">Sales</p>
                  <p className="text-sm font-bold">
                    {formatINR(data.jewellerySalesTotal)}
                  </p>
                </div>
                <div className="rounded-2xl bg-muted/40 p-2.5">
                  <p className="text-[11px] text-muted-foreground">COGS</p>
                  <p className="text-sm font-bold">
                    {formatINR(data.jewelleryCostTotal)}
                  </p>
                </div>
                <div className="rounded-2xl bg-muted/40 p-2.5">
                  <p className="text-[11px] text-muted-foreground">Profit</p>
                  <p className="text-sm font-bold text-[#7A1F48] dark:text-[#D4AF37]">
                    {formatINR(data.jewelleryProfitTotal)}
                  </p>
                </div>
                <div className="rounded-2xl bg-muted/40 p-2.5">
                  <p className="text-[11px] text-muted-foreground">Units</p>
                  <p className="text-sm font-bold">{data.jewelleryUnitsSold}</p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                <div className="space-y-1.5">
                  <p className="font-semibold text-muted-foreground">
                    Best-Selling Items
                  </p>
                  {data.jewelleryBestSellers.length === 0 ? (
                    <p className="text-muted-foreground">No sales this month</p>
                  ) : (
                    data.jewelleryBestSellers.slice(0, 4).map((b) => (
                      <div key={b.label} className="flex justify-between gap-2">
                        <span className="truncate font-medium">
                          {b.label} ({b.units})
                        </span>
                        <span className="shrink-0 font-semibold text-[#7A1F48] dark:text-[#D4AF37]">
                          {formatINR(b.profit)}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <div className="space-y-1.5">
                  <p className="font-semibold text-muted-foreground">
                    Profit by Channel
                  </p>
                  {data.jewelleryByChannel.length === 0 ? (
                    <p className="text-muted-foreground">No sales this month</p>
                  ) : (
                    data.jewelleryByChannel.map((c) => (
                      <div key={c.label} className="flex justify-between gap-2">
                        <span className="truncate font-medium">
                          {c.label} ({c.units})
                        </span>
                        <span className="shrink-0 font-semibold text-[#7A1F48] dark:text-[#D4AF37]">
                          {formatINR(c.profit)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Karigar Section */}
        <Card className="rounded-[24px]">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="font-serif text-base">
                Karigar Costs ({data.month})
              </CardTitle>
              <span className="text-xs font-semibold text-muted-foreground">
                Pending dues: {formatINR(data.karigarDuesPending)}
              </span>
            </div>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 text-xs">
            <div className="space-y-1.5">
              <p className="font-semibold text-muted-foreground">
                Paid per Karigar
              </p>
              {data.karigarPaidByWorker.length === 0 ? (
                <p className="text-muted-foreground">No payments this month</p>
              ) : (
                data.karigarPaidByWorker.map((row) => (
                  <div key={row.label} className="flex justify-between gap-2">
                    <span className="truncate font-medium">{row.label}</span>
                    <span className="shrink-0 font-semibold">
                      {formatINR(row.amount)}
                    </span>
                  </div>
                ))
              )}
            </div>
            <div className="space-y-1.5">
              <p className="font-semibold text-muted-foreground">
                Paid by Work Type
              </p>
              {data.karigarPaidByWorkType.length === 0 ? (
                <p className="text-muted-foreground">No payments this month</p>
              ) : (
                data.karigarPaidByWorkType.map((row) => (
                  <div key={row.label} className="flex justify-between gap-2">
                    <span className="truncate font-medium">{row.label}</span>
                    <span className="shrink-0 font-semibold">
                      {formatINR(row.amount)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        {data.monthlyExpenses.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">
                Investments in {data.month}
              </CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {data.monthlyExpenses.map((exp) => (
                <div
                  key={exp.id}
                  className="flex items-center justify-between gap-2 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium truncate">{exp.title}</span>
                      {exp.category && (
                        <Badge variant="secondary" className="rounded-full text-xs">
                          {exp.category}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {formatDateDDMMYYYY(exp.expense_date)}
                      {exp.note ? ` · ${exp.note}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-semibold">
                      {formatINR(exp.amount)}
                    </span>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      disabled={isPending}
                      onClick={() => handleDeleteExpense(exp.id)}
                      aria-label={`Delete ${exp.title}`}
                      className="text-muted-foreground hover:text-[#EF4444]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </section>

      {/* 2. Most Popular Garment Types (Plum & Rose Bar Chart) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <TrendingUp className="h-5 w-5 text-[#7A1F48] dark:text-[#F3B7CE]" />
            Popular Garment Types
          </h2>

          <div className="inline-flex rounded-full border border-border bg-muted p-1">
            <button
              type="button"
              onClick={() => setGarmentScope("all")}
              className={`min-h-[34px] rounded-full px-3.5 text-xs font-semibold ${garmentScope === "all"
                  ? "bg-[#7A1F48] text-white"
                  : "text-muted-foreground"
                }`}
            >
              All time
            </button>
            <button
              type="button"
              onClick={() => setGarmentScope("month")}
              className={`min-h-[34px] rounded-full px-3.5 text-xs font-semibold ${garmentScope === "month"
                  ? "bg-[#7A1F48] text-white"
                  : "text-muted-foreground"
                }`}
            >
              {data.month}
            </button>
          </div>
        </div>

        <Card>
          <CardContent className="pt-5 space-y-4">
            {garmentRows.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No garment items recorded for this period.
              </p>
            ) : (
              <>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={200}>
                    <BarChart
                      data={garmentRows}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                    >
                      <XAxis
                        type="number"
                        allowDecimals={false}
                        tick={{ fontSize: 12, fill: "currentColor" }}
                      />
                      <YAxis
                        dataKey="label"
                        type="category"
                        width={96}
                        tick={{ fontSize: 12, fill: "currentColor" }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "var(--card)",
                          borderColor: "var(--border)",
                          color: "var(--card-foreground)",
                          borderRadius: "12px",
                        }}
                      />
                      <Bar dataKey="count" name="Items" radius={[0, 8, 8, 0]}>
                        {garmentRows.map((entry, idx) => (
                          <Cell
                            key={entry.garment_type}
                            fill={idx % 2 === 0 ? "#7A1F48" : "#B84C74"}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Garment</TableHead>
                      <TableHead className="text-right">Count</TableHead>
                      <TableHead className="text-right">Revenue</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {garmentRows.map((g) => (
                      <TableRow key={g.garment_type}>
                        <TableCell className="font-medium">{g.label}</TableCell>
                        <TableCell className="text-right">{g.count}</TableCell>
                        <TableCell className="text-right font-semibold">
                          {formatINR(g.revenue)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </>
            )}
          </CardContent>
        </Card>
      </section>

      {/* 3. Top Customers with Rank, Avatar & Amount */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Top Customers</h2>
        <Card>
          <CardContent className="pt-4 space-y-2.5">
            {data.topCustomers.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No customer orders yet.
              </p>
            ) : (
              data.topCustomers.map((c, idx) => (
                <Link
                  key={c.id}
                  href={`/customers/${c.id}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-background/50 px-3.5 py-2.5 transition-colors hover:bg-accent/40"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 text-xs font-bold text-[#D4AF37]">
                      #{idx + 1}
                    </span>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F9E8EE] dark:bg-[#361928] text-xs font-bold text-[#7A1F48] dark:text-[#F3B7CE]">
                      {getInitials(c.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-sm">{c.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {c.orders_count}{" "}
                        {c.orders_count === 1 ? "order" : "orders"}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-bold text-sm">
                      {formatINR(c.total_spent)}
                    </p>
                    {c.pending_balance > 0 && (
                      <p className="text-[11px] font-medium text-[#EF4444]">
                        Due {formatINR(c.pending_balance)}
                      </p>
                    )}
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </section>

      {/* 4. Full Data Exports */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <FileSpreadsheet className="h-5 w-5 text-[#7A1F48] dark:text-[#F3B7CE]" />
            Full Data Exports (.xlsx)
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() =>
              exportWorkbook("StitchBook-All-Customers.xlsx", [
                {
                  name: "Customers",
                  rows: data.exportCustomers.map((c) => ({
                    Name: c.name,
                    Phone: c.phone,
                    Address: c.address,
                    Notes: c.notes,
                    Added_On: c.created_at,
                  })),
                },
              ])
            }
            className="gap-2 font-semibold"
          >
            <Download className="h-4 w-4" />
            All Customers ({data.exportCustomers.length})
          </Button>

          <Button
            type="button"
            variant="secondary"
            onClick={() =>
              exportWorkbook("StitchBook-All-Orders.xlsx", [
                {
                  name: "Orders",
                  rows: data.exportOrders.map((o) => ({
                    Order_No: o.order_no,
                    Customer: o.customer_name,
                    Phone: o.customer_phone,
                    Order_Date: o.order_date,
                    Delivery_Date: o.delivery_date,
                    Status: o.status,
                    Urgent: o.is_urgent,
                    Items: o.items_count,
                    Subtotal_INR: o.subtotal,
                    Discount_INR: o.discount,
                    Total_INR: o.total,
                    Paid_INR: o.paid,
                    Balance_INR: o.balance,
                    Paid_Date: o.paid_date,
                  })),
                },
              ])
            }
            className="gap-2 font-semibold"
          >
            <Download className="h-4 w-4" />
            All Orders ({data.exportOrders.length})
          </Button>
        </CardContent>
      </Card>

      {/* Add Expense Dialog */}
      <Dialog open={expenseOpen} onOpenChange={setExpenseOpen}>
        <DialogContent className="sm:max-w-md rounded-[24px]">
          <DialogHeader>
            <DialogTitle>Add Investment</DialogTitle>
            <DialogDescription>
              Record boutique costs such as lining, thread, rent, or helpers.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddExpense} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="exp-title">Title *</Label>
              <Input
                id="exp-title"
                placeholder="e.g. Cotton lining rolls"
                value={expTitle}
                onChange={(e) => setExpTitle(e.target.value)}
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="exp-amount">Amount (₹) *</Label>
                <Input
                  id="exp-amount"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0.01"
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="exp-date">Date *</Label>
                <Input
                  id="exp-date"
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="exp-cat">Category (optional)</Label>
              <Input
                id="exp-cat"
                placeholder="e.g. Thread, Lining, Rent"
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="exp-note">Note (optional)</Label>
              <Input
                id="exp-note"
                value={expNote}
                onChange={(e) => setExpNote(e.target.value)}
              />
            </div>

            {expError && (
              <p role="alert" className="text-sm text-[#EF4444]">
                {expError}
              </p>
            )}

            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => setExpenseOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Saving..." : "Save investment"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
