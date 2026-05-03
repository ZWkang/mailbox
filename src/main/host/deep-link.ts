import type { BrowserWindow } from "electron";
import { IPC_CHANNELS } from "@/constants";
import type { DeepLinkTarget } from "@/ipc/deep-link/schemas";
import type { MailboxHostEvent } from "@/types/host-events";
import { mainLog } from "./logger";
import type { WindowManager } from "./window-manager";

export const MAILBOX_DEEP_LINK_SCHEME = "mailbox";

export function parseMailboxDeepLink(url: string): DeepLinkTarget | null {
  const parsed = new URL(url);

  if (parsed.protocol !== `${MAILBOX_DEEP_LINK_SCHEME}:`) {
    return null;
  }

  const host = parsed.hostname;
  const pathParts = parsed.pathname.split("/").filter(Boolean);

  if (host === "compose") {
    return {
      body: parsed.searchParams.get("body") ?? undefined,
      kind: "compose",
      subject: parsed.searchParams.get("subject") ?? undefined,
      to: parsed.searchParams.get("to") ?? undefined,
    };
  }

  if (host === "search") {
    return {
      kind: "search",
      query: parsed.searchParams.get("q") ?? "",
    };
  }

  if (host === "message") {
    const messageId = pathParts[0];
    if (!messageId) {
      throw new Error("mailbox://message deep link requires a message id.");
    }

    return {
      kind: "message",
      messageId,
    };
  }

  return null;
}

function sendHostEvent(window: BrowserWindow, event: MailboxHostEvent): void {
  if (window.isDestroyed() || window.webContents.isDestroyed()) {
    return;
  }

  window.webContents.send(IPC_CHANNELS.HOST_EVENT, event);
}

export function handleMailboxDeepLink(
  url: string,
  windowManager: WindowManager
): DeepLinkTarget | null {
  const target = parseMailboxDeepLink(url);
  if (!target) {
    return null;
  }

  const window = windowManager.focusOrCreateWindow();
  sendHostEvent(window, {
    target,
    type: "deep-link",
  });
  mainLog.info("Handled mailbox deep link", { target });

  return target;
}
