import fs from "node:fs/promises";
import path from "node:path";
import {
  type HostSettings,
  hostSettingsSchema,
  type NotificationSettings,
  type PowerSettings,
  type ProxySettings,
} from "@/ipc/host-settings/schemas";

export const DEFAULT_HOST_SETTINGS: HostSettings = Object.freeze({
  notifications: {
    enabled: false,
  },
  power: {
    keepAwakeDuringSync: false,
  },
  proxy: {
    enabled: false,
  },
});

export function getHostSettingsPath(userDataPath: string): string {
  return path.join(userDataPath, "host-settings.json");
}

function cloneDefaultSettings(): HostSettings {
  return hostSettingsSchema.parse(DEFAULT_HOST_SETTINGS);
}

async function readJsonFile(filePath: string): Promise<unknown> {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return JSON.parse(raw);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return cloneDefaultSettings();
    }

    throw new Error(`Failed to read host settings at ${filePath}.`, {
      cause: error,
    });
  }
}

export async function readHostSettings(
  filePath: string
): Promise<HostSettings> {
  const raw = await readJsonFile(filePath);
  return hostSettingsSchema.parse(raw);
}

export async function writeHostSettings(
  filePath: string,
  settings: HostSettings
): Promise<HostSettings> {
  const parsed = hostSettingsSchema.parse(settings);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, `${JSON.stringify(parsed, null, 2)}\n`, "utf8");

  return parsed;
}

export class HostSettingsStore {
  private readonly filePath: string;

  constructor(filePath: string) {
    this.filePath = filePath;
  }

  get path(): string {
    return this.filePath;
  }

  read(): Promise<HostSettings> {
    return readHostSettings(this.filePath);
  }

  write(settings: HostSettings): Promise<HostSettings> {
    return writeHostSettings(this.filePath, settings);
  }

  async updateProxy(proxy: ProxySettings): Promise<HostSettings> {
    const current = await this.read();
    return this.write({
      ...current,
      proxy,
    });
  }

  async updateNotifications(
    notifications: NotificationSettings
  ): Promise<HostSettings> {
    const current = await this.read();
    return this.write({
      ...current,
      notifications,
    });
  }

  async updatePower(power: PowerSettings): Promise<HostSettings> {
    const current = await this.read();
    return this.write({
      ...current,
      power,
    });
  }
}
