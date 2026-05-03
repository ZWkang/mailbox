import { app, BrowserWindow, Menu } from "electron";
import { inDevelopment } from "@/constants";
import type { MailboxMenuCommand } from "@/types/host-events";
import { sendMailboxHostEvent } from "./events";

function sendMenuCommand(command: MailboxMenuCommand): void {
  const window = BrowserWindow.getFocusedWindow();
  if (!window) {
    return;
  }

  sendMailboxHostEvent(window, {
    command,
    type: "menu-command",
  });
}

function reloadFocusedWindow(ignoringCache: boolean): void {
  const window = BrowserWindow.getFocusedWindow();
  if (!window || window.isDestroyed()) {
    return;
  }

  if (ignoringCache) {
    window.webContents.reloadIgnoringCache();
  } else {
    window.webContents.reload();
  }
}

export function createApplicationMenu(): void {
  if (process.platform !== "darwin") {
    Menu.setApplicationMenu(null);
    return;
  }

  const appName = app.getName();
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: appName,
      submenu: [
        { label: `About ${appName}`, role: "about" },
        { type: "separator" },
        {
          accelerator: "CmdOrCtrl+,",
          label: "Settings",
          click: () => sendMenuCommand("settings"),
        },
        { type: "separator" },
        { role: "hide" },
        { role: "hideOthers" },
        { role: "unhide" },
        { type: "separator" },
        { role: "quit" },
      ],
    },
    {
      label: "File",
      submenu: [
        {
          accelerator: "CmdOrCtrl+N",
          label: "Compose",
          click: () => sendMenuCommand("compose"),
        },
        {
          accelerator: "CmdOrCtrl+F",
          label: "Search",
          click: () => sendMenuCommand("search"),
        },
        { type: "separator" },
        { role: "close" },
      ],
    },
    {
      label: "Edit",
      submenu: [
        { role: "undo" },
        { role: "redo" },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        { role: "selectAll" },
      ],
    },
    {
      label: "Message",
      submenu: [
        {
          label: "Reply",
          click: () => sendMenuCommand("reply"),
        },
        {
          accelerator: "E",
          label: "Archive",
          click: () => sendMenuCommand("archive"),
        },
        {
          accelerator: "Backspace",
          label: "Delete",
          click: () => sendMenuCommand("delete"),
        },
        { type: "separator" },
        {
          accelerator: "Shift+CmdOrCtrl+U",
          label: "Mark as Read",
          click: () => sendMenuCommand("mark-read"),
        },
        {
          accelerator: "CmdOrCtrl+U",
          label: "Mark as Unread",
          click: () => sendMenuCommand("mark-unread"),
        },
      ],
    },
    {
      label: "View",
      submenu: [
        ...(inDevelopment
          ? [
              {
                accelerator: "CmdOrCtrl+R",
                label: "Reload",
                click: () => reloadFocusedWindow(false),
              },
              {
                accelerator: "CmdOrCtrl+Shift+R",
                label: "Force Reload",
                click: () => reloadFocusedWindow(true),
              },
              { role: "toggleDevTools" as const },
              { type: "separator" as const },
            ]
          : []),
        { role: "togglefullscreen" },
      ],
    },
    {
      label: "Window",
      submenu: [{ role: "minimize" }, { role: "zoom" }, { role: "front" }],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
