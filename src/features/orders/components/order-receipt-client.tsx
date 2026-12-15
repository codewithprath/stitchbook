"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { ArrowLeft, Calendar, Printer, Share2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateDDMMYYYY, formatINR } from "@/lib/format";
import { computeExtraLineTotal } from "@/features/orders/utils/totals";
import { getGarmentLabel } from "@/features/measurements/utils";
import { getStatusMeta } from "@/features/orders/constants";
import {
  buildUpiUri,
  buildWhatsAppMessage,
  buildWhatsAppUrl,
  generateReceiptImageBlob,
} from "@/features/orders/utils/receipt";
import type { OrderDetailData } from "@/features/orders/types";
import type { BoutiqueSettings } from "@/features/settings/types";

type OrderReceiptClientProps = {
  order: OrderDetailData;
  settings: BoutiqueSettings;
};

export function OrderReceiptClient({
  order,
  settings,
}: OrderReceiptClientProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);

  const shouldShowQr = Boolean(settings.upi_id && order.balance > 0);
  const statusMeta = getStatusMeta(order.status);

  // Collect measurement chips & design notes for Customer & Specifications card
  const specData = useMemo(() => {
    const chips: Array<{ key: string; label: string; value: string }> = [];
    const seen = new Set<string>();
    const notes: Array<{ garment: string; note: string }> = [];

    for (const item of order.items) {
      if (item.design_note) {
        notes.push({
          garment: item.description || getGarmentLabel(item.garment_type),
          note: item.design_note,
        });
      }
      if (item.measurement_set?.measurement_values) {
        const unitSuffix = item.measurement_set.unit === "in" ? '"' : " cm";
        for (const mv of item.measurement_set.measurement_values) {
          if (seen.has(mv.field_key) || mv.values.length === 0) continue;
          seen.add(mv.field_key);
          const label = mv.field_key
            .replace(/_/g, " ")
            .replace(/\b\w/g, (c) => c.toUpperCase());
          chips.push({
            key: mv.field_key,
            label,
            value: `${mv.values.join(" / ")}${unitSuffix}`,
          });
        }
      }
    }

    return { chips, notes };
  }, [order.items]);

  useEffect(() => {
    if (!shouldShowQr || !settings.upi_id) return;
    const upiUri = buildUpiUri(
      settings.upi_id,
      settings.boutique_name,
      order.balance,
      order.order_no
    );
    QRCode.toDataURL(upiUri, { width: 220, margin: 1 })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(null));
  }, [
    shouldShowQr,
    settings.upi_id,
    settings.boutique_name,
    order.balance,
    order.order_no,
  ]);

  async function handleShareWhatsApp() {
    setSharing(true);
    try {
      const message = buildWhatsAppMessage(order, settings);
      const blob = await generateReceiptImageBlob(order, settings, qrDataUrl);

      if (blob) {
        const file = new File(
          [blob],
          `StitchBook-Order-${order.order_no}.png`,
          { type: "image/png" }
        );

        if (
          typeof navigator !== "undefined" &&
          typeof navigator.canShare === "function" &&
          navigator.canShare({ files: [file] })
        ) {
          await navigator.share({
            files: [file],
            title: `Order #${order.order_no} Receipt`,
            text: message,
          });
          return;
        }

        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `StitchBook-Order-${order.order_no}.png`;
        a.click();
        URL.revokeObjectURL(url);
      }

      const waUrl = buildWhatsAppUrl(order.customer_phone, message);
      window.open(waUrl, "_blank", "noopener,noreferrer");
    } finally {
      setSharing(false);
    }
  }

  return (
    <div className="mx-auto max-w-[148mm] space-y-4">
      {/* Top Bar (hidden on print) */}
      <div className="flex items-center justify-between print:hidden">
        <Link
          href={`/orders/${order.id}`}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to #{order.order_no}
        </Link>
      </div>

      {/* Printable Ticket-Style A5 Portrait Receipt (always light; black & plum on print) */}
      <article className="relative mx-auto w-full rounded-[24px] border border-[#E6D5B8] bg-[#FFFDF8] text-[#2A1620] p-6 sm:p-7 shadow-[0_6px_28px_rgba(122,31,72,0.08)] print:max-w-none print:rounded-none print:border-0 print:bg-white print:text-black print:p-0 print:shadow-none">
        {/* Ticket notched side edges */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -left-3 top-28 h-6 w-6 rounded-full border-r border-[#E6D5B8] bg-background print:hidden"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-3 top-28 h-6 w-6 rounded-full border-l border-[#E6D5B8] bg-background print:hidden"
        />

        {/* Screen Title Row ("Digital Receipt" + Status Pill) */}
        <div className="mb-3 flex items-center justify-between gap-2 print:hidden">
          <h1
            style={{ fontFamily: "var(--font-heading)" }}
            className="text-2xl font-bold tracking-tight text-[#2A1620]"
          >
            Digital Receipt
          </h1>
          <Badge
            variant="secondary"
            className={`rounded-full border gap-1.5 ${statusMeta.badgeClass}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
            {statusMeta.label}
          </Badge>
        </div>

        {/* Boutique Header (Logo, Name, Address, Phone) */}
        <header className="flex items-start justify-between gap-4 border-b border-[#D4AF37]/45 print:border-[#7A1F48]/40 pb-4">
          <div className="flex items-center gap-3">
            {settings.logo_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={settings.logo_url}
                alt={settings.boutique_name}
                className="h-12 w-12 rounded-xl object-contain"
              />
            )}
            <div>
              <p
                style={{ fontFamily: "var(--font-heading)" }}
                className="text-lg font-bold tracking-tight text-[#7A1F48]"
              >
                {settings.boutique_name}
              </p>
              {settings.address && (
                <p className="whitespace-pre-line text-xs text-[#735A64] print:text-black">
                  {settings.address}
                </p>
              )}
              {settings.phone && (
                <p className="text-xs text-[#735A64] print:text-black">
                  Ph: {settings.phone}
                </p>
              )}
            </div>
          </div>

          <div className="text-right">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#735A64] print:text-black">
              Order Number
            </p>
            <p
              style={{ fontFamily: "var(--font-heading)" }}
              className="text-xl font-bold text-[#7A1F48]"
            >
              #{order.order_no}
            </p>
          </div>
        </header>

        {/* Gold Ornamental Divider */}
        <div className="my-2 flex items-center justify-center gap-2 text-[#D4AF37] print:text-[#7A1F48]">
          <span className="h-px flex-1 bg-[#D4AF37]/45 print:bg-[#7A1F48]/30" />
          <span className="text-xs">✦</span>
          <span className="h-px flex-1 bg-[#D4AF37]/45 print:bg-[#7A1F48]/30" />
        </div>

        {/* Customer & Dates */}
        <section className="grid grid-cols-2 gap-3 border-b border-[#D4AF37]/35 print:border-[#7A1F48]/30 py-3 text-sm">
          <div>
            <p className="text-xs text-[#735A64] print:text-black">Customer</p>
            <p className="font-semibold text-[#2A1620] print:text-black">
              {order.customer_name}
            </p>
            {order.customer_phone && (
              <p className="text-xs text-[#735A64] print:text-black">
                {order.customer_phone}
              </p>
            )}
          </div>
          <div className="text-right space-y-1">
            <p className="text-xs text-[#735A64] print:text-black">
              Order Date: {formatDateDDMMYYYY(order.order_date)}
            </p>
            <p className="inline-flex items-center justify-end gap-1 text-xs font-bold text-[#7A1F48]">
              <Calendar className="h-3.5 w-3.5" />
              Delivery: {formatDateDDMMYYYY(order.delivery_date)}
            </p>
          </div>
        </section>

        {/* Itemized List */}
        <section className="py-3">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E6D5B8] print:border-[#7A1F48]/30 text-left text-xs uppercase text-[#735A64] print:text-black">
                <th className="py-1.5 font-semibold">Garment</th>
                <th className="py-1.5 text-right font-semibold">Price</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1E6D6] print:divide-stone-300">
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td className="py-2 pr-3">
                    <p className="font-semibold text-[#2A1620] print:text-black">
                      {getGarmentLabel(item.garment_type)}
                    </p>
                    {item.description && (
                      <p className="text-xs text-[#735A64] print:text-black">
                        {item.description}
                      </p>
                    )}
                  </td>
                  <td
                    style={{ fontFamily: "var(--font-heading)" }}
                    className="py-2 text-right font-semibold text-[#2A1620] print:text-black align-top"
                  >
                    {formatINR(item.price)}
                  </td>
                </tr>
              ))}
              {order.extras.map((ext) => (
                <tr key={ext.id}>
                  <td className="py-2 pr-3">
                    <p className="font-semibold text-[#2A1620] print:text-black">
                      {ext.name}
                    </p>
                    {ext.quantity !== 1 && (
                      <p className="text-xs text-[#735A64] print:text-black">
                        {ext.quantity} × {formatINR(ext.unit_price)}
                      </p>
                    )}
                  </td>
                  <td
                    style={{ fontFamily: "var(--font-heading)" }}
                    className="py-2 text-right font-semibold text-[#2A1620] print:text-black align-top"
                  >
                    {formatINR(computeExtraLineTotal(ext.quantity, ext.unit_price))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Totals (No GST rows) */}
        <section className="space-y-2 border-t border-[#D4AF37]/40 print:border-[#7A1F48]/40 pt-3 text-sm">
          <div className="flex justify-between">
            <span className="text-[#735A64] print:text-black">Subtotal</span>
            <span>{formatINR(order.subtotal)}</span>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between">
              <span className="text-[#735A64] print:text-black">Discount</span>
              <span>-{formatINR(order.discount)}</span>
            </div>
          )}
          <div
            style={{ fontFamily: "var(--font-heading)" }}
            className="flex justify-between rounded-xl border-2 border-[#D4AF37] bg-[#FFF5DF] px-3 py-2 text-base font-bold text-[#2A1620] print:border-[#7A1F48] print:bg-white print:text-black"
          >
            <span>Total</span>
            <span>{formatINR(order.total_amount)}</span>
          </div>
          <div className="flex justify-between px-1 text-[#15803D] print:text-black">
            <span>Paid</span>
            <span className="font-semibold">{formatINR(order.paid_amount)}</span>
          </div>
          <div
            style={{ fontFamily: "var(--font-heading)" }}
            className="flex justify-between border-t border-[#E6D5B8] print:border-[#7A1F48]/30 px-1 pt-1.5 text-base font-bold text-[#7A1F48]"
          >
            <span>Balance Due</span>
            <span>{formatINR(order.balance)}</span>
          </div>
          {order.paid_date && order.balance === 0 && (
            <p className="px-1 text-xs font-semibold text-[#15803D] print:text-[#7A1F48]">
              Paid in full on {formatDateDDMMYYYY(order.paid_date)}
            </p>
          )}
        </section>

        {/* Payment History */}
        {order.payments.length > 0 && (
          <section className="mt-4 border-t border-[#E6D5B8] print:border-[#7A1F48]/30 pt-3">
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-[#735A64] print:text-black">
              Payment History
            </p>
            <div className="space-y-1 text-xs text-[#2A1620] print:text-black">
              {order.payments.map((p) => (
                <div key={p.id} className="flex justify-between">
                  <span>
                    {formatDateDDMMYYYY(p.paid_on)} · {p.mode.toUpperCase()}
                    {p.note ? ` (${p.note})` : ""}
                  </span>
                  <span className="font-semibold">{formatINR(p.amount)}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* UPI QR Code */}
        {shouldShowQr && qrDataUrl && (
          <section className="mt-5 flex flex-col items-center border-t border-[#E6D5B8] print:border-[#7A1F48]/30 pt-4 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrDataUrl}
              alt="UPI Payment QR Code"
              className="h-36 w-36"
            />
            <p className="mt-1 text-xs font-semibold text-[#7A1F48]">
              Scan to pay balance {formatINR(order.balance)}
            </p>
            <p className="text-[11px] text-[#735A64] print:text-black">
              UPI ID: {settings.upi_id}
            </p>
          </section>
        )}

        {/* Receipt Footer */}
        <footer className="mt-5 border-t border-[#E6D5B8] print:border-[#7A1F48]/30 pt-3 text-center text-xs text-[#735A64] print:text-black">
          {settings.receipt_footer || "Thank you for stitching with us!"}
        </footer>
      </article>

      {/* Customer & Specifications Card (screen only, no tailor fields) */}
      {(specData.chips.length > 0 || specData.notes.length > 0) && (
        <Card className="print:hidden">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">
              Customer &amp; Specifications
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {specData.chips.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-muted-foreground">
                  Measurement Chips
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {specData.chips.map((c) => (
                    <span
                      key={c.key}
                      className="inline-flex items-center gap-1 rounded-full border border-[#B84C74]/30 bg-[#F9E8EE] px-3 py-1 text-xs font-semibold text-[#7A1F48] dark:bg-[#361928] dark:text-[#F3B7CE]"
                    >
                      <span className="font-normal opacity-80">{c.label}:</span>
                      <span>{c.value}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {specData.notes.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-muted-foreground">
                  Design Notes
                </p>
                <div className="space-y-1.5">
                  {specData.notes.map((n, idx) => (
                    <p
                      key={idx}
                      className="rounded-2xl border border-border bg-muted/50 px-3.5 py-2 text-xs"
                    >
                      <span className="font-semibold">{n.garment}:</span>{" "}
                      {n.note}
                    </p>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Bottom Action Pills (hidden on print) */}
      <div className="flex flex-col gap-2.5 sm:flex-row print:hidden">
        <Button
          type="button"
          onClick={() => window.print()}
          className="min-h-[50px] flex-1 gap-2"
        >
          <Printer className="h-4 w-4" />
          Print / Download receipt
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={sharing}
          onClick={handleShareWhatsApp}
          className="min-h-[50px] flex-1 gap-2 font-semibold"
        >
          <Share2 className="h-4 w-4" />
          {sharing ? "Preparing..." : "Share on WhatsApp"}
        </Button>
      </div>
    </div>
  );
}
