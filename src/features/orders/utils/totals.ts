function toPaise(rupees: number): number {
  return Math.round((Number(rupees) || 0) * 100);
}

function fromPaise(paise: number): number {
  return Math.round(paise) / 100;
}

export function computeExtraLineTotal(
  quantity: number,
  unitPrice: number
): number {
  return fromPaise(Math.round((Number(quantity) || 0) * toPaise(unitPrice)));
}

export type OrderTotalsResult = {
  itemsTotal: number;
  extrasTotal: number;
  subtotal: number;
  discount: number;
  total: number;
  paid: number;
  balance: number;
};

/**
 * Shared order total calculator used across order detail, receipt,
 * dashboard, customers, reports, and Excel export.
 * Order total = garments total + extras total - discount.
 * Uses integer paise internally to avoid floating-point errors.
 */
export function computeOrderTotals({
  items,
  extras = [],
  discount = 0,
  payments = [],
}: {
  items: Array<{ price: number | string }>;
  extras?: Array<{ quantity: number | string; unit_price: number | string }>;
  discount?: number | string;
  payments?: Array<{ amount: number | string }>;
}): OrderTotalsResult {
  const itemsPaise = items.reduce((sum, i) => sum + toPaise(Number(i.price)), 0);
  const extrasPaise = extras.reduce(
    (sum, e) =>
      sum + Math.round(Number(e.quantity || 0) * toPaise(Number(e.unit_price))),
    0
  );
  const subtotalPaise = itemsPaise + extrasPaise;
  const discountPaise = Math.max(0, toPaise(Number(discount)));
  const totalPaise = Math.max(0, subtotalPaise - discountPaise);
  const paidPaise = payments.reduce(
    (sum, p) => sum + toPaise(Number(p.amount)),
    0
  );
  const balancePaise = Math.max(0, totalPaise - paidPaise);

  return {
    itemsTotal: fromPaise(itemsPaise),
    extrasTotal: fromPaise(extrasPaise),
    subtotal: fromPaise(subtotalPaise),
    discount: fromPaise(discountPaise),
    total: fromPaise(totalPaise),
    paid: fromPaise(paidPaise),
    balance: fromPaise(balancePaise),
  };
}
