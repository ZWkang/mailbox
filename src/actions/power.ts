import { ipc } from "@/ipc/manager";
import type { PowerStateOutput } from "@/ipc/power/schemas";

export function getMailPowerState(): Promise<PowerStateOutput> {
  return ipc.client.power.getMailPowerState();
}

export function startMailSyncPowerActivity(
  activityId: string
): Promise<PowerStateOutput> {
  return ipc.client.power.startMailSyncPowerActivity({ activityId });
}

export function stopMailSyncPowerActivity(
  activityId: string
): Promise<PowerStateOutput> {
  return ipc.client.power.stopMailSyncPowerActivity({ activityId });
}
