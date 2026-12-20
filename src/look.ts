// From config and states to what the card shows. Pure apart from Home
// Assistant's formatters, which the tests stand in for.

import { allMatch, matches } from "./conditions";
import { parseSeconds } from "./config";
import { ACTIVE_STATES, brightnessPercent, kindOf, type Kind } from "./domain";
import { formatPercent } from "./format";
import { timerView, type TimerView } from "./timer";
import type { HassEntity, HomeAssistant, SquareButtonCardConfig } from "./types";

/** The icon's colours (spec 3.3); the styles map each to two variables. */
export type IconColors = "on" | "off" | "unavailable" | "plain" | "alarm";

/** The card's background: as usual, inverted when on, red for an alarm. */
export type Appearance = "normal" | "inverted" | "alarm";

export interface Look {
  kind: Kind;
  entityId?: string;
  stateObj?: HassEntity;
  /** An entity is named, and Home Assistant does not have it. */
  missing: boolean;
  unavailable: boolean;
  active: boolean;
  disabled: boolean;
  /** Nothing but the details dialog may run. */
  blocked: boolean;
  appearance: Appearance;
  colors: IconColors;
  /** The icon to show; undefined shows the entity's own icon. */
  icon?: string;
  /** A person's picture, shown round in place of the icon. */
  picture?: string;
  /** Seconds per turn while the icon spins. */
  spinS?: number;
  /** The countdown ring of a running or paused timer. */
  timer?: TimerView;
  name: string;
  label: string;
}

/** The icon of a card without an entity and without an icon of its own. */
export const FALLBACK_ICON = "mdi:gesture-tap-button";

function isActive(
  hass: HomeAssistant,
  config: SquareButtonCardConfig,
  stateObj: HassEntity | undefined,
  entityId: string | undefined,
): boolean {
  if (config.active && config.active.length > 0) return allMatch(hass, config.active, entityId);
  return stateObj !== undefined && ACTIVE_STATES.has(stateObj.state);
}

function iconOf(
  hass: HomeAssistant,
  config: SquareButtonCardConfig,
  entityId: string | undefined,
): string | undefined {
  const rule = config.icons?.find((item) => matches(hass, item, entityId));
  return rule?.icon ?? config.icon ?? (entityId === undefined ? FALLBACK_ICON : undefined);
}

function spinOf(
  hass: HomeAssistant,
  config: SquareButtonCardConfig,
  entityId: string | undefined,
): number | undefined {
  const rule = config.icon_spin?.find((item) => matches(hass, item, entityId));
  return rule ? parseSeconds(rule.duration) : undefined;
}

export function computeLook(
  hass: HomeAssistant,
  config: SquareButtonCardConfig,
  nowMs: number,
): Look {
  const entityId = config.entity || undefined;
  const stateObj = entityId === undefined ? undefined : hass.states[entityId];
  const kind = kindOf(entityId);
  const missing = entityId !== undefined && stateObj === undefined;
  const state = stateObj?.state;
  // A button or a scene that was never used is "unknown": nothing is wrong.
  const unavailable =
    missing || state === "unavailable" || (kind === "toggle" && state === "unknown");
  const active = isActive(hass, config, stateObj, entityId);
  const disabled =
    config.disabled_when !== undefined &&
    config.disabled_when.length > 0 &&
    allMatch(hass, config.disabled_when, entityId);
  const variant = config.variant ?? "default";

  let appearance: Appearance = "normal";
  if (active && variant === "alarm") appearance = "alarm";
  else if (active && variant !== "neutral") appearance = "inverted";

  let colors: IconColors;
  if (unavailable) colors = "unavailable";
  else if (appearance === "alarm") colors = "alarm";
  else if (appearance === "inverted") colors = "on";
  else if (variant === "neutral" || kind === "trigger") colors = "plain";
  else colors = "off";

  const icon = iconOf(hass, config, entityId);
  const picture =
    kind === "presence" &&
    icon === undefined &&
    typeof stateObj?.attributes.entity_picture === "string"
      ? stateObj.attributes.entity_picture
      : undefined;

  const friendly = stateObj?.attributes.friendly_name ?? entityId ?? "";
  const stateText = stateObj ? hass.formatEntityState(stateObj) : "";
  let name = config.name ?? friendly;
  let label = "";
  if (kind === "presence") {
    label = name;
    name = stateText;
  } else if (config.show_state) {
    name = stateText;
  }
  const percent = brightnessPercent(stateObj);
  if (percent !== undefined) label = formatPercent(percent, hass.language);
  if (config.label !== undefined) label = config.label;

  const timer =
    kind === "timer" && config.timer_ring !== false ? timerView(stateObj, nowMs) : undefined;

  return {
    kind,
    entityId,
    stateObj,
    missing,
    unavailable,
    active,
    disabled,
    blocked: disabled || unavailable,
    appearance,
    colors,
    icon,
    picture,
    spinS: spinOf(hass, config, entityId),
    timer,
    name,
    label,
  };
}
