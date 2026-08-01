import type { PlannerState } from "../types";
export function toSharedState(state: PlannerState): PlannerState {
  return {
    ...state,
    settings: {
      ...state.settings,
      theme: "system",
      notificationsEnabled: false,
      notificationPrompted: false,
      lastDate: "",
    },
  };
}
export function applySharedState(
  remote: PlannerState,
  local: PlannerState,
): PlannerState {
  return {
    ...remote,
    settings: {
      ...remote.settings,
      theme: local.settings.theme,
      notificationsEnabled: local.settings.notificationsEnabled,
      notificationPrompted: local.settings.notificationPrompted,
      lastDate: local.settings.lastDate,
      onboarding: local.settings.onboarding,
    },
  };
}
