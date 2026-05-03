import { os } from "@orpc/server";
import {
  getPowerState,
  startMailSyncActivity,
  stopMailSyncActivity,
} from "@/main/host/power-manager";
import { powerActivityInputSchema, powerStateOutputSchema } from "./schemas";

export const getMailPowerState = os
  .output(powerStateOutputSchema)
  .handler(() => getPowerState());

export const startMailSyncPowerActivity = os
  .input(powerActivityInputSchema)
  .output(powerStateOutputSchema)
  .handler(({ input }) => {
    startMailSyncActivity(input.activityId);
    return getPowerState();
  });

export const stopMailSyncPowerActivity = os
  .input(powerActivityInputSchema)
  .output(powerStateOutputSchema)
  .handler(({ input }) => {
    stopMailSyncActivity(input.activityId);
    return getPowerState();
  });
