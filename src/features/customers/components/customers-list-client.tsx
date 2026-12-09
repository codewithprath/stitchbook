"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Phone, Plus, Search, Upload, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DressFormMark } from "@/components/brand/stitchbook-assets";
import { formatDateDDMMYYYY, formatINR } from "@/lib/format";
import { CustomerFormDialog } from "@/features/customers/components/customer-form-dialog";
import type { CustomerRow } from "@/features/customers/types";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

export function CustomersListClient({
  initialCustomers,
}: {
  initialCustomers: CustomerRow[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [addOpen, setAddOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return initialCustomers;
    const digitsQuery = q.replace(/\D/g, "");
    return initialCustomers.filter((c) => {
      const nameMatch = c.name.toLowerCase().includes(q);
      const phoneMatch = digitsQuery
        ? (c.phone ?? "").includes(digitsQuery)
        : (c.phone ?? "").toLowerCase().includes(q);
      return nameMatch || phoneMatch;
    });
  }, [initialCustomers, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Customers</h1>
          <p className="text-sm text-muted-foreground">
            {initialCustomers.length}{" "}
            {initialCustomers.length === 1 ? "customer" : "customers"} in your
            book
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/customers/import"
            className={buttonVariants({
              variant: "outline",
              className: "min-h-[48px] gap-2 bg-card",
            })}
          >
            <Upload className="h-4 w-4" />
            Import
          </Link>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setAddOpen(true)}
            className="min-h-[48px] gap-2 font-semibold"
          >
            <Plus className="h-4 w-4" />
            Add customer
          </Button>
        </div>
      </div>

      {/* Rounded pill search with gold circular search icon */}
      <div className="relative flex items-center">
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name or 10-digit phone..."
          className="min-h-[48px] rounded-full bg-card pl-5 pr-20 text-base shadow-sm"
          aria-label="Filter customers"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Clear search"
            className="absolute right-12 flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-1.5 flex h-9 w-9 items-center justify-center rounded-full bg-[#D4AF37] text-[#2A1620]"
        >
          <Search className="h-4 w-4" />
        </span>
      </div>

      {filtered.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-3 p-8 text-center">
          <DressFormMark className="h-14 w-14" />
          <p className="font-medium">
            {query ? "No matching customers" : "No customers yet"}
          </p>
          <p className="text-sm text-muted-foreground">
            {query
              ? "Try a different name or phone number."
              : "Tap Add customer to save your first customer."}
          </p>
        </Card>
      ) : (
        <>
          {/* Mobile card list */}
          <div className="space-y-2.5 md:hidden">
            {filtered.map((customer) => {
              const balance = customer.pending_balance ?? 0;
              return (
                <Link
                  key={customer.id}
                  href={`/customers/${customer.id}`}
                  className="flex min-h-[68px] items-center justify-between gap-3 rounded-[24px] border border-border bg-card px-4 py-3 shadow-[0_4px_16px_rgba(122,31,72,0.04)] active:bg-accent/40"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F9E8EE] dark:bg-[#361928] text-sm font-bold text-[#7A1F48] dark:text-[#F3B7CE]">
                      {getInitials(customer.name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-foreground">
                        {customer.name}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Phone className="h-3.5 w-3.5 shrink-0" />
                        <span>{customer.phone ?? "No phone"}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {balance > 0 && (
                      <Badge className="rounded-full bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/30 text-xs font-semibold">
                        {formatINR(balance)}
                      </Badge>
                    )}
                    <ChevronRight className="h-5 w-5 text-muted-foreground" />
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Desktop table */}
          <Card className="hidden overflow-hidden p-0 md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Address</TableHead>
                  <TableHead>Pending Balance</TableHead>
                  <TableHead>Added</TableHead>
                  <TableHead className="w-[80px] text-right">View</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((customer) => {
                  const balance = customer.pending_balance ?? 0;
                  return (
                    <TableRow
                      key={customer.id}
                      className="cursor-pointer transition-colors hover:bg-accent/40"
                      onClick={() => router.push(`/customers/${customer.id}`)}
                    >
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F9E8EE] dark:bg-[#361928] text-xs font-bold text-[#7A1F48] dark:text-[#F3B7CE]">
                            {getInitials(customer.name)}
                          </span>
                          <span>{customer.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>{customer.phone ?? "—"}</TableCell>
                      <TableCell className="max-w-xs truncate text-muted-foreground">
                        {customer.address || "—"}
                      </TableCell>
                      <TableCell>
                        {balance > 0 ? (
                          <Badge className="rounded-full bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/30">
                            {formatINR(balance)}
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            —
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatDateDDMMYYYY(customer.created_at)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Link
                          href={`/customers/${customer.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex min-h-[36px] items-center text-sm font-semibold text-[#7A1F48] dark:text-[#F3B7CE] hover:underline"
                        >
                          Open
                        </Link>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        </>
      )}

      <CustomerFormDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        onSuccess={(id) => router.push(`/customers/${id}`)}
      />
    </div>
  );
}
