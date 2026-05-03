import { release } from "node:os";
import path from "node:path";
import { BrowserWindow, Menu, shell } from "electron";
import { inDevelopment } from "@/constants";
import { ipcContext } from "@/ipc/context";
import { getBasePath } from "@/utils/path";
import { windowLog } from "./logger";
import type { SavedWindow } from "./window-state";

function getWindowsBackgroundMaterial(): "acrylic" | "mica" | undefined {
  if (process.platform !== "win32") {
    return undefined;
  }

  const buildNumber = Number.parseInt(release().split(".")[2] || "0", 10);
  if (buildNumber >= 22_000) {
    return "mica";
  }
  if (buildNumber >= 17_763) {
    return "acrylic";
  }

  return undefined;
}

interface ManagedWindow {
  window: BrowserWindow;
}

export interface CreateMailboxWindowOptions {
  restoreUrl?: string;
}

export class WindowManager {
  private readonly windows = new Map<number, ManagedWindow>();

  createWindow(options: CreateMailboxWindowOptions = {}): BrowserWindow {
    const basePath = getBasePath();
    const preload = path.join(basePath, "preload.js");
    const isMac = process.platform === "darwin";
    const isWindows = process.platform === "win32";
    const windowsBackgroundMaterial = getWindowsBackgroundMaterial();

    const window = new BrowserWindow({
      autoHideMenuBar: !isMac,
      backgroundMaterial: isWindows ? windowsBackgroundMaterial : undefined,
      height: 780,
      minHeight: 600,
      minWidth: 800,
      show: false,
      titleBarStyle: isMac ? "hiddenInset" : "hidden",
      trafficLightPosition: isMac ? { x: 14, y: 14 } : undefined,
      webPreferences: {
        contextIsolation: true,
        devTools: inDevelopment,
        nodeIntegration: false,
        nodeIntegrationInSubFrames: false,
        preload,
        webviewTag: false,
      },
      width: 1160,
    });

    const webContentsId = window.webContents.id;

    this.windows.set(webContentsId, { window });
    ipcContext.setMainWindow(window);

    window.once("ready-to-show", () => {
      window.show();
    });

    window.webContents.setWindowOpenHandler(({ url }) => {
      shell.openExternal(url);
      return { action: "deny" };
    });

    window.webContents.on("will-navigate", (event, url) => {
      if (this.isInternalUrl(url)) {
        return;
      }

      event.preventDefault();
      shell.openExternal(url);
    });

    if (inDevelopment) {
      window.webContents.on("context-menu", (_event, params) => {
        Menu.buildFromTemplate([
          {
            click: () => window.webContents.inspectElement(params.x, params.y),
            label: "Inspect Element",
          },
          { type: "separator" },
          { enabled: params.editFlags.canCut, role: "cut" },
          { enabled: params.editFlags.canCopy, role: "copy" },
          { enabled: params.editFlags.canPaste, role: "paste" },
        ]).popup({ window });
      });
    }

    window.on("closed", () => {
      this.windows.delete(webContentsId);
      windowLog.info("Window closed", { id: webContentsId });
    });

    this.loadRenderer(window, options.restoreUrl).catch((error: unknown) => {
      windowLog.error("Failed to load renderer", error);
      throw error;
    });
    return window;
  }

  focusOrCreateWindow(): BrowserWindow {
    const existing = this.getLastActiveWindow();
    if (existing) {
      if (existing.isMinimized()) {
        existing.restore();
      }
      existing.focus();
      return existing;
    }

    return this.createWindow();
  }

  getAllWindows(): BrowserWindow[] {
    return Array.from(this.windows.values())
      .map((managed) => managed.window)
      .filter((window) => !window.isDestroyed());
  }

  getLastActiveWindow(): BrowserWindow | null {
    const focused = BrowserWindow.getFocusedWindow();
    if (focused && !focused.isDestroyed()) {
      return focused;
    }

    return this.getAllWindows()[0] ?? null;
  }

  getWindowStates(): SavedWindow[] {
    return this.getAllWindows().map((window) => ({
      bounds: window.getBounds(),
      type: "main",
      url: window.webContents.getURL() || undefined,
    }));
  }

  hasWindows(): boolean {
    return this.getAllWindows().length > 0;
  }

  private isInternalUrl(url: string): boolean {
    if (url.startsWith("file://")) {
      return true;
    }

    return !!(
      MAIN_WINDOW_VITE_DEV_SERVER_URL &&
      url.startsWith(MAIN_WINDOW_VITE_DEV_SERVER_URL)
    );
  }

  private async loadRenderer(
    window: BrowserWindow,
    restoreUrl: string | undefined
  ): Promise<void> {
    const basePath = getBasePath();

    if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
      const devUrl = new URL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
      if (restoreUrl) {
        const savedUrl = new URL(restoreUrl);
        devUrl.pathname = savedUrl.pathname;
        devUrl.search = savedUrl.search;
        devUrl.hash = savedUrl.hash;
      }

      await window.loadURL(devUrl.toString());
      return;
    }

    const filePath = path.join(
      basePath,
      `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`
    );

    if (!restoreUrl) {
      await window.loadFile(filePath);
      return;
    }

    const savedUrl = new URL(restoreUrl);
    await window.loadFile(filePath, {
      hash: savedUrl.hash,
      search: savedUrl.search,
    });
  }
}

export function focusFirstWindow(windowManager: WindowManager): void {
  const window = windowManager.getLastActiveWindow();
  if (!window) {
    windowManager.createWindow();
    return;
  }

  if (window.isMinimized()) {
    window.restore();
  }
  window.focus();
}
