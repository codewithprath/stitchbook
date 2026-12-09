import { normalizeIndianPhone } from "@/lib/format";

export const DEFAULT_READY_TEMPLATE = "Your order #{no} is ready for pickup";
export const DEFAULT_BALANCE_TEMPLATE =
  "Balance of ₹{amount} is pending for order #{no}";
export const DEFAULT_REMINDER_TEMPLATE = "Reminder: your delivery is on {date}";

export type TemplateVariables = {
  no?: number | string;
  amount?: number | string;
  date?: string;
  name?: string;
  boutique?: string;
};

export function renderWhatsAppTemplate(
  template: string,
  vars: TemplateVariables
): string {
  return template
    .replace(/\{no\}/g, String(vars.no ?? ""))
    .replace(/\{amount\}/g, String(vars.amount ?? ""))
    .replace(/\{date\}/g, String(vars.date ?? ""))
    .replace(/\{name\}/g, String(vars.name ?? ""))
    .replace(/\{boutique\}/g, String(vars.boutique ?? ""));
}

export function buildWhatsAppDeepLink(
  phone: string | null | undefined,
  message: string
): string {
  const digits = phone ? normalizeIndianPhone(phone) : "";
  const waNumber = digits.length === 10 ? `91${digits}` : "";
  const encoded = encodeURIComponent(message);
  return waNumber
    ? `https://wa.me/${waNumber}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

