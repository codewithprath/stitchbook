"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  StickyNote,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DressFormMark,
  SewingPatternOverlay,
} from "@/components/brand/stitchbook-assets";
import { formatDateDDMMYYYY, formatINR } from "@/lib/format";
import { buildWhatsAppDeepLink } from "@/features/messaging/templates";
import { getStatusMeta } from "@/features/orders/constants";
import { CustomerFormDialog } from "@/features/customers/components/customer-form-dialog";
import { DeleteCustomerDialog } from "@/features/customers/components/delete-customer-dialog";
import { CustomerMeasurementsTab } from "@/features/measurements/components/customer-measurements-tab";
import type { CustomerDetailData } from "@/features/customers/types";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

export function CustomerDetailClient({ data }: { data: CustomerDetailData }) {
  const { customer, stats, orders, measurementSets, fieldDefs } = data;
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <div className="space-y-5">
      <Link
        href="/customers"
        className="inline-flex min-h-[36px] items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        All customers
      </Link>

      {/* Header with Large Avatar, Playfair Name, Call & WhatsApp round buttons */}
      <Card className="p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#F9E8EE] dark:bg-[#361928] text-xl font-bold text-[#7A1F48] dark:text-[#F3B7CE] ring-2 ring-[#D4AF37]/40">
              {getInitials(customer.name)}
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                {customer.name}
              </h1>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {customer.phone ?? "No phone"} · Since{" "}
                {formatDateDDMMYYYY(customer.created_at)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {customer.phone && (
              <>
                <a
                  href={`tel:${customer.phone}`}
                  aria-label={`Call ${customer.name}`}
                  className={buttonVariants({
                    variant: "outline",
                    size: "icon-lg",
                    className:
                      "h-12 w-12 rounded-full border-[#7A1F48]/30 bg-card text-[#7A1F48] dark:text-[#F3B7CE]",
                  })}
                >
                  <Phone className="h-5 w-5" />
                </a>
                <a
                  href={buildWhatsAppDeepLink(
                    customer.phone,
                    `Namaste ${customer.name},`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`WhatsApp ${customer.name}`}
                  className={buttonVariants({
                    variant: "outline",
                    size: "icon-lg",
                    className:
                      "h-12 w-12 rounded-full border-[#22C55E]/40 bg-[#22C55E]/10 text-[#15803D] dark:text-[#86EFAC]",
                  })}
                >
                  <MessageCircle className="h-5 w-5" />
                </a>
              </>
            )}

            <Button
              type="button"
              variant="outline"
              onClick={() => setEditOpen(true)}
              className="gap-2"
            >
              <Pencil className="h-4 w-4" />
              Edit
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteOpen(true)}
              className="gap-2 text-[#EF4444] hover:text-[#EF4444]"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </Button>
          </div>
        </div>
      </Card>

      {/* Segmented Pill Tabs */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="flex w-full justify-start gap-1 overflow-x-auto rounded-full bg-muted p-1 sm:w-auto sm:inline-flex h-12">
          <TabsTrigger
            value="overview"
            className="min-h-[40px] shrink-0 whitespace-nowrap rounded-full px-4 text-sm font-semibold data-[active]:bg-[#7A1F48] data-[active]:text-white"
          >
            Overview
          </TabsTrigger>
          <TabsTrigger
            value="measurements"
            className="min-h-[40px] shrink-0 whitespace-nowrap rounded-full px-4 text-sm font-semibold data-[active]:bg-[#7A1F48] data-[active]:text-white"
          >
            Measurements ({measurementSets.length})
          </TabsTrigger>
          <TabsTrigger
            value="orders"
            className="min-h-[40px] shrink-0 whitespace-nowrap rounded-full px-4 text-sm font-semibold data-[active]:bg-[#7A1F48] data-[active]:text-white"
          >
            Orders ({orders.length})
          </TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Total Orders
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{stats.totalOrders}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Total Spent
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">
                  {formatINR(stats.totalSpent)}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Pending Balance
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p
                  className={`text-2xl font-bold ${
                    stats.pendingBalance > 0
                      ? "text-[#EF4444]"
                      : "text-[#22C55E]"
                  }`}
                >
                  {formatINR(stats.pendingBalance)}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Contact &amp; Notes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#B84C74]" />
                <div>
                  <p className="text-xs text-muted-foreground">Phone</p>
                  <p className="font-medium">{customer.phone || "—"}</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#B84C74]" />
                <div>
                  <p className="text-xs text-muted-foreground">Address</p>
                  <p className="whitespace-pre-line">
                    {customer.address || "No address saved"}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-[#B84C74]" />
                <div>
                  <p className="text-xs text-muted-foreground">Notes</p>
                  <p className="whitespace-pre-line">
                    {customer.notes || "No notes saved"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Measurements Tab */}
        <TabsContent value="measurements">
          <CustomerMeasurementsTab
            customerId={customer.id}
            customerName={customer.name}
            measurementSets={measurementSets}
            fieldDefs={fieldDefs}
            garmentTypes={data.garmentTypes}
          />
        </TabsContent>

        {/* Orders Tab */}
        <TabsContent value="orders" className="space-y-3">
          <div className="flex justify-end">
            <Link
              href={`/orders/new?customerId=${customer.id}`}
              className={buttonVariants({
                className: "min-h-[48px] gap-2",
              })}
            >
              <Plus className="h-4 w-4" />
              New order
            </Link>
          </div>

          {orders.length === 0 ? (
            <Card className="flex flex-col items-center justify-center gap-3 p-10 text-center">
              <DressFormMark className="h-16 w-16" />
              <p className="font-heading text-lg font-semibold">No orders yet</p>
              <p className="text-sm text-muted-foreground">
                Create the first order for {customer.name} to get started.
              </p>
            </Card>
          ) : (
            <>
              {/* Mobile Order Cards */}
              <div className="space-y-2.5 md:hidden">
                {orders.map((order) => {
                  const statusMeta = getStatusMeta(order.status);
                  return (
                    <Link
                      key={order.id}
                      href={`/orders/${order.id}`}
                      className="block"
                    >
                      <Card className="relative overflow-hidden p-4 transition-colors hover:bg-accent/30">
                        <SewingPatternOverlay />
                        <div className="relative z-10 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold">
                              #{order.order_no}
                            </span>
                            {order.is_urgent && (
                              <Badge className="rounded-full bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/30">
                                Urgent
                              </Badge>
                            )}
                          </div>
                          <Badge
                            variant="secondary"
                            className={`rounded-full border gap-1.5 ${statusMeta.badgeClass}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                            />
                            {statusMeta.label}
                          </Badge>
                        </div>
                        <div className="relative z-10 mt-2 flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">
                            Order: {formatDateDDMMYYYY(order.order_date)}
                          </span>
                          <span className="font-semibold">
                            {formatINR(order.total_amount)}
                          </span>
                        </div>
                        {order.balance > 0 && (
                          <p className="relative z-10 mt-1 text-xs font-medium text-[#EF4444]">
                            Balance due: {formatINR(order.balance)}
                          </p>
                        )}
                      </Card>
                    </Link>
                  );
                })}
              </div>

              {/* Desktop Orders Table */}
              <Card className="hidden overflow-hidden p-0 md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order #</TableHead>
                      <TableHead>Order Date</TableHead>
                      <TableHead>Delivery</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="text-right">Balance</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orders.map((order) => {
                      const statusMeta = getStatusMeta(order.status);
                      return (
                        <TableRow
                          key={order.id}
                          className="hover:bg-accent/40 transition-colors"
                        >
                          <TableCell className="font-medium">
                            <Link
                              href={`/orders/${order.id}`}
                              className="mr-2 font-semibold text-[#7A1F48] dark:text-[#F3B7CE] hover:underline"
                            >
                              #{order.order_no}
                            </Link>
                            {order.is_urgent && (
                              <Badge className="rounded-full bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/30">
                                Urgent
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            {formatDateDDMMYYYY(order.order_date)}
                          </TableCell>
                          <TableCell>
                            {formatDateDDMMYYYY(order.delivery_date)}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="secondary"
                              className={`rounded-full border gap-1.5 ${statusMeta.badgeClass}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                              />
                              {statusMeta.label}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            {formatINR(order.total_amount)}
                          </TableCell>
                          <TableCell className="text-right">
                            {order.balance > 0 ? (
                              <span className="font-medium text-[#EF4444]">
                                {formatINR(order.balance)}
                              </span>
                            ) : (
                              <span className="text-[#22C55E]">Paid</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </Card>
            </>
          )}
        </TabsContent>
      </Tabs>

      <CustomerFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        customer={customer}
      />

      <DeleteCustomerDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        customerId={customer.id}
        customerName={customer.name}
      />
    </div>
  );
}
