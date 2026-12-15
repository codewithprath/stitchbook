"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  MessageCircle,
  Phone,
  Plus,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  markKarigarJobReturned,
  recordKarigarPayment,
} from "@/features/karigars/actions";
import { AddKarigarJobDialog } from "@/features/karigars/components/add-karigar-job-dialog";
import type {
  KarigarDetailData,
  KarigarJobRow,
} from "@/features/karigars/types";
import { buildKarigarWhatsAppMessage } from "@/features/karigars/utils";
import { buildWhatsAppDeepLink } from "@/features/messaging/templates";
import { formatDateDDMMYYYY, formatINR } from "@/lib/format";

function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function KarigarDetailClient({ data }: { data: KarigarDetailData }) {
  const router = useRouter();
  const { karigar, jobs, payments, summary, workTypes, orders } = data;
  const [tab, setTab] = useState<"jobs" | "payments">("jobs");
  const [jobFilter, setJobFilter] = useState<
    "all" | "given" | "returned" | "pending" | "paid"
  >("all");
  const [jobOpen, setJobOpen] = useState(false);

  // Payment dialog
  const [payJob, setPayJob] = useState<KarigarJobRow | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMode, setPayMode] = useState<"cash" | "upi" | "bank">("cash");
  const [payDate, setPayDate] = useState(todayISO());
  const [payNote, setPayNote] = useState("");
  const [payError, setPayError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const filteredJobs = useMemo(() => {
    return jobs.filter((j) => {
      if (jobFilter === "given") return j.status === "given";
      if (jobFilter === "returned") return j.status === "returned";
      if (jobFilter === "pending") return j.balance > 0;
      if (jobFilter === "paid") return j.status === "paid" || j.balance === 0;
      return true;
    });
  }, [jobs, jobFilter]);

  function openPayment(job: KarigarJobRow) {
    setPayJob(job);
    setPayAmount(String(job.balance));
    setPayMode("cash");
    setPayDate(todayISO());
    setPayNote("");
    setPayError(null);
  }

  function handleMarkReturned(job: KarigarJobRow) {
    startTransition(async () => {
      await markKarigarJobReturned(job.id, karigar.id, job.order_id);
      router.refresh();
    });
  }

  function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payJob) return;
    setPayError(null);
    startTransition(async () => {
      const res = await recordKarigarPayment({
        jobId: payJob.id,
        amount: Number(payAmount || 0),
        mode: payMode,
        paidOn: payDate,
        note: payNote || undefined,
      });
      if (!res.ok) {
        setPayError(res.error ?? "Could not record payment.");
        return;
      }
      setPayJob(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <Link
        href="/more/karigars"
        className="inline-flex min-h-[36px] items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        All karigars
      </Link>

      {/* Header */}
      <Card className="rounded-[24px] p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight">
              {karigar.name}
            </h1>
            <p className="text-sm text-muted-foreground">
              {[karigar.speciality, karigar.phone].filter(Boolean).join(" · ") ||
                "Outside karigar"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {karigar.phone && (
              <>
                <a
                  href={`tel:${karigar.phone}`}
                  aria-label={`Call ${karigar.name}`}
                  className={buttonVariants({
                    variant: "outline",
                    size: "icon-lg",
                    className: "h-12 w-12 rounded-full",
                  })}
                >
                  <Phone className="h-5 w-5" />
                </a>
                <a
                  href={buildWhatsAppDeepLink(
                    karigar.phone,
                    `Namaste ${karigar.name},`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`WhatsApp ${karigar.name}`}
                  className={buttonVariants({
                    variant: "outline",
                    size: "icon-lg",
                    className:
                      "h-12 w-12 rounded-full border-[#22C55E]/40 bg-[#22C55E]/10 text-[#15803D]",
                  })}
                >
                  <MessageCircle className="h-5 w-5" />
                </a>
              </>
            )}
            <Button
              type="button"
              onClick={() => setJobOpen(true)}
              className="min-h-[48px] rounded-full bg-[#7A1F48] px-5 text-white"
            >
              <Plus className="mr-1.5 h-4 w-4 text-[#D4AF37]" />
              Add job
            </Button>
          </div>
        </div>
      </Card>

      {/* Summary tiles */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className="rounded-[24px]">
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Total Work Given
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              {formatINR(summary.totalWorkGiven)}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-[24px]">
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Total Paid
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-[#22C55E]">
              {formatINR(summary.totalPaid)}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-[24px]">
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Pending to Pay
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-[#EF4444]">
              {formatINR(summary.pendingToPay)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <div className="inline-flex rounded-full border border-border bg-muted/60 p-1">
        {(["jobs", "payments"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`min-h-[40px] rounded-full px-5 text-xs font-semibold capitalize transition ${
              tab === t
                ? "bg-[#7A1F48] text-white"
                : "text-muted-foreground"
            }`}
          >
            {t} ({t === "jobs" ? jobs.length : payments.length})
          </button>
        ))}
      </div>

      {tab === "jobs" && (
        <div className="space-y-3">
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {(
              [
                { key: "all", label: "All" },
                { key: "given", label: "Given" },
                { key: "returned", label: "Returned" },
                { key: "pending", label: "Pending payment" },
                { key: "paid", label: "Paid" },
              ] as const
            ).map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setJobFilter(f.key)}
                className={`min-h-[40px] shrink-0 rounded-full border px-4 text-xs font-semibold ${
                  jobFilter === f.key
                    ? "border-[#7A1F48] bg-[#7A1F48] text-white"
                    : "border-border bg-card"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredJobs.length === 0 ? (
            <Card className="rounded-[24px] p-8 text-center text-sm text-muted-foreground">
              No jobs matching this filter.
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredJobs.map((job) => (
                <Card key={job.id} className="rounded-[24px] p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-base">
                          {job.work_type_name}
                        </p>
                        <Badge
                          variant="secondary"
                          className="rounded-full text-xs capitalize"
                        >
                          {job.status}
                        </Badge>
                        {job.order_no && (
                          <Link
                            href={`/orders/${job.order_id}`}
                            className="text-xs font-semibold text-[#7A1F48] hover:underline"
                          >
                            Order #{job.order_no}
                          </Link>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Qty {job.quantity} × {formatINR(job.rate)} · Given{" "}
                        {formatDateDDMMYYYY(job.given_date)}
                        {job.due_date
                          ? ` · Due ${formatDateDDMMYYYY(job.due_date)}`
                          : ""}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold">{formatINR(job.amount)}</p>
                      {job.balance > 0 && (
                        <p className="text-xs font-semibold text-[#EF4444]">
                          Due {formatINR(job.balance)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {job.status === "given" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => handleMarkReturned(job)}
                        className="min-h-[44px] rounded-full px-4 gap-1.5"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Mark returned
                      </Button>
                    )}
                    {job.balance > 0 && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => openPayment(job)}
                        className="min-h-[44px] rounded-full bg-[#7A1F48] px-4 text-white gap-1.5"
                      >
                        <Wallet className="h-4 w-4 text-[#D4AF37]" />
                        Record payment
                      </Button>
                    )}
                    {karigar.phone && job.status === "given" && (
                      <a
                        href={buildWhatsAppDeepLink(
                          karigar.phone,
                          buildKarigarWhatsAppMessage(
                            job.order_no,
                            job.due_date
                              ? formatDateDDMMYYYY(job.due_date)
                              : "soon"
                          )
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonVariants({
                          variant: "outline",
                          size: "sm",
                          className:
                            "min-h-[44px] rounded-full border-[#22C55E]/40 bg-[#22C55E]/10 px-4 text-[#15803D] gap-1.5",
                        })}
                      >
                        <MessageCircle className="h-4 w-4" />
                        WhatsApp
                      </a>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "payments" && (
        <Card className="rounded-[24px]">
          <CardContent className="divide-y divide-border p-4">
            {payments.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No payments recorded yet.
              </p>
            ) : (
              payments.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 py-3 text-sm"
                >
                  <div>
                    <p className="font-semibold">
                      {p.work_type_name}
                      {p.order_no ? ` · #${p.order_no}` : ""}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateDDMMYYYY(p.paid_on)} · {p.mode.toUpperCase()}
                      {p.note ? ` · ${p.note}` : ""}
                    </p>
                  </div>
                  <span className="font-bold text-[#22C55E]">
                    {formatINR(p.amount)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* Record Payment Dialog */}
      <Dialog
        open={Boolean(payJob)}
        onOpenChange={(open) => {
          if (!open) setPayJob(null);
        }}
      >
        <DialogContent className="sm:max-w-md rounded-[24px]">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              Record Karigar Payment
            </DialogTitle>
          </DialogHeader>
          {payJob && (
            <form onSubmit={handleRecordPayment} className="space-y-3.5 pt-1">
              <p className="text-xs text-muted-foreground">
                {payJob.work_type_name} · Pending balance:{" "}
                <strong className="text-foreground">
                  {formatINR(payJob.balance)}
                </strong>
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="kp-amt">Amount (₹) *</Label>
                  <Input
                    id="kp-amt"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0.01"
                    max={payJob.balance}
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="kp-date">Paid Date *</Label>
                  <Input
                    id="kp-date"
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Mode</Label>
                <div className="flex gap-2">
                  {(["cash", "upi", "bank"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPayMode(m)}
                      className={`min-h-[44px] flex-1 rounded-full border text-xs font-semibold uppercase ${
                        payMode === m
                          ? "border-[#7A1F48] bg-[#7A1F48] text-white"
                          : "border-border bg-card"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="kp-note">Note (optional)</Label>
                <Input
                  id="kp-note"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                />
              </div>
              {payError && (
                <p className="rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {payError}
                </p>
              )}
              <Button
                type="submit"
                disabled={isPending}
                className="w-full min-h-[48px] rounded-full bg-[#7A1F48] text-white"
              >
                {isPending ? "Saving..." : "Save payment"}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <AddKarigarJobDialog
        open={jobOpen}
        onOpenChange={setJobOpen}
        karigars={[karigar]}
        workTypes={workTypes}
        orders={orders}
        defaultKarigarId={karigar.id}
      />
    </div>
  );
}
