"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Camera,
  Gem,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  TrendingUp,
  Truck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  createJewelleryCategory,
  recordJewelleryPurchase,
  recordJewellerySale,
  upsertJewelleryItem,
} from "@/features/jewellery/actions";
import type {
  JewelleryItemRow,
  JewelleryPageData,
} from "@/features/jewellery/types";
import {
  JEWELLERY_CHANNELS,
  computeJewelleryProfit,
  computeUnitProfit,
} from "@/features/jewellery/utils";
import { formatDateDDMMYYYY, formatINR } from "@/lib/format";
import { compressImageFile } from "@/lib/image-compress";
import { createClient } from "@/lib/supabase/client";

function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function JewelleryClient({ data }: { data: JewelleryPageData }) {
  const router = useRouter();
  const [tab, setTab] = useState<"items" | "sales" | "purchases">("items");
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [isPending, startTransition] = useTransition();

  // Add/Edit item dialog
  const [itemDialogOpen, setItemDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<JewelleryItemRow | null>(null);
  const [itemName, setItemName] = useState("");
  const [itemCategory, setItemCategory] = useState(
    data.categories[0]?.key ?? "necklace"
  );
  const [itemCode, setItemCode] = useState("");
  const [photoPath, setPhotoPath] = useState<string | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [purchasePrice, setPurchasePrice] = useState("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [openingQty, setOpeningQty] = useState("0");
  const [lowStockLevel, setLowStockLevel] = useState("3");
  const [itemNotes, setItemNotes] = useState("");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [showNewCat, setShowNewCat] = useState(false);
  const [itemError, setItemError] = useState<string | null>(null);

  // Record purchase dialog
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [purItemId, setPurItemId] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [purDate, setPurDate] = useState(todayISO());
  const [purQty, setPurQty] = useState("1");
  const [purUnitCost, setPurUnitCost] = useState("");
  const [updateCostOnItem, setUpdateCostOnItem] = useState(true);
  const [purNote, setPurNote] = useState("");
  const [purError, setPurError] = useState<string | null>(null);

  // Record sale dialog
  const [saleOpen, setSaleOpen] = useState(false);
  const [saleItemId, setSaleItemId] = useState("");
  const [saleDate, setSaleDate] = useState(todayISO());
  const [saleQty, setSaleQty] = useState("1");
  const [salePrice, setSalePrice] = useState("");
  const [saleChannel, setSaleChannel] = useState<string>("Online");
  const [saleCustomerId, setSaleCustomerId] = useState("");
  const [saleMode, setSaleMode] = useState<"cash" | "upi" | "bank">("upi");
  const [saleStatus, setSaleStatus] = useState<"paid" | "pending">("paid");
  const [amountReceived, setAmountReceived] = useState("");
  const [saleNote, setSaleNote] = useState("");
  const [saleError, setSaleError] = useState<string | null>(null);

  const categoryLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of data.categories) {
      map.set(c.key, c.label);
    }
    return map;
  }, [data.categories]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.items.filter((item) => {
      if (catFilter !== "all" && item.category !== catFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.item_code ?? "").toLowerCase().includes(q)
      );
    });
  }, [data.items, catFilter, search]);

  const liveUnitProfit = useMemo(() => {
    return computeUnitProfit(
      Number(sellingPrice || 0),
      Number(purchasePrice || 0)
    );
  }, [sellingPrice, purchasePrice]);

  const selectedSaleItem = useMemo(() => {
    return data.items.find((i) => i.id === saleItemId) ?? null;
  }, [data.items, saleItemId]);

  const liveSaleProfit = useMemo(() => {
    if (!selectedSaleItem) return 0;
    return computeJewelleryProfit(
      Number(salePrice || 0),
      selectedSaleItem.purchase_price,
      Number(saleQty || 0)
    );
  }, [selectedSaleItem, salePrice, saleQty]);

  function handleMonthChange(nextMonth: string) {
    if (!nextMonth) return;
    router.push(`/jewellery?month=${nextMonth}`);
  }

  function openAddItem() {
    setEditingItem(null);
    setItemName("");
    setItemCategory(data.categories[0]?.key ?? "necklace");
    setItemCode("");
    setPhotoPath(null);
    setPhotoPreview(null);
    setPurchasePrice("");
    setSellingPrice("");
    setOpeningQty("0");
    setLowStockLevel("3");
    setItemNotes("");
    setItemError(null);
    setItemDialogOpen(true);
  }

  function openEditItem(item: JewelleryItemRow) {
    setEditingItem(item);
    setItemName(item.name);
    setItemCategory(item.category);
    setItemCode(item.item_code ?? "");
    setPhotoPath(item.photo_path);
    setPhotoPreview(item.photo_url);
    setPurchasePrice(String(item.purchase_price));
    setSellingPrice(String(item.selling_price));
    setOpeningQty(String(item.quantity_in_stock));
    setLowStockLevel(String(item.low_stock_level));
    setItemNotes(item.notes ?? "");
    setItemError(null);
    setItemDialogOpen(true);
  }

  function openPurchaseFor(item?: JewelleryItemRow) {
    const target = item ?? data.items[0];
    setPurItemId(target?.id ?? "");
    setSupplierName("");
    setPurDate(todayISO());
    setPurQty("1");
    setPurUnitCost(target ? String(target.purchase_price) : "");
    setUpdateCostOnItem(true);
    setPurNote("");
    setPurError(null);
    setPurchaseOpen(true);
  }

  function openSaleFor(item?: JewelleryItemRow) {
    const target = item ?? data.items.find((i) => i.quantity_in_stock > 0) ?? data.items[0];
    setSaleItemId(target?.id ?? "");
    setSaleDate(todayISO());
    setSaleQty("1");
    setSalePrice(target ? String(target.selling_price) : "");
    setSaleChannel("Online");
    setSaleCustomerId("");
    setSaleMode("upi");
    setSaleStatus("paid");
    setAmountReceived(target ? String(target.selling_price) : "0");
    setSaleNote("");
    setSaleError(null);
    setSaleOpen(true);
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setItemError(null);

    try {
      const blob = await compressImageFile(file);
      const supabase = createClient();
      const path = `items/jewellery-${Date.now()}.jpg`;
      const { error: uploadErr } = await supabase.storage
        .from("jewellery-photos")
        .upload(path, blob, { contentType: "image/jpeg", upsert: false });

      if (uploadErr) {
        setItemError(uploadErr.message);
        return;
      }

      setPhotoPath(path);
      setPhotoPreview(URL.createObjectURL(blob));
    } catch {
      setItemError("Could not process photo.");
    }
  }

  function handleAddCategory() {
    if (!newCategoryName.trim()) return;
    setItemError(null);
    startTransition(async () => {
      const res = await createJewelleryCategory(newCategoryName);
      if (!res.ok || !res.category) {
        setItemError(res.error ?? "Could not add category.");
        return;
      }
      setItemCategory(res.category.key);
      setNewCategoryName("");
      setShowNewCat(false);
      router.refresh();
    });
  }

  function handleSaveItem(e: React.FormEvent) {
    e.preventDefault();
    setItemError(null);
    startTransition(async () => {
      const res = await upsertJewelleryItem(
        {
          name: itemName,
          category: itemCategory,
          itemCode: itemCode || undefined,
          photoPath,
          purchasePrice: Number(purchasePrice || 0),
          sellingPrice: Number(sellingPrice || 0),
          quantityInStock: Number(openingQty || 0),
          lowStockLevel: Number(lowStockLevel || 0),
          notes: itemNotes || undefined,
          isActive: editingItem ? editingItem.is_active : true,
        },
        editingItem?.id
      );

      if (!res.ok) {
        setItemError(res.error ?? "Could not save item.");
        return;
      }

      setItemDialogOpen(false);
      router.refresh();
    });
  }

  function handleSavePurchase(e: React.FormEvent) {
    e.preventDefault();
    setPurError(null);
    startTransition(async () => {
      const res = await recordJewelleryPurchase({
        itemId: purItemId,
        supplierName,
        purchaseDate: purDate,
        quantity: Number(purQty || 0),
        unitCost: Number(purUnitCost || 0),
        updatePurchasePrice: updateCostOnItem,
        note: purNote || undefined,
      });
      if (!res.ok) {
        setPurError(res.error ?? "Could not record purchase.");
        return;
      }
      setPurchaseOpen(false);
      router.refresh();
    });
  }

  function handleSaveSale(e: React.FormEvent) {
    e.preventDefault();
    setSaleError(null);
    startTransition(async () => {
      const res = await recordJewellerySale({
        itemId: saleItemId,
        saleDate,
        quantity: Number(saleQty || 0),
        sellingPrice: Number(salePrice || 0),
        channel: saleChannel,
        customerId: saleCustomerId || null,
        mode: saleMode,
        paymentStatus: saleStatus,
        amountReceived:
          saleStatus === "paid"
            ? Number(salePrice || 0) * Number(saleQty || 0)
            : Number(amountReceived || 0),
        note: saleNote || undefined,
      });
      if (!res.ok) {
        setSaleError(res.error ?? "Could not record sale.");
        return;
      }
      setSaleOpen(false);
      router.refresh();
    });
  }

  const salesMonthTotal = data.sales.reduce(
    (s, row) => s + row.selling_price * row.quantity,
    0
  );
  const salesMonthProfit = data.sales.reduce((s, row) => s + row.profit, 0);
  const purchasesMonthTotal = data.purchases.reduce(
    (s, row) => s + row.total_cost,
    0
  );

  return (
    <div className="space-y-5 pb-12">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight">
            Jewellery
          </h1>
          <p className="text-sm text-muted-foreground">
            Track wholesale purchases, online &amp; shop sales, stock, and
            profit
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
            variant="outline"
            onClick={() => openPurchaseFor()}
            disabled={data.items.length === 0}
            className="min-h-[44px] rounded-full border-[#D4AF37] px-4 text-xs font-semibold text-[#8C6A08] dark:text-[#F4D984]"
          >
            <Truck className="mr-1.5 h-4 w-4" />
            Purchase
          </Button>
          <Button
            type="button"
            onClick={() => openSaleFor()}
            disabled={data.items.length === 0}
            className="min-h-[44px] rounded-full bg-[#7A1F48] px-4 text-xs font-semibold text-white hover:bg-[#64183a]"
          >
            <ShoppingBag className="mr-1.5 h-4 w-4 text-[#D4AF37]" />
            Record sale
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={openAddItem}
            className="min-h-[44px] rounded-full px-4 text-xs font-semibold"
          >
            <Plus className="mr-1 h-4 w-4" />
            Add item
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="rounded-[24px]">
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Stock Value (Cost)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl sm:text-2xl font-bold">
              {formatINR(data.summary.stockValueAtCost)}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-[24px]">
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Sales This Month
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl sm:text-2xl font-bold">
              {formatINR(data.summary.salesThisMonth)}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-[24px]">
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Profit This Month
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl sm:text-2xl font-bold text-[#7A1F48] dark:text-[#D4AF37]">
              {formatINR(data.summary.profitThisMonth)}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-[24px]">
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Pending Buyer Payments
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl sm:text-2xl font-bold text-amber-700 dark:text-amber-300">
              {formatINR(data.summary.pendingPaymentsFromBuyers)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Segmented Tabs */}
      <div className="inline-flex rounded-full border border-border bg-muted/60 p-1">
        {(
          [
            { key: "items", label: `Items (${data.items.length})` },
            { key: "sales", label: `Sales (${data.sales.length})` },
            { key: "purchases", label: `Purchases (${data.purchases.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`min-h-[40px] rounded-full px-4 text-xs font-semibold transition ${
              tab === t.key
                ? "bg-[#7A1F48] text-white"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: ITEMS */}
      {tab === "items" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search jewellery name or code..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="min-h-[44px] rounded-full pl-10 text-sm"
              />
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setCatFilter("all")}
                className={`min-h-[40px] shrink-0 rounded-full border px-4 text-xs font-semibold ${
                  catFilter === "all"
                    ? "border-[#7A1F48] bg-[#7A1F48] text-white"
                    : "border-border bg-card text-foreground"
                }`}
              >
                All
              </button>
              {data.categories.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setCatFilter(c.key)}
                  className={`min-h-[40px] shrink-0 rounded-full border px-4 text-xs font-semibold ${
                    catFilter === c.key
                      ? "border-[#7A1F48] bg-[#7A1F48] text-white"
                      : "border-border bg-card text-foreground"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          {filteredItems.length === 0 ? (
            <Card className="flex flex-col items-center justify-center gap-2 rounded-[24px] p-10 text-center">
              <Gem className="h-10 w-10 text-[#B84C74]" />
              <p className="font-serif text-lg font-semibold">
                No jewellery items yet
              </p>
              <p className="text-sm text-muted-foreground">
                Tap &ldquo;Add item&rdquo; to add necklaces, earrings, bangles,
                or sets.
              </p>
            </Card>
          ) : (
            <>
              {/* Mobile Photo Cards */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:hidden">
                {filteredItems.map((item) => {
                  const isLow = item.quantity_in_stock <= item.low_stock_level;
                  const unit = computeUnitProfit(
                    item.selling_price,
                    item.purchase_price
                  );
                  return (
                    <Card
                      key={item.id}
                      className="overflow-hidden rounded-[24px] p-4 space-y-3"
                    >
                      <div className="flex items-start gap-3">
                        {item.photo_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.photo_url}
                            alt={item.name}
                            className="h-16 w-16 shrink-0 rounded-2xl border border-border object-cover"
                          />
                        ) : (
                          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#7A1F48]/10 text-[#7A1F48] dark:bg-[#7A1F48]/30 dark:text-[#F4D984]">
                            <Gem className="h-7 w-7" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="truncate font-semibold text-base">
                              {item.name}
                            </p>
                            {isLow && (
                              <Badge className="shrink-0 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
                                Low Stock
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {categoryLabelMap.get(item.category) ??
                              item.category}
                            {item.item_code ? ` · ${item.item_code}` : ""}
                          </p>
                          <p className="mt-1 text-xs font-semibold">
                            Stock:{" "}
                            <span
                              className={
                                isLow ? "text-amber-700 dark:text-amber-300" : ""
                              }
                            >
                              {item.quantity_in_stock} pcs
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 rounded-2xl bg-muted/40 p-2.5 text-center text-xs">
                        <div>
                          <p className="text-muted-foreground">Cost</p>
                          <p className="font-semibold">
                            {formatINR(item.purchase_price)}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Sell</p>
                          <p className="font-semibold">
                            {formatINR(item.selling_price)}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Profit/pc</p>
                          <p className="font-bold text-[#7A1F48] dark:text-[#D4AF37]">
                            {formatINR(unit.profit)}
                          </p>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => openSaleFor(item)}
                          disabled={item.quantity_in_stock <= 0}
                          className="min-h-[44px] flex-1 rounded-full bg-[#7A1F48] text-xs font-semibold text-white"
                        >
                          Sell
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => openPurchaseFor(item)}
                          className="min-h-[44px] flex-1 rounded-full border-[#D4AF37] text-xs font-semibold"
                        >
                          Buy
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => openEditItem(item)}
                          aria-label={`Edit ${item.name}`}
                          className="min-h-[44px] min-w-[44px] rounded-full"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <Card className="hidden overflow-hidden rounded-[24px] lg:block">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b border-border bg-muted/40 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3">Item</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3 text-right">Cost</th>
                        <th className="px-4 py-3 text-right">Selling</th>
                        <th className="px-4 py-3 text-right">Profit / pc</th>
                        <th className="px-4 py-3 text-right">Stock</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredItems.map((item) => {
                        const isLow =
                          item.quantity_in_stock <= item.low_stock_level;
                        const unit = computeUnitProfit(
                          item.selling_price,
                          item.purchase_price
                        );
                        return (
                          <tr key={item.id} className="hover:bg-muted/30">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                {item.photo_url ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={item.photo_url}
                                    alt={item.name}
                                    className="h-10 w-10 rounded-xl border border-border object-cover"
                                  />
                                ) : (
                                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#7A1F48]/10 text-[#7A1F48]">
                                    <Gem className="h-5 w-5" />
                                  </div>
                                )}
                                <div>
                                  <p className="font-semibold">{item.name}</p>
                                  {item.item_code && (
                                    <p className="text-xs text-muted-foreground">
                                      {item.item_code}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              {categoryLabelMap.get(item.category) ??
                                item.category}
                            </td>
                            <td className="px-4 py-3 text-right">
                              {formatINR(item.purchase_price)}
                            </td>
                            <td className="px-4 py-3 text-right">
                              {formatINR(item.selling_price)}
                            </td>
                            <td className="px-4 py-3 text-right font-semibold text-[#7A1F48] dark:text-[#D4AF37]">
                              {formatINR(unit.profit)} ({unit.marginPercent}%)
                            </td>
                            <td className="px-4 py-3 text-right">
                              <span className="font-semibold">
                                {item.quantity_in_stock}
                              </span>
                              {isLow && (
                                <Badge className="ml-2 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
                                  Low
                                </Badge>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <Button
                                  type="button"
                                  size="sm"
                                  onClick={() => openSaleFor(item)}
                                  disabled={item.quantity_in_stock <= 0}
                                  className="h-9 rounded-full bg-[#7A1F48] px-3 text-xs text-white"
                                >
                                  Sell
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => openPurchaseFor(item)}
                                  className="h-9 rounded-full px-3 text-xs"
                                >
                                  Buy
                                </Button>
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => openEditItem(item)}
                                  aria-label={`Edit ${item.name}`}
                                  className="h-9 w-9 rounded-full"
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            </>
          )}
        </div>
      )}

      {/* TAB 2: SALES HISTORY */}
      {tab === "sales" && (
        <Card className="rounded-[24px]">
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <CardTitle className="font-serif text-lg">
              Sales in {data.month}
            </CardTitle>
            <div className="text-right text-xs">
              <p className="font-semibold">
                Sales: {formatINR(salesMonthTotal)}
              </p>
              <p className="font-bold text-[#7A1F48] dark:text-[#D4AF37]">
                Profit: {formatINR(salesMonthProfit)}
              </p>
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {data.sales.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No jewellery sales recorded for {data.month}.
              </p>
            ) : (
              data.sales.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{s.item_name}</span>
                      <Badge variant="secondary" className="rounded-full text-xs">
                        {s.channel}
                      </Badge>
                      <Badge
                        variant={
                          s.payment_status === "paid" ? "outline" : "destructive"
                        }
                        className="rounded-full text-xs capitalize"
                      >
                        {s.payment_status}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {formatDateDDMMYYYY(s.sale_date)} · Qty {s.quantity} ×{" "}
                      {formatINR(s.selling_price)}
                      {s.customer_name ? ` · ${s.customer_name}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">
                      {formatINR(s.selling_price * s.quantity)}
                    </p>
                    <p className="text-xs font-bold text-[#7A1F48] dark:text-[#D4AF37]">
                      Profit {formatINR(s.profit)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB 3: PURCHASE HISTORY */}
      {tab === "purchases" && (
        <Card className="rounded-[24px]">
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <CardTitle className="font-serif text-lg">
              Purchases in {data.month}
            </CardTitle>
            <p className="text-xs font-semibold">
              Total bought: {formatINR(purchasesMonthTotal)}
            </p>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {data.purchases.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No wholesale purchases recorded for {data.month}.
              </p>
            ) : (
              data.purchases.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-semibold">{p.item_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateDDMMYYYY(p.purchase_date)} · {p.supplier_name}{" "}
                      · Qty {p.quantity} × {formatINR(p.unit_cost)}
                    </p>
                  </div>
                  <p className="font-semibold">{formatINR(p.total_cost)}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* ADD / EDIT ITEM SHEET */}
      <Dialog open={itemDialogOpen} onOpenChange={setItemDialogOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:top-auto max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:rounded-t-[24px] sm:max-w-md sm:rounded-[24px]">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {editingItem ? "Edit Jewellery Item" : "Add Jewellery Item"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveItem} className="space-y-3.5 pt-1">
            {/* Photo */}
            <div className="flex items-center gap-3">
              {photoPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={photoPreview}
                  alt="Preview"
                  className="h-16 w-16 rounded-2xl border border-border object-cover"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-dashed border-[#D4AF37] bg-muted/30 text-[#7A1F48]">
                  <Camera className="h-6 w-6" />
                </div>
              )}
              <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-[#D4AF37] px-4 text-xs font-semibold text-[#8C6A08] dark:text-[#F4D984]">
                <Camera className="h-4 w-4" />
                {photoPreview ? "Change photo" : "Upload photo"}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="j-name">Item Name *</Label>
              <Input
                id="j-name"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                required
                placeholder="e.g. Kundan Choker Set"
                className="min-h-[44px] rounded-xl"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="j-cat">Category</Label>
                  <button
                    type="button"
                    onClick={() => setShowNewCat((v) => !v)}
                    className="text-xs font-semibold text-[#7A1F48] hover:underline dark:text-[#F4D984]"
                  >
                    + Add category
                  </button>
                </div>
                <select
                  id="j-cat"
                  value={itemCategory}
                  onChange={(e) => setItemCategory(e.target.value)}
                  className="flex min-h-[44px] w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  {data.categories.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="j-code">Item Code (optional)</Label>
                <Input
                  id="j-code"
                  value={itemCode}
                  onChange={(e) => setItemCode(e.target.value)}
                  placeholder="e.g. JWL-101"
                  className="min-h-[44px] rounded-xl"
                />
              </div>
            </div>

            {showNewCat && (
              <div className="flex gap-2">
                <Input
                  placeholder="New category name"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  className="min-h-[44px] rounded-full text-sm"
                />
                <Button
                  type="button"
                  onClick={handleAddCategory}
                  disabled={isPending}
                  className="min-h-[44px] rounded-full bg-[#7A1F48] px-4 text-xs text-white"
                >
                  Add
                </Button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="j-cost">Purchase Price (₹) *</Label>
                <Input
                  id="j-cost"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  value={purchasePrice}
                  onChange={(e) => setPurchasePrice(e.target.value)}
                  required
                  className="min-h-[44px] rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="j-sell">Selling Price (₹) *</Label>
                <Input
                  id="j-sell"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  value={sellingPrice}
                  onChange={(e) => setSellingPrice(e.target.value)}
                  required
                  className="min-h-[44px] rounded-xl"
                />
              </div>
            </div>

            {/* Live Profit per piece */}
            <div className="flex items-center gap-2 rounded-2xl border border-[#D4AF37]/50 bg-[#FFFDF9] px-3.5 py-2.5 text-xs font-semibold text-[#7A1F48] dark:bg-[#24111B] dark:text-[#F4D984]">
              <TrendingUp className="h-4 w-4 text-[#D4AF37]" />
              <span>
                Profit per piece: {formatINR(liveUnitProfit.profit)} (
                {liveUnitProfit.marginPercent}%)
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="j-qty">Opening Quantity</Label>
                <Input
                  id="j-qty"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={openingQty}
                  onChange={(e) => setOpeningQty(e.target.value)}
                  className="min-h-[44px] rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="j-low">Low-Stock Level</Label>
                <Input
                  id="j-low"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={lowStockLevel}
                  onChange={(e) => setLowStockLevel(e.target.value)}
                  className="min-h-[44px] rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="j-notes">Notes (optional)</Label>
              <Textarea
                id="j-notes"
                rows={2}
                value={itemNotes}
                onChange={(e) => setItemNotes(e.target.value)}
                className="rounded-xl"
              />
            </div>

            {itemError && (
              <p className="rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {itemError}
              </p>
            )}

            <Button
              type="submit"
              disabled={isPending}
              className="w-full min-h-[48px] rounded-full bg-[#7A1F48] text-white"
            >
              {isPending ? "Saving..." : "Save item"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* RECORD PURCHASE SHEET */}
      <Dialog open={purchaseOpen} onOpenChange={setPurchaseOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:top-auto max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:rounded-t-[24px] sm:max-w-md sm:rounded-[24px]">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              Record Wholesale Purchase
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSavePurchase} className="space-y-3.5 pt-1">
            <div className="space-y-1.5">
              <Label htmlFor="p-item">Jewellery Item *</Label>
              <select
                id="p-item"
                value={purItemId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setPurItemId(nextId);
                  const found = data.items.find((i) => i.id === nextId);
                  if (found) setPurUnitCost(String(found.purchase_price));
                }}
                className="flex min-h-[44px] w-full rounded-xl border border-input bg-card px-3 text-sm"
              >
                {data.items.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name} (Stock: {i.quantity_in_stock})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="p-sup">Wholesaler / Supplier *</Label>
                <Input
                  id="p-sup"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  required
                  placeholder="e.g. Johari Bazaar"
                  className="min-h-[44px] rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-date">Purchase Date *</Label>
                <Input
                  id="p-date"
                  type="date"
                  value={purDate}
                  onChange={(e) => setPurDate(e.target.value)}
                  required
                  className="min-h-[44px] rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="p-qty">Quantity *</Label>
                <Input
                  id="p-qty"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  value={purQty}
                  onChange={(e) => setPurQty(e.target.value)}
                  required
                  className="min-h-[44px] rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-cost">Unit Cost (₹) *</Label>
                <Input
                  id="p-cost"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  value={purUnitCost}
                  onChange={(e) => setPurUnitCost(e.target.value)}
                  required
                  className="min-h-[44px] rounded-xl"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={updateCostOnItem}
                onChange={(e) => setUpdateCostOnItem(e.target.checked)}
                className="h-4 w-4 accent-[#7A1F48]"
              />
              Update item&apos;s default purchase price to this cost
            </label>

            <div className="space-y-1.5">
              <Label htmlFor="p-note">Note (optional)</Label>
              <Input
                id="p-note"
                value={purNote}
                onChange={(e) => setPurNote(e.target.value)}
                className="min-h-[44px] rounded-xl"
              />
            </div>

            {purError && (
              <p className="rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {purError}
              </p>
            )}

            <Button
              type="submit"
              disabled={isPending}
              className="w-full min-h-[48px] rounded-full bg-[#7A1F48] text-white"
            >
              {isPending ? "Saving..." : "Save purchase"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* RECORD SALE SHEET */}
      <Dialog open={saleOpen} onOpenChange={setSaleOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:top-auto max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:rounded-t-[24px] sm:max-w-md sm:rounded-[24px]">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              Record Jewellery Sale
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveSale} className="space-y-3.5 pt-1">
            <div className="space-y-1.5">
              <Label htmlFor="s-item">Jewellery Item *</Label>
              <select
                id="s-item"
                value={saleItemId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSaleItemId(nextId);
                  const found = data.items.find((i) => i.id === nextId);
                  if (found) {
                    setSalePrice(String(found.selling_price));
                    setAmountReceived(String(found.selling_price));
                  }
                }}
                className="flex min-h-[44px] w-full rounded-xl border border-input bg-card px-3 text-sm"
              >
                {data.items.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name} (Stock: {i.quantity_in_stock})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="s-qty">Quantity *</Label>
                <Input
                  id="s-qty"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  value={saleQty}
                  onChange={(e) => setSaleQty(e.target.value)}
                  required
                  className="min-h-[44px] rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s-price">Selling Price / pc (₹) *</Label>
                <Input
                  id="s-price"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  value={salePrice}
                  onChange={(e) => setSalePrice(e.target.value)}
                  required
                  className="min-h-[44px] rounded-xl"
                />
              </div>
            </div>

            {/* Live profit preview */}
            {selectedSaleItem && (
              <div className="flex items-center justify-between rounded-2xl border border-[#D4AF37]/50 bg-[#FFFDF9] px-3.5 py-2.5 text-xs font-semibold dark:bg-[#24111B]">
                <span className="text-muted-foreground">
                  Cost {formatINR(selectedSaleItem.purchase_price)}/pc
                </span>
                <span
                  className={
                    liveSaleProfit >= 0
                      ? "text-[#7A1F48] dark:text-[#D4AF37]"
                      : "text-destructive"
                  }
                >
                  Live Profit: {formatINR(liveSaleProfit)}
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="s-channel">Channel</Label>
                <select
                  id="s-channel"
                  value={saleChannel}
                  onChange={(e) => setSaleChannel(e.target.value)}
                  className="flex min-h-[44px] w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  {JEWELLERY_CHANNELS.map((ch) => (
                    <option key={ch} value={ch}>
                      {ch}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s-date">Sale Date *</Label>
                <Input
                  id="s-date"
                  type="date"
                  value={saleDate}
                  onChange={(e) => setSaleDate(e.target.value)}
                  required
                  className="min-h-[44px] rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="s-cust">Customer (optional)</Label>
              <select
                id="s-cust"
                value={saleCustomerId}
                onChange={(e) => setSaleCustomerId(e.target.value)}
                className="flex min-h-[44px] w-full rounded-xl border border-input bg-card px-3 text-sm"
              >
                <option value="">Walk-in / Online buyer</option>
                {data.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Payment Mode</Label>
                <div className="flex gap-1.5">
                  {(["upi", "cash", "bank"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setSaleMode(m)}
                      className={`min-h-[40px] flex-1 rounded-full border text-xs font-semibold uppercase ${
                        saleMode === m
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
                <Label>Payment Status</Label>
                <div className="flex gap-1.5">
                  {(["paid", "pending"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setSaleStatus(st)}
                      className={`min-h-[40px] flex-1 rounded-full border text-xs font-semibold capitalize ${
                        saleStatus === st
                          ? "border-[#7A1F48] bg-[#7A1F48] text-white"
                          : "border-border bg-card"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {saleStatus === "pending" && (
              <div className="space-y-1.5">
                <Label htmlFor="s-recv">Amount Received Now (₹)</Label>
                <Input
                  id="s-recv"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  value={amountReceived}
                  onChange={(e) => setAmountReceived(e.target.value)}
                  className="min-h-[44px] rounded-xl"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="s-note">Note (optional)</Label>
              <Input
                id="s-note"
                value={saleNote}
                onChange={(e) => setSaleNote(e.target.value)}
                className="min-h-[44px] rounded-xl"
              />
            </div>

            {saleError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
              >
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{saleError}</span>
              </div>
            )}

            <Button
              type="submit"
              disabled={isPending}
              className="w-full min-h-[48px] rounded-full bg-[#7A1F48] text-white"
            >
              {isPending ? "Saving..." : "Save sale"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
