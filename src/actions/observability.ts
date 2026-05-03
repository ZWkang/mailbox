import { ipc } from "@/ipc/manager";
import type {
  ClearRuntimeLogsOutput,
  ExportRuntimeLogsOutput,
  GetRuntimeLogsOutput,
} from "@/ipc/observability/schemas";

export function getRuntimeLogs(): Promise<GetRuntimeLogsOutput> {
  return ipc.client.observability.getRuntimeLogs();
}

export function clearRuntimeLogs(): Promise<ClearRuntimeLogsOutput> {
  return ipc.client.observability.clearRuntimeLogs();
}

export function exportRuntimeLogs(): Promise<ExportRuntimeLogsOutput> {
  return ipc.client.observability.exportRuntimeLogs();
}
