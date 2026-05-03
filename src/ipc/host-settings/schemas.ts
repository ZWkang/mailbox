import { z } from "zod";

const proxyUrlSchema = z.url().refine((value) => {
  const protocol = new URL(value).protocol;
  return protocol === "http:" || protocol === "https:";
}, "Proxy URL must use http or https.");

export const proxySettingsSchema = z.object({
  enabled: z.boolean(),
  httpProxy: proxyUrlSchema.optional(),
  httpsProxy: proxyUrlSchema.optional(),
  noProxy: z.string().optional(),
});

export const notificationSettingsSchema = z.object({
  enabled: z.boolean(),
});

export const powerSettingsSchema = z.object({
  keepAwakeDuringSync: z.boolean(),
});

export const hostSettingsSchema = z.object({
  proxy: proxySettingsSchema,
  notifications: notificationSettingsSchema,
  power: powerSettingsSchema,
});

export const updateProxySettingsInputSchema = proxySettingsSchema;
export const updateNotificationSettingsInputSchema = notificationSettingsSchema;
export const updatePowerSettingsInputSchema = powerSettingsSchema;

export type HostSettings = z.infer<typeof hostSettingsSchema>;
export type ProxySettings = z.infer<typeof proxySettingsSchema>;
export type NotificationSettings = z.infer<typeof notificationSettingsSchema>;
export type PowerSettings = z.infer<typeof powerSettingsSchema>;
