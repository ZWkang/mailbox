import { ipc } from "@/ipc/manager";
import type {
  NotificationShownOutput,
  ShowNewMailNotificationInput,
  UnreadBadgeOutput,
} from "@/ipc/notifications/schemas";

export function showNewMailNotification(
  input: ShowNewMailNotificationInput
): Promise<NotificationShownOutput> {
  return ipc.client.notifications.showNotification(input);
}

export function setUnreadBadgeCount(count: number): Promise<UnreadBadgeOutput> {
  return ipc.client.notifications.updateUnreadBadge({ count });
}

export function clearBadge(): Promise<UnreadBadgeOutput> {
  return ipc.client.notifications.clearUnreadBadgeCount();
}
