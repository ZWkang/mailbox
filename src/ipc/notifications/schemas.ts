import { z } from "zod";

export const showNewMailNotificationInputSchema = z.object({
  accountId: z.string().optional(),
  body: z.string().min(1),
  messageId: z.string().optional(),
  title: z.string().min(1),
});

export const setUnreadBadgeCountInputSchema = z.object({
  count: z.number().int().nonnegative(),
});

export const unreadBadgeOutputSchema = z.object({
  count: z.number().int().nonnegative(),
});

export const notificationShownOutputSchema = z.object({
  shown: z.boolean(),
});

export type ShowNewMailNotificationInput = z.infer<
  typeof showNewMailNotificationInputSchema
>;
export type SetUnreadBadgeCountInput = z.infer<
  typeof setUnreadBadgeCountInputSchema
>;
export type UnreadBadgeOutput = z.infer<typeof unreadBadgeOutputSchema>;
export type NotificationShownOutput = z.infer<
  typeof notificationShownOutputSchema
>;
