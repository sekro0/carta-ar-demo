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

export const orderSchema = z.object({ notes: z.string().trim().max(200).optional() });

export const CALL_TYPES = ["ready_to_order", "waiter", "bill_cash", "bill_card", "bill_qr", "cutlery", "water_ice"] as const;
export const callSchema = z.object({ type: z.enum(CALL_TYPES) });
export type CallType = (typeof CALL_TYPES)[number];
