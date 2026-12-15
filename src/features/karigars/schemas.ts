import { z } from "zod";

export const karigarSchema = z.object({
  name: z.string().trim().min(1, "Karigar name is required").max(120),
  phone: z.string().trim().max(20).optional(),
  speciality: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(500).optional(),
  isActive: z.boolean().default(true),
});

export const karigarJobSchema = z.object({
  karigarId: z.string().uuid("Select a karigar"),
  workTypeId: z.string().uuid("Select a work type"),
  orderId: z.string().uuid().nullable().optional(),
  orderItemId: z.string().uuid().nullable().optional(),
  givenDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid given date"),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid due date")
    .nullable()
    .optional(),
  quantity: z.number().positive("Quantity must be greater than 0"),
  rate: z.number().min(0, "Rate cannot be negative"),
  amount: z.number().min(0, "Amount cannot be negative"),
  note: z.string().trim().max(300).optional(),
});

export const karigarPaymentSchema = z.object({
  jobId: z.string().uuid("Invalid job"),
  amount: z.number().positive("Payment amount must be greater than 0"),
  mode: z.enum(["cash", "upi", "bank"]),
  paidOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid payment date"),
  note: z.string().trim().max(300).optional(),
});

export type KarigarInput = z.infer<typeof karigarSchema>;
export type KarigarJobInput = z.infer<typeof karigarJobSchema>;
export type KarigarPaymentInput = z.infer<typeof karigarPaymentSchema>;
