import { z } from "zod";

export const festivalDateSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  name: z.string().trim().min(1, "Festival name is required").max(80),
});

export const boutiqueSettingsSchema = z.object({
  boutiqueName: z
    .string()
    .trim()
    .min(1, "Boutique name is required")
    .max(120),
  upiId: z
    .string()
    .trim()
    .max(100)
    .refine(
      (val) => !val || /^[\w.\-]+@[\w.\-]+$/.test(val),
      "Enter a valid UPI ID (e.g. name@upi)"
    )
    .optional(),
  phone: z.string().trim().max(20).optional(),
  address: z.string().trim().max(500).optional(),
  receiptFooter: z.string().trim().max(500).optional(),
  startingOrderNo: z.number().int().min(1, "Must be at least 1").max(9999999),
  maxOrdersPerDay: z.number().int().min(1, "Must be at least 1").max(200),
  festivalDates: z.array(festivalDateSchema),
  msgReadyTemplate: z.string().trim().min(1, "Ready template is required").max(500),
  msgBalanceTemplate: z.string().trim().min(1, "Balance template is required").max(500),
  msgReminderTemplate: z.string().trim().min(1, "Reminder template is required").max(500),
});

export type BoutiqueSettingsInput = z.infer<typeof boutiqueSettingsSchema>;
