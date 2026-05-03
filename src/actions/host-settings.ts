import type {
  HostSettings,
  NotificationSettings,
  PowerSettings,
  ProxySettings,
} from "@/ipc/host-settings/schemas";
import { ipc } from "@/ipc/manager";

export function getHostSettings(): Promise<HostSettings> {
  return ipc.client.hostSettings.getHostSettings();
}

export function updateProxySettings(
  settings: ProxySettings
): Promise<HostSettings> {
  return ipc.client.hostSettings.updateProxySettings(settings);
}

export function updateNotificationSettings(
  settings: NotificationSettings
): Promise<HostSettings> {
  return ipc.client.hostSettings.updateNotificationSettings(settings);
}

export function updatePowerSettings(
  settings: PowerSettings
): Promise<HostSettings> {
  return ipc.client.hostSettings.updatePowerSettings(settings);
}
