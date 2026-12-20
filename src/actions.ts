// Which action a tap, hold or double tap runs. Pure. Every action is a
// standard Home Assistant action object, run by Home Assistant itself; the only
// one of the card's own is the brightness popup.

import { domainOf, hasBrightness, TOGGLE_DOMAINS } from "./domain";
import type { ActionConfig, Gesture, HassEntity, SquareButtonCardConfig } from "./types";

/** The card's own action: the popup with the brightness slider. */
export const POPUP_ACTION = "brightness-popup";

export const NONE: ActionConfig = { action: "none" };

/** What a gesture does when the config does not say. */
export function defaultAction(
  gesture: Gesture,
  entityId: string | undefined,
  stateObj: HassEntity | undefined,
): ActionConfig {
  if (entityId === undefined) return NONE;
  const domain = domainOf(entityId);
  if (gesture === "double_tap") return NONE;
  if (gesture === "hold") {
    if (hasBrightness(stateObj)) return { action: POPUP_ACTION };
    return domain === "person" ? NONE : { action: "more-info" };
  }
  if (TOGGLE_DOMAINS.has(domain)) return { action: "toggle" };
  const target = { entity_id: entityId };
  switch (domain) {
    case "button":
    case "input_button":
      return { action: "perform-action", perform_action: `${domain}.press`, target };
    case "scene":
    case "script":
      return { action: "perform-action", perform_action: `${domain}.turn_on`, target };
    case "person":
    case "device_tracker":
      return NONE;
    default:
      return { action: "more-info" };
  }
}

/** The action of a gesture: the config's, else the default. */
export function actionFor(
  config: SquareButtonCardConfig,
  gesture: Gesture,
  stateObj: HassEntity | undefined,
): ActionConfig {
  const entityId = config.entity || undefined;
  return config[`${gesture}_action`] ?? defaultAction(gesture, entityId, stateObj);
}

export const hasAction = (action: ActionConfig): boolean => action.action !== "none";

/**
 * Whether an action may run while the card is disabled or its entity is
 * unavailable: only the details dialog, which changes nothing.
 */
export const allowedWhenBlocked = (action: ActionConfig): boolean => action.action === "more-info";
