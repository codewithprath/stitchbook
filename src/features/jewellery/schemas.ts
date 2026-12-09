import { z } from "zod";

export const jewelleryItemSchema = z.object({
  name: z.string().trim().min(1, "Item name is required").max(120),
  category: z.string().trim().min(1, "Category is required").max(50),
  itemCode: z.string().trim().max(50).optional(),
  photoPath: z.string().trim().max(500).nullable().optional(),
  purchasePrice: z.number().min(0, "Purchase price cannot be negative"),
  sellingPrice: z.number().min(0, "Selling price cannot be negative"),
  quantityInStock: z.number().int().min(0, "Quantity cannot be negative"),
  lowStockLevel: z.number().int().min(0, "Low stock level cannot be negative"),
  notes: z.string().trim().max(500).optional(),
  isActive: z.boolean().default(true),
});

export const jewelleryPurchaseSchema = z.object({
  itemId: z.string().uuid("Select a jewellery item"),
  supplierName: z.string().trim().min(1, "Supplier name is required").max(120),
  purchaseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  quantity: z.number().int().min(1, "Quantity must be at least 1"),
  unitCost: z.number().min(0, "Unit cost cannot be negative"),
  updatePurchasePrice: z.boolean().default(true),
  note: z.string().trim().max(300).optional(),
});

export const jewellerySaleSchema = z.object({
  itemId: z.string().uuid("Select a jewellery item"),
  saleDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  quantity: z.number().int().min(1, "Quantity must be at least 1"),
  sellingPrice: z.number().min(0, "Selling price cannot be negative"),
  channel: z.string().trim().min(1, "Select a channel"),
  customerId: z.string().uuid().nullable().optional(),
  mode: z.enum(["cash", "upi", "bank"]),
  paymentStatus: z.enum(["paid", "pending"]),
  amountReceived: z.number().min(0, "Amount received cannot be negative"),
  note: z.string().trim().max(300).optional(),
});

export type JewelleryItemInput = z.infer<typeof jewelleryItemSchema>;
export type JewelleryPurchaseInput = z.infer<typeof jewelleryPurchaseSchema>;
export type JewellerySaleInput = z.infer<typeof jewellerySaleSchema>;
