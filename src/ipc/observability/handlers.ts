import fs from "node:fs/promises";
import path from "node:path";
import { os } from "@orpc/server";
import { app } from "electron";
import {
  clearRuntimeLogEntries,
  getRuntimeLogEntries,
  writeRuntimeLogExportFile,
} from "./runtime-log";
import {
  clearRuntimeLogsOutputSchema,
  exportRuntimeLogsOutputSchema,
  getRuntimeLogsOutputSchema,
} from "./schemas";

function buildRuntimeLogExportPath(): string {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");

  return path.join(
    app.getPath("userData"),
    "observability",
    `runtime-logs-${timestamp}.json`
  );
}

export const getRuntimeLogs = os
  .output(getRuntimeLogsOutputSchema)
  .handler(() => {
    const logs = getRuntimeLogEntries();

    return {
      count: logs.length,
      logs,
    };
  });

export const clearRuntimeLogs = os
  .output(clearRuntimeLogsOutputSchema)
  .handler(() => {
    const clearedCount = clearRuntimeLogEntries();

    return {
      clearedCount,
      count: 0,
    };
  });

export const exportRuntimeLogs = os
  .output(exportRuntimeLogsOutputSchema)
  .handler(async () => {
    const filePath = buildRuntimeLogExportPath();
    await fs.mkdir(path.dirname(filePath), { recursive: true });

    return writeRuntimeLogExportFile(filePath);
  });
