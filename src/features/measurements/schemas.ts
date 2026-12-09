import { z } from "zod";

export const measurementUnitSchema = z.enum(["in", "cm"]);

export const measurementSetInputSchema = z.object({
  customerId: z.string().uuid("Invalid customer"),
  garmentType: z.string().trim().min(1, "Select a garment type"),
  unit: measurementUnitSchema,
  measuredOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date"),
  notes: z.string().trim().max(1000).optional(),
  values: z
    .array(
      z.object({
        fieldKey: z.string().trim().min(1),
        values: z
          .array(z.number().positive("Measurements must be greater than 0"))
          .max(10, "Maximum 10 values per field"),
      })
    )
    .min(1, "Enter at least one measurement"),
});

export const garmentNameSchema = z
  .string()
  .trim()
  .min(2, "Garment name must be 2 to 30 characters")
  .max(30, "Garment name must be 2 to 30 characters");

export const createGarmentTypeSchema = z.object({
  label: garmentNameSchema,
  templateMode: z.enum(["blank", "copy", "common"]),
  copyFromKey: z.string().trim().optional(),
});

export const createCustomFieldSchema = z.object({
  garmentType: z.string().trim().min(1),
  label: z
    .string()
    .trim()
    .min(1, "Field name is required")
    .max(50, "Field name is too long"),
  hint: z.string().trim().max(80, "Hint is too long").optional(),
});

export const renameFieldSchema = z.object({
  id: z.string().uuid(),
  label: z
    .string()
    .trim()
    .min(1, "Field name is required")
    .max(50, "Field name is too long"),
});

export type MeasurementSetInput = z.infer<typeof measurementSetInputSchema>;
export type CreateGarmentTypeInput = z.infer<typeof createGarmentTypeSchema>;
