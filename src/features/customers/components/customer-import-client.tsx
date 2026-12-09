"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as XLSX from "xlsx";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { normalizeIndianPhone } from "@/lib/format";
import {
  importCustomersBatch,
  type BatchImportResult,
} from "@/features/customers/actions";

type RawRow = Record<string, string>;

type ColumnMapping = {
  name: string;
  phone: string;
  address: string;
  notes: string;
};

type EditedRow = {
  name?: string;
  phone?: string;
  address?: string;
  notes?: string;
  skipped?: boolean;
};

function guessColumn(headers: string[], candidates: string[]): string {
  for (const cand of candidates) {
    const exact = headers.find((h) => h.trim().toLowerCase() === cand);
    if (exact) return exact;
  }
  for (const cand of candidates) {
    const partial = headers.find((h) => h.trim().toLowerCase().includes(cand));
    if (partial) return partial;
  }
  return "";
}

export function CustomerImportClient({
  existingPhones,
}: {
  existingPhones: string[];
}) {
  const router = useRouter();
  const [fileName, setFileName] = useState<string | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<RawRow[]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>({
    name: "",
    phone: "",
    address: "",
    notes: "",
  });
  const [edits, setEdits] = useState<Record<number, EditedRow>>({});
  const [parseError, setParseError] = useState<string | null>(null);
  const [result, setResult] = useState<BatchImportResult | null>(null);
  const [isPending, startTransition] = useTransition();

  const existingPhoneSet = useMemo(
    () => new Set(existingPhones.map(normalizeIndianPhone)),
    [existingPhones]
  );

  function handleDownloadTemplate() {
    const sample = [
      {
        Name: "Priya Deshmukh",
        Phone: "9876543210",
        Address: "MG Road, Pune",
        Notes: "Prefers cotton lining",
      },
      {
        Name: "Anjali Kulkarni",
        Phone: "9123456789",
        Address: "Kothrud, Pune",
        Notes: "",
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Customers");
    XLSX.writeFile(wb, "StitchBook-Customers-Template.xlsx");
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setParseError(null);
    setResult(null);
    setEdits({});

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const firstSheet = workbook.SheetNames[0];
      if (!firstSheet) {
        setParseError("The uploaded file has no sheets.");
        return;
      }

      const sheet = workbook.Sheets[firstSheet];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
        defval: "",
        raw: false,
      });

      if (rows.length === 0) {
        setParseError("No rows found in the uploaded file.");
        return;
      }

      const detectedHeaders = Object.keys(rows[0]);
      const normalizedRows: RawRow[] = rows.map((r) => {
        const obj: RawRow = {};
        for (const h of detectedHeaders) {
          obj[h] = String(r[h] ?? "").trim();
        }
        return obj;
      });

      setFileName(file.name);
      setHeaders(detectedHeaders);
      setRawRows(normalizedRows);
      setMapping({
        name: guessColumn(detectedHeaders, ["name", "customer name", "customer"]),
        phone: guessColumn(detectedHeaders, ["phone", "mobile", "contact", "number"]),
        address: guessColumn(detectedHeaders, ["address", "area", "location"]),
        notes: guessColumn(detectedHeaders, ["notes", "note", "remarks"]),
      });
    } catch {
      setParseError("Could not read file. Upload a valid .xlsx or .csv file.");
    }
  }

  const evaluatedRows = useMemo(() => {
    const seenPhones = new Set<string>();

    return rawRows.map((raw, idx) => {
      const edit = edits[idx] ?? {};
      const name = (edit.name ?? (mapping.name ? raw[mapping.name] : "")) || "";
      const phone =
        (edit.phone ?? (mapping.phone ? raw[mapping.phone] : "")) || "";
      const address =
        (edit.address ?? (mapping.address ? raw[mapping.address] : "")) || "";
      const notes =
        (edit.notes ?? (mapping.notes ? raw[mapping.notes] : "")) || "";

      const normPhone = normalizeIndianPhone(phone);
      const validPhone = /^[6-9]\d{9}$/.test(normPhone);
      const dupDb = validPhone && existingPhoneSet.has(normPhone);
      const dupFile = validPhone && !dupDb && seenPhones.has(normPhone);

      if (validPhone && !dupDb && !edit.skipped) {
        seenPhones.add(normPhone);
      }

      let errorLabel: string | null = null;
      if (!name.trim()) {
        errorLabel = "Name required";
      } else if (!validPhone) {
        errorLabel = "Invalid 10-digit phone";
      } else if (dupDb) {
        errorLabel = "Duplicate (already exists)";
      } else if (dupFile) {
        errorLabel = "Duplicate (in file)";
      }

      const isSkipped = Boolean(edit.skipped);
      const isValid = !errorLabel && !isSkipped;

      return {
        idx,
        name,
        phone,
        address,
        notes,
        isSkipped,
        errorLabel,
        isDuplicate: dupDb || dupFile,
        isValid,
      };
    });
  }, [rawRows, edits, mapping, existingPhoneSet]);

  const counts = useMemo(() => {
    const valid = evaluatedRows.filter((r) => r.isValid).length;
    const duplicates = evaluatedRows.filter(
      (r) => !r.isSkipped && r.isDuplicate
    ).length;
    const skipped = evaluatedRows.filter(
      (r) => r.isSkipped || (!r.isValid && !r.isDuplicate)
    ).length;
    return { valid, duplicates, skipped };
  }, [evaluatedRows]);

  function updateRowEdit(idx: number, patch: EditedRow) {
    setEdits((prev) => ({
      ...prev,
      [idx]: { ...(prev[idx] ?? {}), ...patch },
    }));
  }

  function handleImport() {
    const rowsToImport = evaluatedRows
      .filter((r) => r.isValid)
      .map((r) => ({
        name: r.name.trim(),
        phone: r.phone.trim(),
        address: r.address.trim() || undefined,
        notes: r.notes.trim() || undefined,
      }));

    if (rowsToImport.length === 0) return;

    startTransition(async () => {
      const res = await importCustomersBatch(rowsToImport);
      setResult({
        ...res,
        skipped: res.skipped + counts.skipped,
        duplicates: res.duplicates + counts.duplicates,
      });
      if (res.ok) {
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/customers"
            className="inline-flex min-h-[36px] items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            All customers
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">
            Import Customers
          </h1>
          <p className="text-sm text-muted-foreground">
            Upload an Excel (.xlsx) or CSV (.csv) file to add customers in bulk.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={handleDownloadTemplate}
          className="min-h-[44px] gap-2 bg-card"
        >
          <Download className="h-4 w-4" />
          Download sample template
        </Button>
      </div>

      {/* Upload Box */}
      <Card>
        <CardContent className="pt-5">
          <label className="flex min-h-[110px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-stone-300 bg-stone-50 p-6 text-center hover:border-rose-900 hover:bg-rose-50/30">
            <Upload className="h-7 w-7 text-rose-900 dark:text-rose-300" />
            <div className="space-y-0.5">
              <p className="font-medium text-foreground">
                {fileName ? fileName : "Tap to choose .xlsx or .csv file"}
              </p>
              <p className="text-xs text-muted-foreground">
                Columns: Name, Phone, Address (optional), Notes (optional)
              </p>
            </div>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>
          {parseError && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {parseError}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Import Result Summary */}
      {result && (
        <Card
          className={
            result.ok
              ? "border-emerald-300 bg-emerald-50/50"
              : "border-destructive bg-destructive/5"
          }
        >
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              {result.ok ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-700" />
              ) : (
                <AlertCircle className="h-5 w-5 text-destructive" />
              )}
              {result.ok ? "Import Complete" : "Import Failed"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {result.error && (
              <p className="text-sm text-destructive">{result.error}</p>
            )}
            <div className="flex flex-wrap gap-3 text-sm">
              <Badge className="bg-emerald-700 text-white">
                Added: {result.added}
              </Badge>
              <Badge variant="secondary">
                Duplicates: {result.duplicates}
              </Badge>
              <Badge variant="outline">Skipped: {result.skipped}</Badge>
            </div>
            <Link
              href="/customers"
              className={buttonVariants({
                className:
                  "min-h-[44px] bg-rose-900 hover:bg-rose-800 text-white",
              })}
            >
              View Customers
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Column Mapping + Preview */}
      {rawRows.length > 0 && !result && (
        <>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <FileSpreadsheet className="h-4 w-4 text-rose-900 dark:text-rose-300" />
                Map Columns ({rawRows.length} rows found)
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {(
                [
                  { key: "name", label: "Name *" },
                  { key: "phone", label: "Phone *" },
                  { key: "address", label: "Address" },
                  { key: "notes", label: "Notes" },
                ] as const
              ).map((field) => (
                <div key={field.key} className="space-y-1.5">
                  <Label>{field.label}</Label>
                  <select
                    value={mapping[field.key]}
                    onChange={(e) =>
                      setMapping((prev) => ({
                        ...prev,
                        [field.key]: e.target.value,
                      }))
                    }
                    className="flex min-h-[44px] w-full rounded-md border border-input bg-card px-3 text-sm"
                  >
                    <option value="">— None —</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Badge className="bg-emerald-700 text-white">
                Ready: {counts.valid}
              </Badge>
              <Badge variant="secondary">
                Duplicates: {counts.duplicates}
              </Badge>
              <Badge variant="outline">
                Errors / Skipped: {counts.skipped}
              </Badge>
            </div>

            <Button
              type="button"
              disabled={isPending || counts.valid === 0}
              onClick={handleImport}
              className="min-h-[44px] bg-rose-900 hover:bg-rose-800 text-white"
            >
              {isPending
                ? "Importing..."
                : `Import ${counts.valid} ${
                    counts.valid === 1 ? "customer" : "customers"
                  }`}
            </Button>
          </div>

          <div className="space-y-2.5">
            {evaluatedRows.map((row) => (
              <Card
                key={row.idx}
                className={`p-3.5 space-y-3 ${
                  row.isSkipped ? "opacity-50 bg-stone-50" : "bg-card"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-muted-foreground">
                      Row #{row.idx + 1}
                    </span>
                    {row.isSkipped ? (
                      <Badge variant="outline">Skipped</Badge>
                    ) : row.errorLabel ? (
                      <Badge variant="destructive">{row.errorLabel}</Badge>
                    ) : (
                      <Badge className="bg-emerald-100 text-emerald-900">
                        Ready
                      </Badge>
                    )}
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      updateRowEdit(row.idx, { skipped: !row.isSkipped })
                    }
                    className="min-h-[36px] text-xs"
                  >
                    {row.isSkipped ? "Include" : "Skip"}
                  </Button>
                </div>

                {!row.isSkipped && (
                  <div className="grid gap-2 sm:grid-cols-4">
                    <Input
                      value={row.name}
                      onChange={(e) =>
                        updateRowEdit(row.idx, { name: e.target.value })
                      }
                      placeholder="Name *"
                      className="min-h-[40px] text-sm"
                    />
                    <Input
                      type="tel"
                      inputMode="numeric"
                      value={row.phone}
                      onChange={(e) =>
                        updateRowEdit(row.idx, { phone: e.target.value })
                      }
                      placeholder="10-digit phone *"
                      className="min-h-[40px] text-sm"
                    />
                    <Input
                      value={row.address}
                      onChange={(e) =>
                        updateRowEdit(row.idx, { address: e.target.value })
                      }
                      placeholder="Address"
                      className="min-h-[40px] text-sm"
                    />
                    <Input
                      value={row.notes}
                      onChange={(e) =>
                        updateRowEdit(row.idx, { notes: e.target.value })
                      }
                      placeholder="Notes"
                      className="min-h-[40px] text-sm"
                    />
                  </div>
                )}
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

