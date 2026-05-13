import { app, BrowserWindow, MessageChannelMain } from "electron";
import { ipcMain } from "electron/main";
import {
  installExtension,
  REACT_DEVELOPER_TOOLS,
} from "electron-devtools-installer";
import { UpdateSourceType, updateElectronApp } from "update-electron-app";
import { IPC_CHANNELS, inDevelopment } from "./constants";
import { ipcContext } from "./ipc/context";
import { installRuntimeLogCapture } from "./ipc/observability/runtime-log";
import {
  handleMailboxDeepLink,
  MAILBOX_DEEP_LINK_SCHEME,
} from "./main/host/deep-link";
import { configureMainLogger, mainLog } from "./main/host/logger";
import {
  getMailAccountsPath,
  MailAccountStore,
} from "./main/host/mail-account-store";
import {
  getMailDatabasePath,
  openMailDatabase,
} from "./main/host/mail-database";
import { MailProtocolService } from "./main/host/mail-protocol";
import { PlainTextMailSecretCodec } from "./main/host/mail-secret-codec";
import { createApplicationMenu } from "./main/host/menu";
import { applyProxySettings } from "./main/host/network-proxy";
import {
  initNotificationService,
  setNotificationsEnabled,
} from "./main/host/notifications";
import {
  cleanupPowerManager,
  setKeepAwakeDuringSync,
} from "./main/host/power-manager";
import {
  getHostSettingsPath,
  HostSettingsStore,
} from "./main/host/settings-store";
import { getAttachmentCacheRoot } from "./main/host/thumbnail-paths";
import {
  registerThumbnailHandler,
  registerThumbnailScheme,
} from "./main/host/thumbnail-protocol";
import { focusFirstWindow, WindowManager } from "./main/host/window-manager";
import {
  getWindowStatePath,
  loadWindowState,
  saveWindowState,
} from "./main/host/window-state";

installRuntimeLogCapture();
registerThumbnailScheme();

let windowManager: WindowManager | undefined;
let pendingDeepLink: string | undefined;
let windowStatePath: string | undefined;

function registerDeepLinkProtocol(): void {
  if (process.defaultApp && process.argv.length >= 2) {
    app.setAsDefaultProtocolClient(MAILBOX_DEEP_LINK_SCHEME, process.execPath, [
      process.argv[1],
    ]);
    return;
  }

  app.setAsDefaultProtocolClient(MAILBOX_DEEP_LINK_SCHEME);
}

function extractDeepLink(argv: string[]): string | undefined {
  return argv.find((value) =>
    value.startsWith(`${MAILBOX_DEEP_LINK_SCHEME}://`)
  );
}

function handleDeepLinkOrQueue(url: string): void {
  if (!windowManager) {
    pendingDeepLink = url;
    return;
  }

  try {
    handleMailboxDeepLink(url, windowManager);
  } catch (error) {
    mainLog.error("Failed to handle mailbox deep link", error);
  }
}

async function installExtensions() {
  if (!inDevelopment) {
    return;
  }

  try {
    const result = await installExtension(REACT_DEVELOPER_TOOLS);
    mainLog.info(`Extension installed: ${result.name}`);
  } catch (error) {
    mainLog.warn("Failed to install React Developer Tools", error);
  }
}

function checkForUpdates() {
  updateElectronApp({
    updateSource: {
      repo: "LuanRoger/electron-shadcn",
      type: UpdateSourceType.ElectronPublicUpdateService,
    },
  });
}

async function setupORPC() {
  const { rpcHandler } = await import("./ipc/handler");

  ipcMain.on(IPC_CHANNELS.START_ORPC_SERVER, (event) => {
    const { port1: serverPort, port2: clientPort } = new MessageChannelMain();

    serverPort.start();
    rpcHandler.upgrade(serverPort);
    event.sender.postMessage(IPC_CHANNELS.ORPC_CLIENT_PORT, null, [clientPort]);
  });
}

async function createInitialWindows(manager: WindowManager): Promise<void> {
  if (!windowStatePath) {
    throw new Error("Window state path is not initialized.");
  }

  const state = await loadWindowState(windowStatePath);
  if (state.windows.length === 0) {
    manager.createWindow();
    return;
  }

  for (const savedWindow of state.windows) {
    const window = manager.createWindow({
      restoreUrl: savedWindow.url,
    });
    window.setBounds(savedWindow.bounds);
  }
}

registerDeepLinkProtocol();

app.on("open-url", (event, url) => {
  event.preventDefault();
  handleDeepLinkOrQueue(url);
});

const gotTheLock = app.requestSingleInstanceLock();
if (gotTheLock) {
  app.on("second-instance", (_event, commandLine) => {
    const deepLink = extractDeepLink(commandLine);
    if (deepLink) {
      handleDeepLinkOrQueue(deepLink);
      return;
    }

    if (windowManager) {
      focusFirstWindow(windowManager);
    }
  });
} else {
  app.quit();
}

if (gotTheLock) {
  app.whenReady().then(async () => {
    try {
      const userDataPath = app.getPath("userData");
      configureMainLogger(userDataPath);

      const settingsStore = new HostSettingsStore(
        getHostSettingsPath(userDataPath)
      );
      const mailDatabasePath = getMailDatabasePath(userDataPath);
      const mailDatabase = openMailDatabase(mailDatabasePath);
      const mailAccountStore = new MailAccountStore({
        codec: new PlainTextMailSecretCodec(),
        connection: mailDatabase,
        databasePath: mailDatabasePath,
        legacyAccountsPath: getMailAccountsPath(userDataPath),
      });
      const attachmentRoot = getAttachmentCacheRoot(userDataPath);
      const mailProtocolService = new MailProtocolService({
        accountStore: mailAccountStore,
        attachmentRoot,
        settingsStore,
      });
      windowStatePath = getWindowStatePath(userDataPath);

      windowManager = new WindowManager();
      ipcContext.setHostServices({
        attachmentRoot,
        mailProtocolService,
        settingsStore,
        windowManager,
      });
      initNotificationService(windowManager);
      registerThumbnailHandler(attachmentRoot);

      const settings = await settingsStore.read();
      setNotificationsEnabled(settings.notifications.enabled);
      setKeepAwakeDuringSync(settings.power.keepAwakeDuringSync);
      await applyProxySettings(settings.proxy);

      await setupORPC();
      createApplicationMenu();
      await createInitialWindows(windowManager);
      await installExtensions();
      checkForUpdates();

      if (pendingDeepLink) {
        const deepLink = pendingDeepLink;
        pendingDeepLink = undefined;
        handleMailboxDeepLink(deepLink, windowManager);
      }

      mainLog.info("App initialized successfully");
    } catch (error) {
      mainLog.error("Error during app initialization", error);
      throw error;
    }
  });
}

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  if (!windowManager) {
    return;
  }

  if (BrowserWindow.getAllWindows().length === 0) {
    windowManager.createWindow();
  }
});

app.on("before-quit", async (event) => {
  if (!(windowManager && windowStatePath)) {
    cleanupPowerManager();
    return;
  }

  event.preventDefault();

  const focusedWindow = BrowserWindow.getFocusedWindow();
  await saveWindowState(windowStatePath, {
    lastFocusedUrl: focusedWindow?.webContents.getURL() || undefined,
    windows: windowManager.getWindowStates(),
  });
  cleanupPowerManager();
  app.exit(0);
});
