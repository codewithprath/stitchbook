import { z } from "zod";

export const orderStatusSchema = z.enum([
  "received",
  "cutting",
  "stitching",
  "ready",
  "delivered",
]);

export const paymentModeSchema = z.enum(["cash", "upi", "bank"]);

export const paymentInputSchema = z.object({
  orderId: z.string().uuid("Invalid order"),
  amount: z.number().positive("Payment amount must be greater than 0"),
  mode: paymentModeSchema,
  paidOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid payment date"),
  note: z.string().trim().max(300).optional(),
});

export const orderItemInputSchema = z.object({
  garmentType: z.string().trim().min(1, "Select a garment type"),
  description: z.string().trim().max(200).optional(),
  designNote: z.string().trim().max(1000).optional(),
  price: z.number().min(0, "Price cannot be negative"),
  measurementSetId: z.string().uuid().nullable().optional(),
});

export const orderExtraInputSchema = z.object({
  name: z.string().trim().min(1, "Extra item name is required").max(120),
  quantity: z.number().positive("Quantity must be greater than 0"),
  unitPrice: z.number().min(0, "Price cannot be negative"),
  orderItemId: z.string().uuid().nullable().optional(),
});

export const orderInputSchema = z.object({
  orderNo: z
    .number()
    .int("Order number must be a whole number")
    .min(1, "Order number must be a positive whole number")
    .max(99999999)
    .optional(),
  customerId: z.string().uuid("Select a customer"),
  orderDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid order date"),
  deliveryDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid delivery date")
    .nullable()
    .optional(),
  isUrgent: z.boolean(),
  discount: z.number().min(0, "Discount cannot be negative"),
  items: z
    .array(orderItemInputSchema)
    .min(1, "Add at least one garment to the order"),
  extras: z.array(orderExtraInputSchema).optional(),
  advancePayment: z
    .object({
      amount: z.number().positive(),
      mode: paymentModeSchema,
      paidOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      note: z.string().trim().max(300).optional(),
    })
    .optional(),
});

export type OrderInput = z.infer<typeof orderInputSchema>;
export type OrderItemInput = z.infer<typeof orderItemInputSchema>;
export type OrderExtraInput = z.infer<typeof orderExtraInputSchema>;
export type PaymentInput = z.infer<typeof paymentInputSchema>;
