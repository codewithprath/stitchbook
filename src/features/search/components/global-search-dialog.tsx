"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ClipboardList, Search, User } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  globalSearch,
  type GlobalSearchResult,
} from "@/features/search/actions";

type GlobalSearchDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function GlobalSearchDialog({
  open,
  onOpenChange,
}: GlobalSearchDialogProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GlobalSearchResult>({
    customers: [],
    orders: [],
  });
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      return;
    }

    const timer = window.setTimeout(() => {
      startTransition(async () => {
        const res = await globalSearch(trimmed);
        setResults(res);
      });
    }, 180);

    return () => window.clearTimeout(timer);
  }, [query, open]);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setQuery("");
      setResults({ customers: [], orders: [] });
    }
    onOpenChange(nextOpen);
  }

  function navigateTo(href: string) {
    handleOpenChange(false);
    router.push(href);
  }

  const trimmed = query.trim();
  const hasResults =
    results.customers.length > 0 || results.orders.length > 0;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg p-0 gap-0 overflow-hidden">
        <DialogHeader className="sr-only">
          <DialogTitle>Search customers and orders</DialogTitle>
          <DialogDescription>
            Find customers by name or phone, or orders by order number.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center border-b border-border px-3">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <Input
            autoFocus
            type="search"
            value={query}
            onChange={(e) => {
              const next = e.target.value;
              setQuery(next);
              if (!next.trim()) {
                setResults({ customers: [], orders: [] });
              }
            }}
            placeholder="Search customer name, phone, or order #..."
            className="min-h-[52px] border-0 shadow-none focus-visible:ring-0 text-base"
          />
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {!trimmed ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              Type a customer name, 10-digit phone, or order number (e.g. 101).
            </p>
          ) : isPending && !hasResults ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              Searching...
            </p>
          ) : !hasResults ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              No matching customers or orders found.
            </p>
          ) : (
            <div className="space-y-3">
              {results.customers.length > 0 && (
                <div>
                  <p className="px-2 pb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Customers
                  </p>
                  <div className="space-y-1">
                    {results.customers.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => navigateTo(`/customers/${c.id}`)}
                        className="flex min-h-[48px] w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-stone-100 active:bg-stone-200"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <User className="h-4 w-4 shrink-0 text-rose-900 dark:text-rose-300" />
                          <span className="truncate font-medium">{c.name}</span>
                        </div>
                        <span className="ml-2 shrink-0 text-sm text-muted-foreground">
                          {c.phone ?? "—"}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.orders.length > 0 && (
                <div>
                  <p className="px-2 pb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Orders
                  </p>
                  <div className="space-y-1">
                    {results.orders.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => navigateTo(`/orders/${o.id}`)}
                        className="flex min-h-[48px] w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-stone-100 active:bg-stone-200"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ClipboardList className="h-4 w-4 shrink-0 text-rose-900 dark:text-rose-300" />
                          <span className="font-medium">#{o.order_no}</span>
                          <span className="truncate text-sm text-muted-foreground">
                            {o.customer_name}
                          </span>
                        </div>
                        <Badge variant="secondary" className="capitalize">
                          {o.status}
                        </Badge>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

