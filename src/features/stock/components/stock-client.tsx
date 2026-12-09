"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Package,
  Plus,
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
import {
  createProduct,
  recordStockTransaction,
} from "@/features/stock/actions";
import {
  PRODUCT_CATEGORIES,
  type ProductCategory,
  type ProductRow,
  type StockTransactionRow,
} from "@/features/stock/types";

function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function StockClient({
  products,
  transactions,
  customers,
}: {
  products: ProductRow[];
  transactions: StockTransactionRow[];
  customers: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  const [catFilter, setCatFilter] = useState<string>("all");
  const [addOpen, setAddOpen] = useState(false);

  const [pName, setPName] = useState("");
  const [pCat, setPCat] = useState<ProductCategory>("fabric");
  const [pUnit, setPUnit] = useState("m");
  const [pCost, setPCost] = useState("");
  const [pSell, setPSell] = useState("");
  const [pQty, setPQty] = useState("");
  const [pLow, setPLow] = useState("5");
  const [pErr, setPErr] = useState<string | null>(null);

  const [txTarget, setTxTarget] = useState<{
    product: ProductRow;
    type: "sale" | "restock";
  } | null>(null);
  const [txQty, setTxQty] = useState("1");
  const [txPrice, setTxPrice] = useState("");
  const [txMode, setTxMode] = useState<"cash" | "upi" | "bank">("cash");
  const [txCustomerId, setTxCustomerId] = useState("");
  const [txDate, setTxDate] = useState(todayISO());
  const [txNote, setTxNote] = useState("");
  const [txErr, setTxErr] = useState<string | null>(null);

  const [isPending, startTransition] = useTransition();

  const lowStockItems = useMemo(
    () => products.filter((p) => p.quantity_in_stock <= p.low_stock_level),
    [products]
  );

  const filteredProducts = useMemo(() => {
    if (catFilter === "all") return products;
    return products.filter((p) => p.category === catFilter);
  }, [products, catFilter]);

  function openTransaction(product: ProductRow, type: "sale" | "restock") {
    setTxTarget({ product, type });
    setTxQty("1");
    setTxPrice(
      String(type === "sale" ? product.selling_price : product.cost_price)
    );
    setTxMode("cash");
    setTxCustomerId("");
    setTxDate(todayISO());
    setTxNote("");
    setTxErr(null);
  }

  function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    setPErr(null);

    startTransition(async () => {
      const res = await createProduct({
        name: pName,
        category: pCat,
        unit: pUnit,
        costPrice: Number(pCost || 0),
        sellingPrice: Number(pSell || 0),
        quantityInStock: Number(pQty || 0),
        lowStockLevel: Number(pLow || 0),
      });

      if (!res.ok) {
        setPErr(res.error ?? "Could not add product.");
        return;
      }

      setAddOpen(false);
      setPName("");
      setPCost("");
      setPSell("");
      setPQty("");
      router.refresh();
    });
  }

  function handleSaveTransaction(e: React.FormEvent) {
    e.preventDefault();
    if (!txTarget) return;
    setTxErr(null);

    const qty = Number(txQty);
    const price = Number(txPrice || 0);
    if (!Number.isFinite(qty) || qty <= 0) {
      setTxErr("Enter a valid quantity.");
      return;
    }

    startTransition(async () => {
      const res = await recordStockTransaction({
        productId: txTarget.product.id,
        type: txTarget.type,
        quantity: qty,
        unitPrice: price,
        mode: txMode,
        customerId:
          txTarget.type === "sale" && txCustomerId ? txCustomerId : null,
        txDate,
        note: txNote || undefined,
      });

      if (!res.ok) {
        setTxErr(res.error ?? "Could not save transaction.");
        return;
      }

      setTxTarget(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
            Fabric &amp; Stock
          </h1>
          <p className="text-sm text-muted-foreground">
            Track fabrics, tops, kurtis, accessories, sales, and restocks
          </p>
        </div>

        <Button
          type="button"
          onClick={() => {
            setPErr(null);
            setAddOpen(true);
          }}
          className="gap-2"
        >
          <Plus className="h-4 w-4 text-[#D4AF37]" />
          Add product
        </Button>
      </div>

      {/* Low-Stock Summary Card */}
      <Card
        className={
          lowStockItems.length > 0
            ? "border-[#F59E0B]/50 bg-[#F59E0B]/10"
            : undefined
        }
      >
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <AlertTriangle
              className={`h-5 w-5 ${
                lowStockItems.length > 0
                  ? "text-[#F59E0B]"
                  : "text-muted-foreground"
              }`}
            />
            Low-Stock Summary ({lowStockItems.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {lowStockItems.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              All {products.length} products are well stocked.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {lowStockItems.map((item) => (
                <Badge
                  key={item.id}
                  variant="outline"
                  className="rounded-full border-[#F59E0B]/40 bg-card px-3 py-1 text-xs font-semibold text-[#B45309] dark:text-[#FCD34D]"
                >
                  {item.name}: {item.quantity_in_stock} {item.unit}
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setCatFilter("all")}
          className={`min-h-[40px] shrink-0 rounded-full border px-4 text-xs font-semibold transition-colors ${
            catFilter === "all"
              ? "border-[#7A1F48] bg-[#7A1F48] text-white"
              : "border-border bg-card text-foreground"
          }`}
        >
          All
        </button>
        {PRODUCT_CATEGORIES.map((c) => (
          <button
            key={c.value}
            type="button"
            onClick={() => setCatFilter(c.value)}
            className={`min-h-[40px] shrink-0 rounded-full border px-4 text-xs font-semibold transition-colors ${
              catFilter === c.value
                ? "border-[#7A1F48] bg-[#7A1F48] text-white"
                : "border-border bg-card text-foreground"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Product Cards */}
      {filteredProducts.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-2 p-10 text-center">
          <Package className="h-10 w-10 text-[#B84C74]" />
          <p className="font-heading text-lg font-semibold">
            No products in stock
          </p>
          <p className="text-sm text-muted-foreground">
            Tap Add product to add fabrics, tops, kurtis, or accessories.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredProducts.map((p) => {
            const isLow = p.quantity_in_stock <= p.low_stock_level;
            return (
              <Card
                key={p.id}
                className={`p-4 space-y-3 ${
                  isLow ? "border-[#F59E0B]/50 bg-[#F59E0B]/5" : "bg-card"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h2 className="font-semibold text-foreground">{p.name}</h2>
                      <Badge
                        variant="secondary"
                        className="rounded-full capitalize text-xs"
                      >
                        {p.category}
                      </Badge>
                      {isLow && (
                        <Badge
                          variant="outline"
                          className="gap-1 rounded-full border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#B45309] dark:text-[#FCD34D] text-xs"
                        >
                          <AlertTriangle className="h-3 w-3" />
                          Low Stock
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Cost {formatINR(p.cost_price)} · Sell{" "}
                      {formatINR(p.selling_price)} / {p.unit}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-lg font-bold text-foreground">
                      {p.quantity_in_stock}{" "}
                      <span className="text-xs font-normal text-muted-foreground">
                        {p.unit}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={p.quantity_in_stock <= 0}
                    onClick={() => openTransaction(p, "sale")}
                    className="min-h-[44px] flex-1 gap-1.5 font-semibold"
                  >
                    <ArrowUpRight className="h-4 w-4" />
                    Record sale
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => openTransaction(p, "restock")}
                    className="min-h-[44px] flex-1 gap-1.5"
                  >
                    <ArrowDownLeft className="h-4 w-4 text-[#7A1F48] dark:text-[#F3B7CE]" />
                    Restock
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Recent Stock Transactions */}
      {transactions.length > 0 && (
        <div className="space-y-2.5">
          <h2 className="text-lg font-semibold">Recent Sales &amp; Restocks</h2>
          <div className="space-y-2">
            {transactions.map((tx) => (
              <Card key={tx.id} className="p-3.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant="secondary"
                        className={`rounded-full ${
                          tx.type === "sale"
                            ? "bg-[#22C55E]/15 text-[#15803D] dark:text-[#86EFAC]"
                            : "bg-muted text-foreground"
                        }`}
                      >
                        {tx.type === "sale" ? "Sale" : "Restock"}
                      </Badge>
                      <span className="font-semibold truncate">
                        {tx.product_name}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatDateDDMMYYYY(tx.tx_date)} · {tx.quantity}{" "}
                      {tx.product_unit} · {tx.mode.toUpperCase()}
                      {tx.customer_name ? ` · ${tx.customer_name}` : ""}
                    </p>
                  </div>
                  <span className="font-bold shrink-0">
                    {formatINR(tx.total_amount)}
                  </span>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Add Product Bottom Sheet */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="fixed bottom-0 left-0 right-0 top-auto max-h-[90dvh] overflow-y-auto translate-x-0 translate-y-0 rounded-t-[24px] rounded-b-none sm:bottom-auto sm:left-1/2 sm:right-auto sm:top-1/2 sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[24px]">
          <DialogHeader>
            <DialogTitle className="text-xl">Add Product</DialogTitle>
            <DialogDescription>
              Add a fabric roll, readymade top/kurti, or accessory.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateProduct} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="prod-name">Product Name *</Label>
              <Input
                id="prod-name"
                placeholder="e.g. Banarasi Brocade Silk"
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prod-cat">Category</Label>
                <select
                  id="prod-cat"
                  value={pCat}
                  onChange={(e) => setPCat(e.target.value as ProductCategory)}
                  className="flex min-h-[46px] w-full rounded-2xl border border-input bg-[#FFF9F4] dark:bg-[#2E1522] px-3.5 text-base"
                >
                  {PRODUCT_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prod-unit">Unit *</Label>
                <Input
                  id="prod-unit"
                  placeholder="m, piece, pack"
                  value={pUnit}
                  onChange={(e) => setPUnit(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prod-cost">Cost Price (₹)</Label>
                <Input
                  id="prod-cost"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  value={pCost}
                  onChange={(e) => setPCost(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prod-sell">Selling Price (₹)</Label>
                <Input
                  id="prod-sell"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  value={pSell}
                  onChange={(e) => setPSell(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prod-qty">Opening Stock</Label>
                <Input
                  id="prod-qty"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  value={pQty}
                  onChange={(e) => setPQty(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prod-low">Low-stock alert at</Label>
                <Input
                  id="prod-low"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  value={pLow}
                  onChange={(e) => setPLow(e.target.value)}
                />
              </div>
            </div>

            {pErr && (
              <p role="alert" className="text-sm text-[#EF4444]">
                {pErr}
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
                {isPending ? "Saving..." : "Save product"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Record Sale / Restock Bottom Sheet */}
      <Dialog
        open={Boolean(txTarget)}
        onOpenChange={(open) => {
          if (!open) setTxTarget(null);
        }}
      >
        <DialogContent className="fixed bottom-0 left-0 right-0 top-auto max-h-[90dvh] overflow-y-auto translate-x-0 translate-y-0 rounded-t-[24px] rounded-b-none sm:bottom-auto sm:left-1/2 sm:right-auto sm:top-1/2 sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[24px]">
          <DialogHeader>
            <DialogTitle className="text-xl">
              {txTarget?.type === "sale" ? "Record Sale" : "Restock"} —{" "}
              {txTarget?.product.name}
            </DialogTitle>
            <DialogDescription>
              In stock: {txTarget?.product.quantity_in_stock}{" "}
              {txTarget?.product.unit}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveTransaction} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="tx-qty">
                  Quantity ({txTarget?.product.unit}) *
                </Label>
                <Input
                  id="tx-qty"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0.01"
                  value={txQty}
                  onChange={(e) => setTxQty(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tx-price">Unit Price (₹)</Label>
                <Input
                  id="tx-price"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  value={txPrice}
                  onChange={(e) => setTxPrice(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="tx-date">Date *</Label>
                <Input
                  id="tx-date"
                  type="date"
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label>Mode</Label>
                <select
                  value={txMode}
                  onChange={(e) =>
                    setTxMode(e.target.value as "cash" | "upi" | "bank")
                  }
                  className="flex min-h-[46px] w-full rounded-2xl border border-input bg-[#FFF9F4] dark:bg-[#2E1522] px-3.5 text-base"
                >
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="bank">Bank</option>
                </select>
              </div>
            </div>

            {txTarget?.type === "sale" && (
              <div className="space-y-1.5">
                <Label htmlFor="tx-cust">Customer (optional)</Label>
                <select
                  id="tx-cust"
                  value={txCustomerId}
                  onChange={(e) => setTxCustomerId(e.target.value)}
                  className="flex min-h-[46px] w-full rounded-2xl border border-input bg-[#FFF9F4] dark:bg-[#2E1522] px-3.5 text-base"
                >
                  <option value="">Walk-in / No customer</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="tx-note">Note (optional)</Label>
              <Input
                id="tx-note"
                value={txNote}
                onChange={(e) => setTxNote(e.target.value)}
              />
            </div>

            {txErr && (
              <p role="alert" className="text-sm text-[#EF4444]">
                {txErr}
              </p>
            )}

            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => setTxTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Saving..." : "Save"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
