import { os } from "@orpc/server";
import type { BrowserWindow } from "electron";
import type { MailProtocolService } from "@/main/host/mail-protocol";
import type { HostSettingsStore } from "@/main/host/settings-store";
import type { WindowManager } from "@/main/host/window-manager";

interface HostServices {
  attachmentRoot: string;
  mailProtocolService: MailProtocolService;
  settingsStore: HostSettingsStore;
  windowManager: WindowManager;
}

class IPCContext {
  mainWindow: BrowserWindow | undefined;
  hostServices: HostServices | undefined;

  setMainWindow(window: BrowserWindow) {
    this.mainWindow = window;
  }

  setHostServices(services: HostServices) {
    this.hostServices = services;
  }

  get mainWindowContext() {
    return os.middleware(({ next }) => {
      const window = this.mainWindow;
      if (!window) {
        throw new Error("Main window is not set in IPC context.");
      }

      return next({
        context: {
          window,
        },
      });
    });
  }

  get hostContext() {
    return os.middleware(({ next }) => {
      const hostServices = this.hostServices;
      if (!hostServices) {
        throw new Error("Host services are not set in IPC context.");
      }

      return next({
        context: hostServices,
      });
    });
  }
}

export const ipcContext = new IPCContext();
