// Which action a tap, hold or double tap runs. Pure. Every action is a
// standard Home Assistant action object, run by Home Assistant itself; the only
// one of the card's own is the brightness popup.

import { canPlayPause, domainOf, hasBrightness, TOGGLE_DOMAINS } from "./domain";
import type { ActionConfig, Gesture, HassEntity, SquareButtonCardConfig } from "./types";

/** The card's own action: the popup with the brightness slider. */
export const POPUP_ACTION = "brightness-popup";

export const NONE: ActionConfig = { action: "none" };

/**
 * What a gesture does when the config does not say. A hold opens something
 * only on a light that can be dimmed (the brightness slider) and on a media
 * player (its details, with every control). Every other card does nothing on
 * hold until a hold action is set.
 */
export function defaultAction(
  gesture: Gesture,
  entityId: string | undefined,
  stateObj: HassEntity | undefined,
): ActionConfig {
  if (entityId === undefined || gesture === "double_tap") return NONE;
  const domain = domainOf(entityId);
  if (gesture === "hold") {
    if (domain === "media_player") return { action: "more-info" };
    return hasBrightness(stateObj) ? { action: POPUP_ACTION } : NONE;
  }
  if (TOGGLE_DOMAINS.has(domain)) return { action: "toggle" };
  const target = { entity_id: entityId };
  if (canPlayPause(stateObj)) {
    return { action: "perform-action", perform_action: "media_player.media_play_pause", target };
  }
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

/**
 * The action of a gesture: the config's, else the default. The brightness
 * slider needs a light that can be dimmed; for anything else it is no action.
 */
export function actionFor(
  config: SquareButtonCardConfig,
  gesture: Gesture,
  stateObj: HassEntity | undefined,
): ActionConfig {
  const entityId = config.entity || undefined;
  const action = config[`${gesture}_action`] ?? defaultAction(gesture, entityId, stateObj);
  return action.action === POPUP_ACTION && !hasBrightness(stateObj) ? NONE : action;
}

export const hasAction = (action: ActionConfig): boolean => action.action !== "none";

/** Actions that only show something: details, another view, a link. */
const SHOWING_ACTIONS = new Set(["none", "more-info", "navigate", "url"]);

/** Whether an action changes something, as a toggle, a scene or the slider do. */
export const changesSomething = (action: ActionConfig): boolean =>
  !SHOWING_ACTIONS.has(action.action);

/** Actions that never act on the card's entity: another view, a link, the voice assistant. */
const ELSEWHERE_ACTIONS = new Set(["navigate", "url", "assist"]);

/** Every entity an action names, under `target`, `data` or the older `service_data`. */
function targetsOf(action: ActionConfig): string[] {
  const ids: string[] = [];
  for (const key of ["target", "data", "service_data"]) {
    const part = action[key];
    if (typeof part !== "object" || part === null) continue;
    const value = (part as Record<string, unknown>).entity_id;
    if (typeof value === "string") ids.push(...value.split(",").map((id) => id.trim()));
    else if (Array.isArray(value)) ids.push(...value.filter((id) => typeof id === "string"));
  }
  return ids;
}

/**
 * Whether an action may run while the card's entity is unavailable: the
 * details dialog, which changes nothing, and anything that does not act on
 * that entity, such as a switch that brings a camera back, a script or another
 * view. A toggle, the slider and an action aimed at the entity itself wait
 * until it is back.
 */
export function allowedWhenUnavailable(
  action: ActionConfig,
  entityId: string | undefined,
): boolean {
  if (action.action === "more-info" || ELSEWHERE_ACTIONS.has(action.action)) return true;
  if (action.action !== "perform-action" && action.action !== "call-service") return false;
  const targets = targetsOf(action);
  return !targets.includes("all") && (entityId === undefined || !targets.includes(entityId));
}

/**
 * Whether a gesture's action runs on the card as it is now. A card greyed out
 * by `disabled_when` runs only the details dialog; a card whose entity is
 * unavailable runs what does not act on that entity; a missing entity, a
 * mistake in the configuration, runs nothing.
 */
export function mayRun(
  action: ActionConfig,
  card: { missing: boolean; disabled: boolean; unavailable: boolean; entityId?: string },
): boolean {
  if (!hasAction(action) || card.missing) return false;
  if (card.disabled && action.action !== "more-info") return false;
  return !card.unavailable || allowedWhenUnavailable(action, card.entityId);
}
