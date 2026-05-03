import { powerSaveBlocker } from "electron";
import { powerLog } from "./logger";

let keepAwakeDuringSync = false;
let powerBlockerId: number | null = null;
const activeActivities = new Set<string>();

function updatePowerState(): void {
  const shouldBlock = keepAwakeDuringSync && activeActivities.size > 0;

  if (shouldBlock && powerBlockerId === null) {
    powerBlockerId = powerSaveBlocker.start("prevent-display-sleep");
    powerLog.info("Started power save blocker", {
      activeActivityCount: activeActivities.size,
      powerBlockerId,
    });
    return;
  }

  if (!shouldBlock && powerBlockerId !== null) {
    powerSaveBlocker.stop(powerBlockerId);
    powerLog.info("Stopped power save blocker", { powerBlockerId });
    powerBlockerId = null;
  }
}

export function setKeepAwakeDuringSync(enabled: boolean): void {
  keepAwakeDuringSync = enabled;
  updatePowerState();
}

export function startMailSyncActivity(activityId: string): void {
  activeActivities.add(activityId);
  updatePowerState();
}

export function stopMailSyncActivity(activityId: string): void {
  if (!activeActivities.delete(activityId)) {
    throw new Error(`Power activity is not active: ${activityId}`);
  }

  updatePowerState();
}

export function getPowerState() {
  return {
    activeActivityCount: activeActivities.size,
    blockerActive:
      powerBlockerId !== null && powerSaveBlocker.isStarted(powerBlockerId),
    keepAwakeDuringSync,
  };
}

export function cleanupPowerManager(): void {
  if (powerBlockerId !== null) {
    powerSaveBlocker.stop(powerBlockerId);
    powerBlockerId = null;
  }
  activeActivities.clear();
}
