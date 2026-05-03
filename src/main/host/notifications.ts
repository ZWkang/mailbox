import { app, BrowserWindow, Notification, nativeImage } from "electron";
import type { ShowNewMailNotificationInput } from "@/ipc/notifications/schemas";
import { sendMailboxHostEvent } from "./events";
import { notificationLog } from "./logger";
import type { WindowManager } from "./window-manager";

let windowManager: WindowManager | undefined;
let currentUnreadCount = 0;
let notificationsEnabled = false;

export function initNotificationService(manager: WindowManager): void {
  windowManager = manager;
}

export function setNotificationsEnabled(enabled: boolean): void {
  notificationsEnabled = enabled;
}

function createWindowsBadgeIcon(count: number): Electron.NativeImage {
  const text = count > 99 ? "99+" : String(count);
  const escapedText = text.replace(/[&<>"']/g, (char) => {
    const map: Record<string, string> = {
      '"': "&quot;",
      "&": "&amp;",
      "'": "&apos;",
      "<": "&lt;",
      ">": "&gt;",
    };
    return map[char];
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="15" fill="#d92d20"/><text x="16" y="21" text-anchor="middle" font-family="Arial, sans-serif" font-size="${text.length > 2 ? 11 : 15}" font-weight="700" fill="#fff">${escapedText}</text></svg>`;

  return nativeImage.createFromDataURL(
    `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`
  );
}

function applyWindowsBadge(count: number): void {
  for (const window of BrowserWindow.getAllWindows()) {
    if (window.isDestroyed()) {
      continue;
    }

    if (count === 0) {
      window.setOverlayIcon(null, "");
    } else {
      window.setOverlayIcon(
        createWindowsBadgeIcon(count),
        `${count} unread messages`
      );
    }
  }
}

export function setUnreadBadgeCount(count: number): { count: number } {
  currentUnreadCount = count;

  if (process.platform === "darwin") {
    app.dock?.setBadge(count > 0 ? String(count) : "");
  } else if (process.platform === "win32") {
    applyWindowsBadge(count);
  } else {
    app.setBadgeCount(count);
  }

  return {
    count,
  };
}

export function clearUnreadBadge(): { count: number } {
  return setUnreadBadgeCount(0);
}

export function getUnreadBadgeCount(): number {
  return currentUnreadCount;
}

export function isAnyWindowFocused(): boolean {
  const focusedWindow = BrowserWindow.getFocusedWindow();
  return !!focusedWindow && !focusedWindow.isDestroyed();
}

export function showNewMailNotification(input: ShowNewMailNotificationInput): {
  shown: boolean;
} {
  if (!notificationsEnabled) {
    return { shown: false };
  }

  if (!Notification.isSupported()) {
    notificationLog.warn("Native notifications are not supported.");
    return { shown: false };
  }

  const notification = new Notification({
    body: input.body,
    silent: false,
    title: input.title,
  });

  notification.on("click", () => {
    const targetWindow = windowManager?.focusOrCreateWindow();
    if (!targetWindow) {
      notificationLog.error("Notification clicked before WindowManager init.");
      return;
    }

    sendMailboxHostEvent(targetWindow, {
      accountId: input.accountId,
      messageId: input.messageId,
      type: "notification-click",
    });
  });

  notification.show();
  return { shown: true };
}
