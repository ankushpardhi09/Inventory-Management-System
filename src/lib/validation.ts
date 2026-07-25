import { z } from "zod";

export const authSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  password: z.string().min(8).max(100),
});

export const loginSchema = authSchema.pick({ email: true, password: true });

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(80),
});

export const productSchema = z.object({
  name: z.string().trim().min(2).max(120),
  sku: z.string().trim().min(2).max(64),
  categoryId: z.coerce.number().int().positive(),
  price: z.coerce.number().positive(),
  quantity: z.coerce.number().int().min(0),
  lowStockThreshold: z.coerce.number().int().min(0),
});

export const stockSchema = z.object({
  type: z.enum(["in", "out"]),
  quantity: z.coerce.number().int().positive(),
  reason: z.string().trim().min(2).max(200),
});

export const productFilterSchema = z.object({
  search: z.string().optional(),
  categoryId: z.string().optional(),
  status: z.enum(["all", "in-stock", "low-stock", "out-of-stock"]).optional(),
});