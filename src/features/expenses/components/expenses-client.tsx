"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  Home,
  Layers,
  Plus,
  Receipt,
  Scissors,
  Sparkles,
  Trash2,
  Zap,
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
import { formatDateDDMMYYYY, formatINR } from "@/lib/format";
import { compressImageFile } from "@/lib/image-compress";
import { createClient } from "@/lib/supabase/client";
import {
  addExpenseItem,
  removeExpenseItem,
  type ExpensesPageData,
} from "@/features/expenses/actions";

const EXPENSE_CATEGORIES = [
  "Thread",
  "Lining",
  "Rent",
  "Tailor",
  "Electricity",
  "Other",
];

function getCategoryIcon(category: string) {
  switch (category.toLowerCase()) {
    case "thread":
      return Scissors;
    case "lining":
      return Layers;
    case "rent":
      return Home;
    case "electricity":
      return Zap;
    case "tailor":
      return Sparkles;
    default:
      return Receipt;
  }
}

function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function ExpensesClient({ data }: { data: ExpensesPageData }) {
  const router = useRouter();
  const [catFilter, setCatFilter] = useState<string>("All");
  const [addOpen, setAddOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Thread");
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(todayISO());
  const [note, setNote] = useState("");
  const [receiptUrl, setReceiptUrl] = useState<string | undefined>(undefined);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const filteredExpenses = useMemo(() => {
    if (catFilter === "All") return data.expenses;
    return data.expenses.filter(
      (e) => e.category.toLowerCase() === catFilter.toLowerCase()
    );
  }, [data.expenses, catFilter]);

  function handleMonthChange(nextMonth: string) {
    if (!nextMonth) return;
    router.push(`/investments?month=${nextMonth}`);
  }

  function handleReceiptUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setError(null);
    startTransition(async () => {
      try {
        const compressed = await compressImageFile(file);
        const path = `expenses/receipt-${Date.now()}.jpg`;
        const supabase = createClient();
        const { error: uploadError } = await supabase.storage
          .from("boutique-assets")
          .upload(path, compressed, {
            contentType: "image/jpeg",
            upsert: false,
          });

        if (uploadError) {
          setError(uploadError.message);
          return;
        }

        const {
          data: { publicUrl },
        } = supabase.storage.from("boutique-assets").getPublicUrl(path);
        setReceiptUrl(publicUrl);
      } catch {
        setError("Could not process receipt photo.");
      }
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setError("Enter a valid positive amount.");
      return;
    }

    startTransition(async () => {
      const res = await addExpenseItem({
        title,
        category,
        amount: num,
        expenseDate,
        note: note || undefined,
        receiptUrl,
      });

      if (!res.ok) {
        setError(res.error ?? "Could not save investment.");
        return;
      }

      setAddOpen(false);
      setTitle("");
      setAmount("");
      setNote("");
      setReceiptUrl(undefined);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
            Investments
          </h1>
          <p className="text-sm text-muted-foreground">
            Track boutique investments by category and month
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="month"
            aria-label="Filter by month"
            value={data.month}
            onChange={(e) => handleMonthChange(e.target.value)}
            className="w-auto rounded-full bg-card px-4 text-sm font-semibold"
          />
          <Button
            type="button"
            onClick={() => {
              setExpenseDate(todayISO());
              setError(null);
              setAddOpen(true);
            }}
            className="gap-2"
          >
            <Plus className="h-4 w-4 text-[#D4AF37]" />
            Add investment
          </Button>
        </div>
      </div>

      {/* Month Total Card */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Total investments ({data.month})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-3xl font-bold text-[#7A1F48] dark:text-[#F3B7CE]">
            {formatINR(data.total)}
          </p>

          {data.categoryTotals.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {data.categoryTotals.map((ct) => (
                <Badge
                  key={ct.category}
                  variant="secondary"
                  className="rounded-full px-3 py-1 text-xs font-semibold"
                >
                  {ct.category}: {formatINR(ct.total)}
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {["All", ...EXPENSE_CATEGORIES].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCatFilter(cat)}
            className={`min-h-[40px] shrink-0 rounded-full border px-4 text-xs font-semibold transition-colors ${
              catFilter === cat
                ? "border-[#7A1F48] bg-[#7A1F48] text-white"
                : "border-border bg-card text-foreground hover:bg-accent"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Expenses List */}
      {filteredExpenses.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-2 p-10 text-center">
          <Receipt className="h-10 w-10 text-[#B84C74]" />
          <p className="font-heading text-lg font-semibold">
            No investments for {data.month}
          </p>
          <p className="text-sm text-muted-foreground">
            Tap Add investment to log thread, lining, rent, or other costs.
          </p>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {filteredExpenses.map((exp) => {
            const Icon = getCategoryIcon(exp.category);
            return (
              <Card key={exp.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F9E8EE] dark:bg-[#361928] text-[#7A1F48] dark:text-[#F3B7CE]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-foreground">
                          {exp.title}
                        </span>
                        <Badge
                          variant="secondary"
                          className="rounded-full text-xs"
                        >
                          {exp.category}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formatDateDDMMYYYY(exp.expense_date)}
                        {exp.note ? ` · ${exp.note}` : ""}
                      </p>
                      {exp.receipt_url && (
                        <button
                          type="button"
                          onClick={() => setPreviewUrl(exp.receipt_url)}
                          className="text-xs font-semibold text-[#7A1F48] dark:text-[#F3B7CE] hover:underline"
                        >
                          View receipt photo
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <span className="font-bold text-foreground">
                      {formatINR(exp.amount)}
                    </span>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      disabled={isPending}
                      aria-label={`Delete ${exp.title}`}
                      onClick={() =>
                        startTransition(async () => {
                          await removeExpenseItem(exp.id);
                          router.refresh();
                        })
                      }
                      className="text-muted-foreground hover:text-[#EF4444]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add Expense Bottom Sheet */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="fixed bottom-0 left-0 right-0 top-auto max-h-[90dvh] overflow-y-auto translate-x-0 translate-y-0 rounded-t-[24px] rounded-b-none sm:bottom-auto sm:left-1/2 sm:right-auto sm:top-1/2 sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[24px]">
          <DialogHeader>
            <DialogTitle className="text-xl">Add Investment</DialogTitle>
            <DialogDescription>
              Record an investment with an optional receipt photo.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Category</Label>
              <div className="flex flex-wrap gap-1.5">
                {EXPENSE_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`min-h-[38px] rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                      category === cat
                        ? "border-[#7A1F48] bg-[#7A1F48] text-white"
                        : "border-border bg-card text-foreground"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="expense-title">Description *</Label>
              <Input
                id="expense-title"
                placeholder="e.g. Cotton lining & zari thread"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="expense-amount">Amount (₹) *</Label>
                <Input
                  id="expense-amount"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="expense-date">Date *</Label>
                <Input
                  id="expense-date"
                  type="date"
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="expense-note">Note (optional)</Label>
              <Input
                id="expense-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Receipt photo (optional)</Label>
              <div className="flex items-center gap-3">
                <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold hover:bg-accent">
                  <Camera className="h-4 w-4 text-[#7A1F48] dark:text-[#F3B7CE]" />
                  <span>{receiptUrl ? "Change photo" : "Upload receipt"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={isPending}
                    onChange={handleReceiptUpload}
                    className="sr-only"
                  />
                </label>
                {receiptUrl && (
                  <span className="text-xs font-semibold text-[#22C55E]">
                    Uploaded
                  </span>
                )}
              </div>
            </div>

            {error && (
              <p role="alert" className="text-sm text-[#EF4444]">
                {error}
              </p>
            )}

            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => setAddOpen(false)}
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

      {/* Receipt Preview Dialog */}
      <Dialog
        open={Boolean(previewUrl)}
        onOpenChange={(open) => {
          if (!open) setPreviewUrl(null);
        }}
      >
        <DialogContent className="sm:max-w-lg rounded-[24px] p-3">
          <DialogTitle className="text-sm font-medium">
            Investment Receipt
          </DialogTitle>
          {previewUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt="Investment receipt"
              className="max-h-[70dvh] w-full rounded-2xl object-contain bg-muted/40"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
