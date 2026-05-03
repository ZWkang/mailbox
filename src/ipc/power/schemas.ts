import { z } from "zod";

export const powerActivityInputSchema = z.object({
  activityId: z.string().min(1),
});

export const powerStateOutputSchema = z.object({
  activeActivityCount: z.number().int().nonnegative(),
  blockerActive: z.boolean(),
  keepAwakeDuringSync: z.boolean(),
});

export type PowerActivityInput = z.infer<typeof powerActivityInputSchema>;
export type PowerStateOutput = z.infer<typeof powerStateOutputSchema>;
