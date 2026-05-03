import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  DEFAULT_HOST_SETTINGS,
  readHostSettings,
  writeHostSettings,
} from "@/main/host/settings-store";

async function createTempFile(name: string): Promise<string> {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "mailbox-host-"));
  return path.join(directory, name);
}

test("returns explicit host setting defaults when the file is missing", async () => {
  const filePath = await createTempFile("missing-settings.json");

  await expect(readHostSettings(filePath)).resolves.toEqual(
    DEFAULT_HOST_SETTINGS
  );
});

test("writes and reads schema-valid host settings", async () => {
  const filePath = await createTempFile("host-settings.json");
  const settings = {
    notifications: { enabled: true },
    power: { keepAwakeDuringSync: true },
    proxy: {
      enabled: true,
      httpProxy: "http://127.0.0.1:8899",
      httpsProxy: "http://127.0.0.1:8899",
      noProxy: "localhost,127.0.0.1",
    },
  };

  await writeHostSettings(filePath, settings);

  await expect(readHostSettings(filePath)).resolves.toEqual(settings);
});

test("surfaces malformed host settings instead of resetting them", async () => {
  const filePath = await createTempFile("bad-settings.json");
  await fs.writeFile(filePath, "{not-json", "utf8");

  await expect(readHostSettings(filePath)).rejects.toThrow(
    "Failed to read host settings"
  );
});
