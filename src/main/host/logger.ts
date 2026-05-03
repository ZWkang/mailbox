import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const MAX_LOG_BYTES = 5 * 1024 * 1024;

let logFilePath: string | undefined;

export function scrubHostLogMessage(
  message: string,
  homeDirectory = os.homedir()
): string {
  let scrubbed = message
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]{12,}/gi, "$1***")
    .replace(/\b(sk-[A-Za-z0-9_-]{8})[A-Za-z0-9_-]+/g, "$1***")
    .replace(/\b(anthropic-[A-Za-z0-9_-]{4})[A-Za-z0-9_-]+/g, "$1***")
    .replace(/\b(key-[A-Za-z0-9_-]{4})[A-Za-z0-9_-]+/g, "$1***")
    .replace(
      /\b(api[_-]?key|token|secret|password)(\s*[:=]\s*["']?)([^"',\s}]+)/gi,
      "$1$2***"
    );

  if (homeDirectory) {
    scrubbed = scrubbed.replaceAll(homeDirectory, "~");
  }

  return scrubbed;
}

function normalizeLogValue(value: unknown, depth = 0): unknown {
  if (depth > 4) {
    return "[truncated]";
  }

  if (value instanceof Error) {
    return {
      cause:
        "cause" in value
          ? normalizeLogValue((value as { cause?: unknown }).cause, depth + 1)
          : undefined,
      message: value.message,
      name: value.name,
      stack: value.stack,
    };
  }

  if (Array.isArray(value)) {
    return value.map((item) => normalizeLogValue(item, depth + 1));
  }

  if (value && typeof value === "object") {
    const normalized: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value)) {
      normalized[key] = normalizeLogValue(inner, depth + 1);
    }
    return normalized;
  }

  return value;
}

function stringifyLogValue(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }

  try {
    return JSON.stringify(normalizeLogValue(value));
  } catch {
    return String(value);
  }
}

function rotateLogIfNeeded(filePath: string, nextLineBytes: number): void {
  if (!fs.existsSync(filePath)) {
    return;
  }

  const currentSize = fs.statSync(filePath).size;
  if (currentSize + nextLineBytes <= MAX_LOG_BYTES) {
    return;
  }

  const backupPath = `${filePath}.1`;
  fs.rmSync(backupPath, { force: true });
  fs.renameSync(filePath, backupPath);
}

function writeLogLine(
  level: "debug" | "error" | "info" | "warn",
  scope: string,
  values: unknown[]
): void {
  const message = scrubHostLogMessage(values.map(stringifyLogValue).join(" "));
  const entry = {
    level,
    message,
    scope,
    timestamp: new Date().toISOString(),
  };
  const line = `${JSON.stringify(entry)}\n`;

  if (logFilePath) {
    fs.mkdirSync(path.dirname(logFilePath), { recursive: true });
    rotateLogIfNeeded(logFilePath, Buffer.byteLength(line));
    fs.appendFileSync(logFilePath, line, "utf8");
  }

  const args = [`[${scope}]`, message];
  if (level === "error") {
    console.error(...args);
  } else if (level === "warn") {
    console.warn(...args);
  } else {
    console.log(...args);
  }
}

export function configureMainLogger(userDataPath: string): string {
  logFilePath = path.join(userDataPath, "logs", "main.log");
  fs.mkdirSync(path.dirname(logFilePath), { recursive: true });
  return logFilePath;
}

export function getMainLogFilePath(): string | undefined {
  return logFilePath;
}

export function createHostLogger(scope: string) {
  return {
    debug: (...values: unknown[]) => writeLogLine("debug", scope, values),
    error: (...values: unknown[]) => writeLogLine("error", scope, values),
    info: (...values: unknown[]) => writeLogLine("info", scope, values),
    warn: (...values: unknown[]) => writeLogLine("warn", scope, values),
  };
}

export const mainLog = createHostLogger("main");
export const mailLog = createHostLogger("mail");
export const windowLog = createHostLogger("window");
export const settingsLog = createHostLogger("settings");
export const notificationLog = createHostLogger("notifications");
export const proxyLog = createHostLogger("proxy");
export const powerLog = createHostLogger("power");
export const thumbnailLog = createHostLogger("thumbnail");
