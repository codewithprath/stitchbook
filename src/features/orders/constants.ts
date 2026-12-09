import type { OrderStatus } from "@/features/customers/types";

export const ORDER_STATUS_PIPELINE: Array<{
  value: OrderStatus;
  label: string;
  dotClass: string;
  badgeClass: string;
}> = [
  {
    value: "received",
    label: "Received",
    dotClass: "bg-[#64748B]",
    badgeClass:
      "bg-[#64748B]/12 text-[#475569] border-[#64748B]/25 dark:text-[#CBD5E1]",
  },
  {
    value: "cutting",
    label: "Cutting",
    dotClass: "bg-[#F59E0B]",
    badgeClass:
      "bg-[#F59E0B]/15 text-[#B45309] border-[#F59E0B]/30 dark:text-[#FCD34D]",
  },
  {
    value: "stitching",
    label: "Stitching",
    dotClass: "bg-[#8B5CF6]",
    badgeClass:
      "bg-[#8B5CF6]/15 text-[#6D28D9] border-[#8B5CF6]/30 dark:text-[#C4B5FD]",
  },
  {
    value: "ready",
    label: "Ready",
    dotClass: "bg-[#22C55E]",
    badgeClass:
      "bg-[#22C55E]/15 text-[#15803D] border-[#22C55E]/30 dark:text-[#86EFAC]",
  },
  {
    value: "delivered",
    label: "Delivered",
    dotClass: "bg-[#4B5563]",
    badgeClass:
      "bg-[#4B5563]/15 text-[#374151] border-[#4B5563]/25 dark:text-[#D1D5DB]",
  },
];

export function getStatusMeta(status: OrderStatus) {
  return (
    ORDER_STATUS_PIPELINE.find((s) => s.value === status) ??
    ORDER_STATUS_PIPELINE[0]
  );
}

export function getNextStatus(status: OrderStatus): OrderStatus | null {
  const idx = ORDER_STATUS_PIPELINE.findIndex((s) => s.value === status);
  if (idx === -1 || idx >= ORDER_STATUS_PIPELINE.length - 1) return null;
  return ORDER_STATUS_PIPELINE[idx + 1].value;
}
