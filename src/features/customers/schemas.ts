import { z } from "zod";
import { normalizeIndianPhone } from "@/lib/format";

export const customerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Customer name is required")
    .max(120, "Name is too long"),
  phone: z
    .string()
    .trim()
    .transform(normalizeIndianPhone)
    .refine(
      (val) => /^[6-9]\d{9}$/.test(val),
      "Enter a valid 10-digit Indian mobile number"
    ),
  address: z.string().trim().max(500, "Address is too long").optional(),
  notes: z.string().trim().max(1000, "Notes are too long").optional(),
});

export type CustomerFormValues = z.input<typeof customerSchema>;
export type CustomerValidatedValues = z.output<typeof customerSchema>;

