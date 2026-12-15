function toPaise(rupees: number): number {
  return Math.round((Number(rupees) || 0) * 100);
}

function fromPaise(paise: number): number {
  return Math.round(paise) / 100;
}

export function computeKarigarAmount(quantity: number, rate: number): number {
  return fromPaise(Math.round((Number(quantity) || 0) * toPaise(rate)));
}

/**
 * Shared balance payable calculator: amount - paid_amount.
 * Uses integer paise internally to avoid floating-point errors.
 */
export function computeKarigarBalance(
  amount: number | string,
  paidAmount: number | string
): number {
  return fromPaise(Math.max(0, toPaise(Number(amount)) - toPaise(Number(paidAmount))));
}

export function buildKarigarWhatsAppMessage(
  orderNo: number | null,
  dueDateLabel: string
): string {
  if (orderNo) {
    return `Please return order #${orderNo} work by ${dueDateLabel}`;
  }
  return `Please return the given work by ${dueDateLabel}`;
}
