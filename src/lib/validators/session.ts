import { z } from "zod";

export const joinSchema = z.object({
  pin: z.string().regex(/^\d{4}$/, "El PIN tiene 4 dígitos").optional(),
});

const alias = z.string().trim().min(1).max(24);
const notes = z.string().trim().max(140);

export const cartAddSchema = z.object({
  menuItemId: z.uuid(),
  quantity: z.number().int().min(1).max(20),
  notes: notes.optional(),
  addedBy: alias,
});

export const cartPatchSchema = z
  .object({
    id: z.uuid(),
    quantity: z.number().int().min(1).max(20).optional(),
    notes: notes.nullable().optional(),
  })
  .refine((v) => v.quantity !== undefined || v.notes !== undefined, "Nada para actualizar");

export const cartDeleteSchema = z.object({ id: z.uuid() });
