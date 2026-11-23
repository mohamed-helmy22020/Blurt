import { z } from "zod";

export const createSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1).max(10000),
  createdAt: z.string().min(1),
});
