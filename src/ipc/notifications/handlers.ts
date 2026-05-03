import { os } from "@orpc/server";
import {
  clearUnreadBadge,
  setUnreadBadgeCount,
  showNewMailNotification,
} from "@/main/host/notifications";
import {
  notificationShownOutputSchema,
  setUnreadBadgeCountInputSchema,
  showNewMailNotificationInputSchema,
  unreadBadgeOutputSchema,
} from "./schemas";

export const showNotification = os
  .input(showNewMailNotificationInputSchema)
  .output(notificationShownOutputSchema)
  .handler(({ input }) => showNewMailNotification(input));

export const updateUnreadBadge = os
  .input(setUnreadBadgeCountInputSchema)
  .output(unreadBadgeOutputSchema)
  .handler(({ input }) => setUnreadBadgeCount(input.count));

export const clearUnreadBadgeCount = os
  .output(unreadBadgeOutputSchema)
  .handler(() => clearUnreadBadge());
