"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Camera,
  ImagePlus,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { compressImageFile } from "@/lib/image-compress";
import { createClient } from "@/lib/supabase/client";
import type { GarmentTypeRecord } from "@/features/measurements/types";
import { checkOrderNumberAvailability } from "@/features/orders/actions";
import {
  extractSlipAction,
  saveScannedSlipAction,
} from "@/features/scan-slip/actions";
import type {
  ConfidenceLevel,
  ExtractedSlipData,
} from "@/features/scan-slip/types";

type DraftMeasurement = {
  fieldKey: string;
  label: string;
  values: number[];
  draftInput: string;
  confidence: ConfidenceLevel;
};

type DraftItem = {
  key: string;
  garmentType: string;
  description: string;
  designNote: string;
  price: string;
  confidence: ConfidenceLevel;
};

function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function lowBorderClass(confidence?: ConfidenceLevel) {
  return confidence === "low"
    ? "border-amber-400 bg-amber-50/70 dark:border-amber-500/70 dark:bg-amber-950/30"
    : "";
}

function CheckThisTag() {
  return (
    <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
      Check this
    </span>
  );
}

function DressFormIllustration({ className = "h-24 w-24" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Stand base & pole */}
      <path
        d="M60 108V130M42 130H78"
        stroke="#D4AF37"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="60" cy="18" r="5" fill="#D4AF37" />
      <path
        d="M60 23V28"
        stroke="#D4AF37"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Dress form bodice & flared skirt */}
      <path
        d="M44 30C44 28 50 26 60 26C70 26 76 28 76 30L81 44C77 51 74 58 75 66L89 102C89 105 76 108 60 108C44 108 31 105 31 102L45 66C46 58 43 51 39 44L44 30Z"
        fill="#7A1F48"
        fillOpacity="0.12"
        stroke="#7A1F48"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Waist ribbon & seam lines */}
      <path
        d="M45 66C52 68 68 68 75 66"
        stroke="#D4AF37"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M60 27V107"
        stroke="#B84C74"
        strokeWidth="1.5"
        strokeDasharray="3 3"
      />
    </svg>
  );
}

