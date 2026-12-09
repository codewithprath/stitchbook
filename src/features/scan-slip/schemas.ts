import { z } from "zod";
import { normalizeIndianPhone } from "@/lib/format";

const confidenceSchema = z.enum(["high", "medium", "low"]).catch("low");

export const extractedSlipSchema = z.object({
  readable: z.boolean().default(true),
  unreadableReason: z.string().nullable().optional(),
  customerName: z.object({
    value: z.string().nullable().catch(null),
    confidence: confidenceSchema,
  }),
  phone: z.object({
    value: z.string().nullable().catch(null),
    confidence: confidenceSchema,
  }),
  orderNumber: z.object({
    value: z.string().nullable().catch(null),
    confidence: confidenceSchema,
  }),
  orderDate: z.object({
    value: z.string().nullable().catch(null),
    confidence: confidenceSchema,
  }),
  deliveryDate: z.object({
    value: z.string().nullable().catch(null),
    confidence: confidenceSchema,
  }),
  paidDate: z.object({
    value: z.string().nullable().catch(null),
    confidence: confidenceSchema,
  }),
  garmentType: z.object({
    value: z.string().trim().min(1).catch("blouse"),
    confidence: confidenceSchema,
  }),
  measurements: z
    .array(
      z.object({
        fieldKey: z.string().trim().min(1).catch("other"),
        label: z.string().trim().min(1).catch("Measurement"),
        values: z.array(z.coerce.number().positive()).catch([]),
        confidence: confidenceSchema,
      })
    )
    .default([]),
  items: z
    .array(
      z.object({
        garmentType: z.string().trim().min(1).catch("blouse"),
        description: z
          .string()
          .nullish()
          .transform((v) => v ?? ""),
        designNote: z
          .string()
          .nullish()
          .transform((v) => v ?? ""),
        price: z.coerce.number().min(0).catch(0),
        confidence: confidenceSchema,
      })
    )
    .default([]),
  total: z.object({
    value: z.coerce.number().nullable().catch(null),
    confidence: confidenceSchema,
  }),
  advance: z.object({
    value: z.coerce.number().nullable().catch(null),
    confidence: confidenceSchema,
  }),
  paymentMode: z.object({
    value: z.enum(["cash", "upi", "bank"]).nullable().catch(null),
    confidence: confidenceSchema,
  }),
  notes: z.object({
    value: z.string().nullable().catch(null),
    confidence: confidenceSchema,
  }),
});

export const saveScannedSlipSchema = z.object({
  customerName: z.string().trim().min(1, "Customer name is required").max(120),
  phone: z
    .string()
    .trim()
    .transform(normalizeIndianPhone)
    .refine(
      (v) => v === "" || /^[6-9]\d{9}$/.test(v),
      "Phone must be empty or a valid 10-digit Indian mobile number"
    ),
  oldOrderNumber: z.string().trim().max(40).optional(),
  orderDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid order date"),
  deliveryDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid delivery date")
    .nullable()
    .optional(),
  paidDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid paid date")
    .nullable()
    .optional(),
  garmentType: z.string().trim().min(1, "Select a garment type"),
  unit: z.enum(["in", "cm"]),
  measurements: z.array(
    z.object({
      fieldKey: z.string().trim().min(1),
      values: z.array(z.number().positive()),
    })
  ),
  items: z
    .array(
      z.object({
        garmentType: z.string().trim().min(1),
        description: z.string().trim().max(200).optional(),
        designNote: z.string().trim().max(1000).optional(),
        price: z.number().min(0),
      })
    )
    .min(1, "Add at least one garment item"),
  advance: z.number().min(0),
  paymentMode: z.enum(["cash", "upi", "bank"]),
  notes: z.string().trim().max(1000).optional(),
  slipPhotoUrl: z.string().url("Slip photo URL is missing"),
  slipStoragePath: z.string().min(1),
});

export type SaveScannedSlipInput = z.input<typeof saveScannedSlipSchema>;

