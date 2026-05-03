import { z } from "zod";

export const runtimeLogLevelSchema = z.enum(["error", "warn", "info"]);

export const runtimeLogEntrySchema = z.object({
  id: z.string(),
  level: runtimeLogLevelSchema,
  message: z.string(),
  source: z.string(),
  timestamp: z.string(),
});

export const getRuntimeLogsOutputSchema = z.object({
  count: z.number().int().nonnegative(),
  logs: z.array(runtimeLogEntrySchema),
});

export const clearRuntimeLogsOutputSchema = z.object({
  clearedCount: z.number().int().nonnegative(),
  count: z.number().int().nonnegative(),
});

export const runtimeLogExportPayloadSchema = z.object({
  exportedAt: z.string(),
  count: z.number().int().nonnegative(),
  logs: z.array(runtimeLogEntrySchema),
});

export const exportRuntimeLogsOutputSchema = z.object({
  count: z.number().int().nonnegative(),
  filePath: z.string(),
});

export type RuntimeLogEntry = z.infer<typeof runtimeLogEntrySchema>;
export type RuntimeLogLevel = z.infer<typeof runtimeLogLevelSchema>;
export type GetRuntimeLogsOutput = z.infer<typeof getRuntimeLogsOutputSchema>;
export type ClearRuntimeLogsOutput = z.infer<
  typeof clearRuntimeLogsOutputSchema
>;
export type ExportRuntimeLogsOutput = z.infer<
  typeof exportRuntimeLogsOutputSchema
>;
export type RuntimeLogExportPayload = z.infer<
  typeof runtimeLogExportPayloadSchema
>;
