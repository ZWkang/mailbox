import {
  BrowserWindow,
  type BrowserWindow as ElectronBrowserWindow,
} from "electron";
import { IPC_CHANNELS } from "@/constants";
import type { MailboxHostEvent } from "@/types/host-events";

export function sendMailboxHostEvent(
  window: ElectronBrowserWindow,
  event: MailboxHostEvent
): void {
  if (window.isDestroyed() || window.webContents.isDestroyed()) {
    return;
  }

  window.webContents.send(IPC_CHANNELS.HOST_EVENT, event);
}

export function sendMailboxHostEventToAll(event: MailboxHostEvent): void {
  for (const window of BrowserWindow.getAllWindows()) {
    sendMailboxHostEvent(window, event);
  }
}
