import { z } from "zod";

export const dimensionsSchema = z.object({
  width: z.number().positive(),
  height: z.number().positive(),
  depth: z.number().positive(),
});

export type DishDimensions = z.infer<typeof dimensionsSchema>;
