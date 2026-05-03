import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  clearRuntimeLogEntries,
  getRuntimeLogEntries,
  RUNTIME_LOG_CAPACITY,
  recordRuntimeEvent,
  scrubRuntimeLogMessage,
  writeRuntimeLogExportFile,
} from "@/ipc/observability/runtime-log";
import { runtimeLogExportPayloadSchema } from "@/ipc/observability/schemas";

beforeEach(() => {
  clearRuntimeLogEntries();
});

test("keeps only the newest runtime log entries when the ring buffer is full", () => {
  for (let index = 0; index < RUNTIME_LOG_CAPACITY + 5; index += 1) {
    recordRuntimeEvent({
      message: `runtime event ${index}`,
      source: "test",
    });
  }

  const logs = getRuntimeLogEntries();

  expect(logs).toHaveLength(RUNTIME_LOG_CAPACITY);
  expect(logs[0].message).toBe("runtime event 5");
  expect(logs.at(-1)?.message).toBe(
    `runtime event ${RUNTIME_LOG_CAPACITY + 4}`
  );
});

test("scrubs explicit secrets and home directory paths while preserving the error", () => {
  const message = scrubRuntimeLogMessage(
    "IMAP login failed for /Users/zhou/mailbox with Bearer abcdefghijklmnop and api_key=sk-test1234567890",
    "/Users/zhou"
  );

  expect(message).toContain("IMAP login failed");
  expect(message).toContain("~/mailbox");
  expect(message).toContain("Bearer ***");
  expect(message).toContain("api_key=***");
  expect(message).not.toContain("abcdefghijklmnop");
  expect(message).not.toContain("/Users/zhou");
});

test("clears runtime log entries and reports an empty buffer", () => {
  recordRuntimeEvent({
    level: "warn",
    message: "sync warning",
    source: "test",
  });

  const clearedCount = clearRuntimeLogEntries();

  expect(clearedCount).toBe(1);
  expect(getRuntimeLogEntries()).toHaveLength(0);
});

test("exports runtime logs as schema-valid JSON", async () => {
  recordRuntimeEvent({
    level: "error",
    message: "SMTP send failed with token=secret-token-value",
    source: "test",
  });

  const directory = await fs.mkdtemp(
    path.join(os.tmpdir(), "mailbox-runtime-log-")
  );
  const filePath = path.join(directory, "runtime-logs.json");

  const result = await writeRuntimeLogExportFile(filePath);
  const raw = await fs.readFile(filePath, "utf8");
  const payload = runtimeLogExportPayloadSchema.parse(JSON.parse(raw));

  expect(result).toEqual({ count: 1, filePath });
  expect(payload.count).toBe(1);
  expect(payload.logs[0].message).toBe("SMTP send failed with token=***");
});
