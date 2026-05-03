import { os } from "@orpc/server";
import { applyProxySettings } from "@/main/host/network-proxy";
import { setNotificationsEnabled } from "@/main/host/notifications";
import { setKeepAwakeDuringSync } from "@/main/host/power-manager";
import { ipcContext } from "../context";
import {
  hostSettingsSchema,
  updateNotificationSettingsInputSchema,
  updatePowerSettingsInputSchema,
  updateProxySettingsInputSchema,
} from "./schemas";

export const getHostSettings = os
  .use(ipcContext.hostContext)
  .output(hostSettingsSchema)
  .handler(({ context }) => {
    return context.settingsStore.read();
  });

export const updateProxySettings = os
  .use(ipcContext.hostContext)
  .input(updateProxySettingsInputSchema)
  .output(hostSettingsSchema)
  .handler(async ({ context, input }) => {
    const settings = await context.settingsStore.updateProxy(input);
    await applyProxySettings(settings.proxy);

    return settings;
  });

export const updateNotificationSettings = os
  .use(ipcContext.hostContext)
  .input(updateNotificationSettingsInputSchema)
  .output(hostSettingsSchema)
  .handler(async ({ context, input }) => {
    const settings = await context.settingsStore.updateNotifications(input);
    setNotificationsEnabled(settings.notifications.enabled);

    return settings;
  });

export const updatePowerSettings = os
  .use(ipcContext.hostContext)
  .input(updatePowerSettingsInputSchema)
  .output(hostSettingsSchema)
  .handler(async ({ context, input }) => {
    const settings = await context.settingsStore.updatePower(input);
    setKeepAwakeDuringSync(settings.power.keepAwakeDuringSync);

    return settings;
  });