export function ScanSlipClient({
  garmentTypes,
}: {
  garmentTypes: GarmentTypeRecord[];
}) {
  const router = useRouter();
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [compressedBlob, setCompressedBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extracted, setExtracted] = useState<ExtractedSlipData | null>(null);

  // Pinch-zoom state for Review photo
  const [zoom, setZoom] = useState(1);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);

  // Review form state
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [oldOrderNumber, setOldOrderNumber] = useState("");
  const [orderNoWarning, setOrderNoWarning] = useState<string | null>(null);
  const [orderDate, setOrderDate] = useState(todayISO());
  const [deliveryDate, setDeliveryDate] = useState("");
  const [paidDate, setPaidDate] = useState("");
  const [garmentType, setGarmentType] = useState<string>(
    garmentTypes[0]?.key ?? "blouse"
  );
  const [unit, setUnit] = useState<"in" | "cm">("in");
  const [measurements, setMeasurements] = useState<DraftMeasurement[]>([]);
  const [items, setItems] = useState<DraftItem[]>([]);
  const [advance, setAdvance] = useState("0");
  const [paymentMode, setPaymentMode] = useState<"cash" | "upi" | "bank">(
    "cash"
  );
  const [notes, setNotes] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);

  const [isPending, startTransition] = useTransition();

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setExtractError(null);
    setSaveError(null);
    setExtracted(null);
    setZoom(1);

    try {
      const blob = await compressImageFile(file);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setCompressedBlob(blob);
      setPreviewUrl(URL.createObjectURL(blob));
    } catch {
      setExtractError("Couldn't read this page, try again");
    }
  }

  function handleRetake() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setCompressedBlob(null);
    setPreviewUrl(null);
    setExtracted(null);
    setExtractError(null);
    setSaveError(null);
    setZoom(1);
  }

  function handleExtract() {
    if (!compressedBlob) return;
    setExtractError(null);

    startTransition(async () => {
      const formData = new FormData();
      formData.append(
        "file",
        new File([compressedBlob], "slip.jpg", { type: "image/jpeg" })
      );

      const res = await extractSlipAction(formData);
      if (!res.ok || !res.data) {
        setExtractError(
          res.error ? `Couldn't read this page, try again` : "Couldn't read this page, try again"
        );
        return;
      }

      const d = res.data;
      setExtracted(d);
      setCustomerName(d.customerName.value ?? "");
      setPhone(d.phone.value ?? "");
      const extractedNo = (d.orderNumber.value ?? "").replace(/\D/g, "");
      setOldOrderNumber(extractedNo);
      if (extractedNo) {
        const num = Number(extractedNo);
        if (Number.isInteger(num) && num > 0) {
          checkOrderNumberAvailability(num).then((avail) => {
            setOrderNoWarning(avail.available ? null : avail.error ?? null);
          });
        }
      } else {
        setOrderNoWarning(null);
      }
      setOrderDate(d.orderDate.value ?? todayISO());
      setDeliveryDate(d.deliveryDate.value ?? "");
      setPaidDate(d.paidDate.value ?? "");
      setGarmentType(
        (d.garmentType.value as typeof garmentType) || "blouse"
      );
      setUnit("in");
      setMeasurements(
        d.measurements.map((m) => ({
          fieldKey: m.fieldKey,
          label: m.label,
          values: m.values,
          draftInput: "",
          confidence: m.confidence,
        }))
      );
      setItems(
        d.items.length > 0
          ? d.items.map((item, idx) => ({
              key: `item-${idx}`,
              garmentType: item.garmentType,
              description: item.description,
              designNote: item.designNote,
              price: String(item.price ?? 0),
              confidence: item.confidence,
            }))
          : [
              {
                key: "item-0",
                garmentType: d.garmentType.value || "blouse",
                description: "",
                designNote: "",
                price: String(d.total.value ?? 0),
                confidence: "low",
              },
            ]
      );
      setAdvance(String(d.advance.value ?? 0));
      setPaymentMode(d.paymentMode.value ?? "cash");
      setNotes(d.notes.value ?? "");
    });
  }

  function handleTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartDistRef.current = Math.hypot(dx, dy);
      pinchStartZoomRef.current = zoom;
    }
  }

  function handleTouchMove(e: React.TouchEvent<HTMLDivElement>) {
    if (e.touches.length === 2 && pinchStartDistRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const nextZoom = Math.min(
        3,
        Math.max(1, pinchStartZoomRef.current * (dist / pinchStartDistRef.current))
      );
      setZoom(Number(nextZoom.toFixed(2)));
    }
  }

  function handleTouchEnd() {
    pinchStartDistRef.current = null;
  }

  function addMeasurementChip(idx: number) {
    setMeasurements((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const parsed = Number(row.draftInput.trim());
        if (!Number.isFinite(parsed) || parsed <= 0) return row;
        return {
          ...row,
          values: [...row.values, parsed],
          draftInput: "",
        };
      })
    );
  }

  function removeMeasurementChip(idx: number, chipIdx: number) {
    setMeasurements((prev) =>
      prev.map((row, i) =>
        i === idx
          ? { ...row, values: row.values.filter((_, ci) => ci !== chipIdx) }
          : row
      )
    );
  }

  // Sort uncertain (low confidence) measurements & items first
  const sortedMeasurements = useMemo(() => {
    return measurements
      .map((m, originalIndex) => ({ m, originalIndex }))
      .sort((a, b) => {
        const aLow = a.m.confidence === "low" ? 0 : 1;
        const bLow = b.m.confidence === "low" ? 0 : 1;
        return aLow - bLow;
      });
  }, [measurements]);

  const sortedItems = useMemo(() => {
    return items
      .map((item, originalIndex) => ({ item, originalIndex }))
      .sort((a, b) => {
        const aLow = a.item.confidence === "low" ? 0 : 1;
        const bLow = b.item.confidence === "low" ? 0 : 1;
        return aLow - bLow;
      });
  }, [items]);

  const lowConfidenceCount = useMemo(() => {
    if (!extracted) return 0;
    let count = 0;
    if (extracted.customerName.confidence === "low") count++;
    if (extracted.phone.confidence === "low") count++;
    if (extracted.orderNumber.confidence === "low") count++;
    if (extracted.orderDate.confidence === "low") count++;
    if (extracted.deliveryDate.confidence === "low") count++;
    if (extracted.advance.confidence === "low") count++;
    count += measurements.filter((m) => m.confidence === "low").length;
    count += items.filter((i) => i.confidence === "low").length;
    return count;
  }, [extracted, measurements, items]);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!compressedBlob) return;
    setSaveError(null);

    startTransition(async () => {
      const supabase = createClient();
      const path = `slips/slip-${Date.now()}.jpg`;
      const { error: uploadErr } = await supabase.storage
        .from("order-photos")
        .upload(path, compressedBlob, {
          contentType: "image/jpeg",
          upsert: false,
        });

      if (uploadErr) {
        setSaveError(uploadErr.message);
        return;
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from("order-photos").getPublicUrl(path);

      const res = await saveScannedSlipAction({
        customerName,
        phone,
        oldOrderNumber: oldOrderNumber || undefined,
        orderDate,
        deliveryDate: deliveryDate || null,
        paidDate: paidDate || null,
        garmentType,
        unit,
        measurements: measurements
          .map((m) => ({
            fieldKey: m.fieldKey,
            values: m.values,
          }))
          .filter((m) => m.values.length > 0),
        items: items.map((i) => ({
          garmentType: i.garmentType,
          description: i.description || undefined,
          designNote: i.designNote || undefined,
          price: Number(i.price || 0),
        })),
        advance: Number(advance || 0),
        paymentMode,
        notes: notes || undefined,
        slipPhotoUrl: publicUrl,
        slipStoragePath: path,
      });

      if (!res.ok || !res.orderId) {
        setSaveError(res.error ?? "Could not save scanned slip.");
        return;
      }

      router.push(`/orders/${res.orderId}`);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5 pb-20">
      {/* Hidden file inputs for Camera & Gallery */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileSelect}
        className="sr-only"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelect}
        className="sr-only"
      />

      {/* Header */}
      <div className="space-y-1">
        <Link
          href="/orders"
          className="inline-flex min-h-[36px] items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          All orders
        </Link>
        <h1 className="font-serif text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {extracted ? "Review Scanned Slip" : "Scan Old Slip"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {extracted
            ? "Verify the highlighted fields and save straight to your order book."
            : "Photograph one paper order slip to prefill customer, measurements, and order."}
        </p>
      </div>

      {/* Step 1: Capture / Upload */}
      {!extracted && (
        <Card className="rounded-[24px] border-border/80 bg-card shadow-sm">
          <CardContent className="space-y-5 p-5 sm:p-6">
            {/* Tip card */}
            <div className="flex items-center justify-center gap-2 rounded-full border border-[#D4AF37]/40 bg-[#FFFDF9] px-4 py-2 text-center text-xs font-semibold tracking-wide text-[#7A1F48] dark:bg-[#24111B] dark:text-[#F4D984] sm:text-sm">
              <Sparkles className="h-4 w-4 shrink-0 text-[#D4AF37]" />
              <span>Flat page · Good light · No shadows</span>
            </div>

            {/* Blurry / Error state */}
            {extractError ? (
              <div
                role="alert"
                className="flex flex-col items-center justify-center rounded-[20px] border border-amber-300 bg-amber-50/70 p-6 text-center dark:border-amber-700/60 dark:bg-amber-950/30"
              >
                <DressFormIllustration className="mb-3 h-28 w-28" />
                <p className="font-serif text-lg font-semibold text-foreground">
                  Couldn&apos;t read this page, try again
                </p>
                <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                  Make sure the handwriting is in focus, well-lit, and the full
                  slip fits inside the frame.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <Button
                    type="button"
                    onClick={handleRetake}
                    className="min-h-[48px] rounded-full bg-[#7A1F48] px-6 text-white hover:bg-[#64183a]"
                  >
                    <RotateCcw className="mr-2 h-4 w-4" />
                    Retake
                  </Button>
                </div>
              </div>
            ) : !previewUrl ? (
              /* Cream paper outline with corner-bracket overlay */
              <div className="space-y-5">
                <div className="relative mx-auto flex aspect-[3/4] max-h-[420px] w-full max-w-sm flex-col items-center justify-center rounded-[20px] border border-[#E8D9CE] bg-[#FFFDF9] p-6 text-center shadow-inner dark:border-[#4A2538] dark:bg-[#24111B]">
                  {/* Corner Brackets */}
                  <span className="pointer-events-none absolute left-4 top-4 h-7 w-7 rounded-tl-lg border-l-[3px] border-t-[3px] border-[#7A1F48] dark:border-[#D4AF37]" />
                  <span className="pointer-events-none absolute right-4 top-4 h-7 w-7 rounded-tr-lg border-r-[3px] border-t-[3px] border-[#7A1F48] dark:border-[#D4AF37]" />
                  <span className="pointer-events-none absolute bottom-4 left-4 h-7 w-7 rounded-bl-lg border-b-[3px] border-l-[3px] border-[#7A1F48] dark:border-[#D4AF37]" />
                  <span className="pointer-events-none absolute bottom-4 right-4 h-7 w-7 rounded-br-lg border-b-[3px] border-r-[3px] border-[#7A1F48] dark:border-[#D4AF37]" />

                  {/* Faint paper lines */}
                  <div className="pointer-events-none inset-x-10 space-y-4 opacity-25">
                    <div className="h-px w-40 bg-[#B84C74]" />
                    <div className="h-px w-32 bg-[#B84C74]" />
                    <div className="h-px w-44 bg-[#B84C74]" />
                  </div>

                  <div className="mt-4 flex flex-col items-center gap-2">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#7A1F48]/10 text-[#7A1F48] dark:bg-[#7A1F48]/30 dark:text-[#F4D984]">
                      <Camera className="h-7 w-7" />
                    </div>
                    <p className="font-serif text-base font-medium text-foreground">
                      Place paper slip inside frame
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Supports handwritten measurements &amp; prices
                    </p>
                  </div>
                </div>

                {/* Action buttons: Take photo (plum), Upload from gallery (gold outline), Retake */}
                <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
                  <Button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="min-h-[48px] flex-1 rounded-full bg-[#7A1F48] px-6 text-white hover:bg-[#64183a] sm:flex-initial"
                  >
                    <Camera className="mr-2 h-4 w-4" />
                    Take photo
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => galleryInputRef.current?.click()}
                    className="min-h-[48px] flex-1 rounded-full border-[#D4AF37] bg-transparent px-6 text-[#8C6A08] hover:bg-[#D4AF37]/10 dark:text-[#F4D984] sm:flex-initial"
                  >
                    <ImagePlus className="mr-2 h-4 w-4" />
                    Upload from gallery
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled
                    className="min-h-[48px] rounded-full px-5 text-muted-foreground"
                  >
                    <RotateCcw className="mr-2 h-4 w-4" />
                    Retake
                  </Button>
                </div>
              </div>
            ) : (
              /* Preview captured slip */
              <div className="space-y-4">
                <div className="relative mx-auto max-w-md overflow-hidden rounded-[20px] border border-border bg-[#FFFDF9] p-2 dark:bg-[#24111B]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt="Slip preview"
                    className="max-h-[55dvh] w-full rounded-2xl object-contain"
                  />
                </div>

                <div className="flex flex-wrap justify-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isPending}
                    onClick={handleRetake}
                    className="min-h-[48px] rounded-full px-6"
                  >
                    <RotateCcw className="mr-2 h-4 w-4" />
                    Retake
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => galleryInputRef.current?.click()}
                    className="min-h-[48px] rounded-full border-[#D4AF37] px-5 text-[#8C6A08] hover:bg-[#D4AF37]/10 dark:text-[#F4D984]"
                  >
                    <ImagePlus className="mr-2 h-4 w-4" />
                    Upload from gallery
                  </Button>
                  <Button
                    type="button"
                    disabled={isPending}
                    onClick={handleExtract}
                    className="min-h-[48px] rounded-full bg-[#7A1F48] px-7 text-white hover:bg-[#64183a]"
                  >
                    <Sparkles className="mr-2 h-4 w-4" />
                    {isPending ? "Reading slip..." : "Extract details"}
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Step 2: Review screen (phone: photo top with pinch-zoom, form below; desktop: photo left, form right) */}
      {extracted && previewUrl && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
          {/* Original Photo with Pinch-Zoom */}
          <Card className="rounded-[24px] p-3 lg:sticky lg:top-20 space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Original Slip (Pinch to zoom)
              </span>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
                  className="h-8 w-8 rounded-full"
                  aria-label="Zoom out"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </Button>
                <span className="min-w-[42px] text-center text-xs font-semibold">
                  {Math.round(zoom * 100)}%
                </span>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                  className="h-8 w-8 rounded-full"
                  aria-label="Zoom in"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            <div
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              className="max-h-[55dvh] overflow-auto rounded-2xl border border-border bg-[#FFFDF9] p-2 touch-pan-x touch-pan-y dark:bg-[#180B12] lg:max-h-[68dvh]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Original paper slip"
                style={{
                  transform: `scale(${zoom})`,
                  transformOrigin: "top left",
                }}
                className="w-full rounded-xl object-contain transition-transform duration-150"
              />
            </div>

            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={handleRetake}
              className="w-full min-h-[44px] rounded-full gap-2"
            >
              <RotateCcw className="h-4 w-4" />
              Retake photo
            </Button>
          </Card>

          {/* Prefilled Review Form */}
          <form onSubmit={handleSave} className="space-y-4">
            {lowConfidenceCount > 0 && (
              <div className="flex items-center justify-between gap-3 rounded-[20px] border border-amber-400 bg-amber-50/80 px-4 py-3 text-xs text-amber-950 dark:border-amber-600/60 dark:bg-amber-950/40 dark:text-amber-100">
                <span>
                  <strong>{lowConfidenceCount}</strong>{" "}
                  {lowConfidenceCount === 1 ? "field needs" : "fields need"} a
                  quick look — highlighted in amber below and listed first.
                </span>
                <CheckThisTag />
              </div>
            )}

            {/* 1. Customer */}
            <Card className="rounded-[24px]">
              <CardHeader className="pb-3">
                <CardTitle className="font-serif text-lg">Customer</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {/* Render uncertain customer fields first */}
                {[
                  {
                    key: "name",
                    confidence: extracted.customerName.confidence,
                    node: (
                      <div key="name" className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label htmlFor="scan-name">Name *</Label>
                          {extracted.customerName.confidence === "low" && (
                            <CheckThisTag />
                          )}
                        </div>
                        <Input
                          id="scan-name"
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          required
                          className={`min-h-[44px] rounded-xl text-base ${lowBorderClass(
                            extracted.customerName.confidence
                          )}`}
                        />
                      </div>
                    ),
                  },
                  {
                    key: "phone",
                    confidence: extracted.phone.confidence,
                    node: (
                      <div key="phone" className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label htmlFor="scan-phone">
                            Phone (matches existing if found)
                          </Label>
                          {extracted.phone.confidence === "low" && (
                            <CheckThisTag />
                          )}
                        </div>
                        <Input
                          id="scan-phone"
                          type="tel"
                          inputMode="numeric"
                          placeholder="10-digit mobile (optional)"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className={`min-h-[44px] rounded-xl text-base ${lowBorderClass(
                            extracted.phone.confidence
                          )}`}
                        />
                      </div>
                    ),
                  },
                ]
                  .sort(
                    (a, b) =>
                      (a.confidence === "low" ? 0 : 1) -
                      (b.confidence === "low" ? 0 : 1)
                  )
                  .map((f) => f.node)}
              </CardContent>
            </Card>

            {/* 2. Order */}
            <Card className="rounded-[24px]">
              <CardHeader className="pb-3">
                <CardTitle className="font-serif text-lg">Order</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2">
                {[
                  {
                    key: "orderNumber",
                    confidence: extracted.orderNumber.confidence,
                    node: (
                      <div key="orderNumber" className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label htmlFor="scan-old-no">
                            Order / Receipt No.
                          </Label>
                          {extracted.orderNumber.confidence === "low" && (
                            <CheckThisTag />
                          )}
                        </div>
                        <Input
                          id="scan-old-no"
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          placeholder="Auto-assign next"
                          value={oldOrderNumber}
                          onChange={(e) => {
                            setOldOrderNumber(e.target.value.replace(/\D/g, ""));
                            setOrderNoWarning(null);
                          }}
                          onBlur={async () => {
                            const num = Number(oldOrderNumber);
                            if (oldOrderNumber && Number.isInteger(num) && num > 0) {
                              const avail = await checkOrderNumberAvailability(num);
                              setOrderNoWarning(
                                avail.available ? null : avail.error ?? null
                              );
                            }
                          }}
                          className={`min-h-[44px] rounded-xl text-base ${
                            orderNoWarning
                              ? "border-amber-500 bg-amber-50/70"
                              : lowBorderClass(extracted.orderNumber.confidence)
                          }`}
                        />
                        {orderNoWarning && (
                          <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                            {orderNoWarning}
                          </p>
                        )}
                      </div>
                    ),
                  },
                  {
                    key: "orderDate",
                    confidence: extracted.orderDate.confidence,
                    node: (
                      <div key="orderDate" className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label htmlFor="scan-order-date">Order Date *</Label>
                          {extracted.orderDate.confidence === "low" && (
                            <CheckThisTag />
                          )}
                        </div>
                        <Input
                          id="scan-order-date"
                          type="date"
                          value={orderDate}
                          onChange={(e) => setOrderDate(e.target.value)}
                          required
                          className={`min-h-[44px] rounded-xl text-base ${lowBorderClass(
                            extracted.orderDate.confidence
                          )}`}
                        />
                      </div>
                    ),
                  },
                  {
                    key: "deliveryDate",
                    confidence: extracted.deliveryDate.confidence,
                    node: (
                      <div key="deliveryDate" className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label htmlFor="scan-delivery-date">
                            Delivery Date
                          </Label>
                          {extracted.deliveryDate.confidence === "low" && (
                            <CheckThisTag />
                          )}
                        </div>
                        <Input
                          id="scan-delivery-date"
                          type="date"
                          value={deliveryDate}
                          onChange={(e) => setDeliveryDate(e.target.value)}
                          className={`min-h-[44px] rounded-xl text-base ${lowBorderClass(
                            extracted.deliveryDate.confidence
                          )}`}
                        />
                      </div>
                    ),
                  },
                  {
                    key: "paidDate",
                    confidence: extracted.paidDate.confidence,
                    node: (
                      <div key="paidDate" className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label htmlFor="scan-paid-date">Paid Date</Label>
                          {extracted.paidDate.confidence === "low" && (
                            <CheckThisTag />
                          )}
                        </div>
                        <Input
                          id="scan-paid-date"
                          type="date"
                          value={paidDate}
                          onChange={(e) => setPaidDate(e.target.value)}
                          className={`min-h-[44px] rounded-xl text-base ${lowBorderClass(
                            extracted.paidDate.confidence
                          )}`}
                        />
                      </div>
                    ),
                  },
                ]
                  .sort(
                    (a, b) =>
                      (a.confidence === "low" ? 0 : 1) -
                      (b.confidence === "low" ? 0 : 1)
                  )
                  .map((f) => f.node)}
              </CardContent>
            </Card>

            {/* 3. Measurements (chips) */}
            <Card className="rounded-[24px]">
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="font-serif text-lg">
                    Measurements
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <select
                      value={garmentType}
                      onChange={(e) =>
                        setGarmentType(e.target.value as typeof garmentType)
                      }
                      className="min-h-[36px] rounded-full border border-input bg-card px-3 text-xs font-medium"
                    >
                      {garmentTypes.map((g) => (
                        <option key={g.key} value={g.key}>
                          {g.label}
                        </option>
                      ))}
                    </select>
                    <div className="inline-flex rounded-full border border-border bg-muted/50 p-0.5 text-xs">
                      {(["in", "cm"] as const).map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() => setUnit(u)}
                          className={`rounded-full px-3 py-1 font-semibold transition ${
                            unit === u
                              ? "bg-[#7A1F48] text-white"
                              : "text-muted-foreground"
                          }`}
                        >
                          {u}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {sortedMeasurements.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No measurements detected on this slip.
                  </p>
                ) : (
                  sortedMeasurements.map(({ m, originalIndex }) => (
                    <div
                      key={`${m.fieldKey}-${originalIndex}`}
                      className={`rounded-2xl border border-border p-3 space-y-2 ${lowBorderClass(
                        m.confidence
                      )}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Label className="text-sm font-semibold">
                          {m.label}
                        </Label>
                        {m.confidence === "low" && <CheckThisTag />}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {m.values.map((val, chipIdx) => (
                          <span
                            key={`${val}-${chipIdx}`}
                            className="inline-flex items-center gap-1 rounded-full bg-[#B84C74]/15 px-3 py-1 text-xs font-semibold text-[#7A1F48] dark:bg-[#B84C74]/25 dark:text-[#F4C4D7]"
                          >
                            {val}
                            {unit === "in" ? '"' : " cm"}
                            <button
                              type="button"
                              onClick={() =>
                                removeMeasurementChip(originalIndex, chipIdx)
                              }
                              className="ml-0.5 rounded-full p-0.5 hover:bg-[#7A1F48]/20"
                              aria-label={`Remove ${val}`}
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}

                        <div className="flex items-center gap-1">
                          <Input
                            type="number"
                            inputMode="decimal"
                            step="any"
                            placeholder="+ value"
                            value={m.draftInput}
                            onChange={(e) =>
                              setMeasurements((prev) =>
                                prev.map((row, i) =>
                                  i === originalIndex
                                    ? { ...row, draftInput: e.target.value }
                                    : row
                                )
                              )
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                addMeasurementChip(originalIndex);
                              }
                            }}
                            className="h-8 w-20 rounded-full px-2.5 text-xs"
                          />
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            onClick={() => addMeasurementChip(originalIndex)}
                            className="h-8 w-8 rounded-full"
                            aria-label="Add measurement value"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            {/* 4. Items and prices */}
            <Card className="rounded-[24px]">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="font-serif text-lg">
                    Items and prices ({items.length})
                  </CardTitle>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setItems((prev) => [
                        ...prev,
                        {
                          key: `item-${Date.now()}`,
                          garmentType,
                          description: "",
                          designNote: "",
                          price: "0",
                          confidence: "high",
                        },
                      ])
                    }
                    className="min-h-[36px] rounded-full gap-1 px-4"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {sortedItems.map(({ item, originalIndex }) => (
                  <div
                    key={item.key}
                    className={`rounded-2xl border border-border p-3.5 space-y-2.5 ${lowBorderClass(
                      item.confidence
                    )}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <select
                          value={item.garmentType}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((row, i) =>
                                i === originalIndex
                                  ? { ...row, garmentType: e.target.value }
                                  : row
                              )
                            )
                          }
                          className="min-h-[40px] rounded-full border border-input bg-card px-3 text-sm font-medium"
                        >
                          {garmentTypes.map((g) => (
                            <option key={g.key} value={g.key}>
                              {g.label}
                            </option>
                          ))}
                        </select>
                        {item.confidence === "low" && <CheckThisTag />}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold text-muted-foreground">
                          ₹
                        </span>
                        <Input
                          type="number"
                          inputMode="decimal"
                          step="any"
                          min="0"
                          value={item.price}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((row, i) =>
                                i === originalIndex
                                  ? { ...row, price: e.target.value }
                                  : row
                              )
                            )
                          }
                          className="min-h-[40px] w-24 rounded-xl text-right text-sm font-semibold"
                        />
                        {items.length > 1 && (
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() =>
                              setItems((prev) =>
                                prev.filter((_, i) => i !== originalIndex)
                              )
                            }
                            className="min-h-[40px] min-w-[40px] rounded-full text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>

                    <Input
                      placeholder="Description"
                      value={item.description}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, i) =>
                            i === originalIndex
                              ? { ...row, description: e.target.value }
                              : row
                          )
                        )
                      }
                      className="min-h-[40px] rounded-xl text-sm"
                    />
                    <Input
                      placeholder="Design note"
                      value={item.designNote}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, i) =>
                            i === originalIndex
                              ? { ...row, designNote: e.target.value }
                              : row
                          )
                        )
                      }
                      className="min-h-[40px] rounded-xl text-sm"
                    />
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* 5. Payment */}
            <Card className="rounded-[24px]">
              <CardHeader className="pb-3">
                <CardTitle className="font-serif text-lg">Payment</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="scan-adv">Advance Paid (₹)</Label>
                      {extracted.advance.confidence === "low" && (
                        <CheckThisTag />
                      )}
                    </div>
                    <Input
                      id="scan-adv"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min="0"
                      value={advance}
                      onChange={(e) => setAdvance(e.target.value)}
                      className={`min-h-[44px] rounded-xl text-base ${lowBorderClass(
                        extracted.advance.confidence
                      )}`}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label>Payment Mode</Label>
                    <div className="flex gap-2">
                      {(["cash", "upi", "bank"] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setPaymentMode(mode)}
                          className={`min-h-[44px] flex-1 rounded-full border px-3 text-xs font-semibold uppercase transition ${
                            paymentMode === mode
                              ? "border-[#7A1F48] bg-[#7A1F48] text-white"
                              : "border-border bg-card text-foreground hover:border-[#B84C74]"
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="scan-notes">Notes</Label>
                    {extracted.notes.confidence === "low" && <CheckThisTag />}
                  </div>
                  <Textarea
                    id="scan-notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={2}
                    className={`rounded-xl text-base ${lowBorderClass(
                      extracted.notes.confidence
                    )}`}
                  />
                </div>
              </CardContent>
            </Card>

            {saveError && (
              <p
                role="alert"
                className="rounded-2xl bg-destructive/10 px-4 py-2.5 text-sm text-destructive"
              >
                {saveError}
              </p>
            )}

            {/* Sticky plum Save pill */}
            <div className="sticky bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-20 pt-2 md:bottom-4">
              <Button
                type="submit"
                disabled={isPending}
                className="w-full min-h-[52px] rounded-full bg-[#7A1F48] text-base font-semibold text-white shadow-lg hover:bg-[#64183a]"
              >
                {isPending ? "Saving..." : "Save"}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
