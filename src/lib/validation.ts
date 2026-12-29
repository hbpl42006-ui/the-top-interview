import { z } from "zod";

// Everything else is validated by the API, which has the last word.
export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});
