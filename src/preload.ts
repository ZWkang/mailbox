import { contextBridge, ipcRenderer } from "electron";
import { IPC_CHANNELS } from "./constants";
import type { MailboxHostEvent } from "./types/host-events";

ipcRenderer.on(IPC_CHANNELS.ORPC_CLIENT_PORT, (event) => {
  const [clientPort] = event.ports;

  if (!clientPort) {
    throw new Error("Missing MessagePort for oRPC client startup.");
  }

  window.postMessage(IPC_CHANNELS.ORPC_CLIENT_PORT, "*", [clientPort]);
});

contextBridge.exposeInMainWorld("mailboxHost", {
  onHostEvent(callback: (event: MailboxHostEvent) => void) {
    const handler = (
      _event: Electron.IpcRendererEvent,
      payload: MailboxHostEvent
    ) => {
      callback(payload);
    };

    ipcRenderer.on(IPC_CHANNELS.HOST_EVENT, handler);

    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.HOST_EVENT, handler);
    };
  },
  startORPCServer() {
    ipcRenderer.send(IPC_CHANNELS.START_ORPC_SERVER);
  },
});
