export const JEWELLERY_CHANNELS = [
  "Online",
  "Shop",
  "Instagram",
  "WhatsApp",
  "Other",
] as const;

export type JewelleryChannel = (typeof JEWELLERY_CHANNELS)[number];

export function toPaise(rupees: number): number {
  return Math.round((Number(rupees) || 0) * 100);
}

export function fromPaise(paise: number): number {
  return Math.round(paise) / 100;
}

/**
 * Shared profit calculator: (selling_price - cost_price) * quantity.
 * Uses integer paise internally to avoid floating-point drift.
 */
export function computeJewelleryProfit(
  sellingPrice: number,
  costPrice: number,
  quantity: number
): number {
  const unitProfitPaise = toPaise(sellingPrice) - toPaise(costPrice);
  return fromPaise(unitProfitPaise * Math.round(quantity));
}

export function computeUnitProfit(
  sellingPrice: number,
  costPrice: number
): { profit: number; marginPercent: number } {
  const sellPaise = toPaise(sellingPrice);
  const costPaise = toPaise(costPrice);
  const profitPaise = sellPaise - costPaise;
  const marginPercent =
    costPaise > 0 ? Math.round((profitPaise / costPaise) * 1000) / 10 : 0;
  return {
    profit: fromPaise(profitPaise),
    marginPercent,
  };
}
