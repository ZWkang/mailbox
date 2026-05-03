import { z } from "zod";

export const composeDeepLinkTargetSchema = z.object({
  body: z.string().optional(),
  kind: z.literal("compose"),
  subject: z.string().optional(),
  to: z.string().optional(),
});

export const searchDeepLinkTargetSchema = z.object({
  kind: z.literal("search"),
  query: z.string(),
});

export const messageDeepLinkTargetSchema = z.object({
  kind: z.literal("message"),
  messageId: z.string().min(1),
});

export const deepLinkTargetSchema = z.discriminatedUnion("kind", [
  composeDeepLinkTargetSchema,
  searchDeepLinkTargetSchema,
  messageDeepLinkTargetSchema,
]);

export const parseDeepLinkInputSchema = z.object({
  url: z.url(),
});

export const parseDeepLinkOutputSchema = z.object({
  target: deepLinkTargetSchema.nullable(),
});

export type DeepLinkTarget = z.infer<typeof deepLinkTargetSchema>;
export type ParseDeepLinkOutput = z.infer<typeof parseDeepLinkOutputSchema>;
