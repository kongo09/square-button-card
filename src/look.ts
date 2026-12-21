// From config and states to what the card shows. Pure apart from Home
// Assistant's formatters, which the tests stand in for.

import { actionFor, changesSomething, hasAction } from "./actions";
import { allMatch, matches } from "./conditions";
import { GESTURES, parseSeconds } from "./config";
import { coverOf, type Cover } from "./cover";
import { filamentOf, type Filament } from "./filament";
import {
  ACTIVE_STATES,
  brightnessPercent,
  READING_DOMAINS,
  domainOf,
  groupMembers,
  kindOf,
  type Kind,
} from "./domain";
import { formatPercent } from "./format";
import { localize } from "./localize";
import { timerView, type TimerView } from "./timer";
import { percentRing, ringOf, textOf, type RingView } from "./values";
import type { HassEntity, HomeAssistant, SquareButtonCardConfig } from "./types";

/**
 * The icon's colours; the styles map each to two variables. "on" is an
 * inverted card's, "accent" the same accent on a card that stays as it is
 * (`variant: icon`). "plain" is a card that changes something, "status" one
 * that only shows: both are drawn in Home Assistant's grey for off. "action"
 * is the blue of a button, scene or script. "ink" is the black or white that
 * reads on a filament's colour.
 */
export type IconColors =
  "on" | "accent" | "plain" | "action" | "status" | "unavailable" | "alarm" | "ink";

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
  /**
   * The icon to show; undefined shows the entity's own icon. Over a cover only
   * this one is drawn: the entity's own icon gives way to the picture.
   */
  icon?: string;
  /** A person's picture, shown round in place of the icon. */
  picture?: string;
  /** Seconds per turn while the icon spins. */
  spinS?: number;
  /** The countdown ring of a running or paused timer. */
  timer?: TimerView;
  /** The picture over the whole card: cover art, a camera's stream or still image. */
  cover?: Cover;
  /** A spool of filament: its colour fills the card, the part left is a ring. */
  filament?: Filament;
  /** The ring in place of the icon: `ring:`, else what is left of a spool. */
  ring?: RingView;
  /** The icon, or the ring, blinks slowly: `blink:`, else a spool in use. */
  blink: boolean;
  /**
   * The dark shade at the foot of a cover, under the text: only when the card
   * has a name or a label to read.
   */
  shade: boolean;
  /** Empty when the name is only spaces, as when the name field holds a space. */
  name: string;
  label: string;
}

/**
 * Conditions under `active` decide whether the card is on, and so whether its
 * picture is in colour or in grey. Without them, the entity's own state does,
 * as `coverOf` says.
 */
function withActive(
  cover: Cover | undefined,
  config: SquareButtonCardConfig,
  active: boolean,
): Cover | undefined {
  if (!cover || !config.active || config.active.length === 0) return cover;
  return { ...cover, grey: !active };
}

/** A text of only spaces is no text: it shows nothing. */
const trimmedOrEmpty = (text: string): string => (text.trim() === "" ? "" : text);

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

/**
 * The line above the name, as `info` says, for a light or a sensor; undefined
 * for other entities, and for a value the entity does not have. A sensor shows
 * its state by default, unless the card shows it already: in the name line
 * (`show_state`) or as a ring. `info: state` shows it anyway.
 */
function infoLine(
  hass: HomeAssistant,
  config: SquareButtonCardConfig,
  stateObj: HassEntity | undefined,
  shownElsewhere: boolean,
): string | undefined {
  if (!stateObj) return undefined;
  const domain = domainOf(stateObj.entity_id);
  const reading = READING_DOMAINS.has(domain);
  if (domain !== "light" && !reading) return undefined;
  switch (config.info ?? (reading ? "state" : "brightness")) {
    case "none":
      return "";
    case "state":
      return config.info === undefined && shownElsewhere
        ? undefined
        : hass.formatEntityState(stateObj);
    case "count": {
      if (domain !== "light") return undefined;
      const members = groupMembers(stateObj);
      if (members === undefined || stateObj.state === "unavailable") return undefined;
      const on = members.filter((id) => hass.states[id]?.state === "on").length;
      return localize("info.count", hass.language, {
        on: String(on),
        total: String(members.length),
      });
    }
    default: {
      if (domain !== "light") return undefined;
      const percent = brightnessPercent(stateObj);
      return percent === undefined ? undefined : formatPercent(percent, hass.language);
    }
  }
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
  const filament = filamentOf(config, stateObj);

  // `neutral` and `icon` never invert; `icon` shows "on" in the icon alone.
  // A filament's card keeps the filament's colour.
  const turns = active && filament === undefined;
  let appearance: Appearance = "normal";
  if (turns && variant === "alarm") appearance = "alarm";
  else if (turns && variant === "default") appearance = "inverted";

  // A card that only shows something (details, another view, a link, or
  // nothing) is grey. A button, scene or script has no state of its own: it is
  // blue when a gesture does anything, as Home Assistant's tile does.
  const actions = GESTURES.map((gesture) => actionFor(config, gesture, stateObj));
  let colors: IconColors;
  if (unavailable) colors = "unavailable";
  else if (filament) colors = "ink";
  else if (appearance === "alarm") colors = "alarm";
  else if (appearance === "inverted") colors = "on";
  else if (active && variant === "icon") colors = "accent";
  else if (kind === "trigger") colors = actions.some(hasAction) ? "action" : "status";
  else colors = actions.some(changesSomething) ? "plain" : "status";

  const icon = iconOf(hass, config, entityId);
  const picture =
    kind === "presence" &&
    icon === undefined &&
    typeof stateObj?.attributes.entity_picture === "string"
      ? stateObj.attributes.entity_picture
      : undefined;

  const friendly = stateObj?.attributes.friendly_name ?? entityId ?? "";
  const stateText = stateObj ? hass.formatEntityState(stateObj) : "";
  // A filament is named after its colour, under its kind: "PLA Matte", "Dark Blue".
  const ownName = config.name === undefined ? undefined : textOf(hass, config.name, entityId);
  let name = ownName ?? filament?.colorName ?? friendly;
  let label = filament?.kind ?? "";
  if (kind === "presence") {
    label = name;
    name = stateText;
  } else if (config.show_state) {
    name = stateText;
  }
  const ring = config.ring
    ? ringOf(hass, config.ring, entityId)
    : filament?.remain === undefined
      ? undefined
      : percentRing(filament.remain, hass.language);
  // A spool's state is its kind of filament, already in the label.
  const shownElsewhere = config.show_state === true || ring !== undefined || filament !== undefined;
  const info = infoLine(hass, config, stateObj, shownElsewhere);
  if (info !== undefined) label = info;
  if (config.label !== undefined) label = textOf(hass, config.label, entityId);
  name = trimmedOrEmpty(name);
  label = trimmedOrEmpty(label);
  const cover = withActive(coverOf(config, stateObj, nowMs), config, active);

  const timer =
    kind === "timer" && config.timer_ring !== false ? timerView(stateObj, nowMs) : undefined;
  const blink =
    config.blink && config.blink.length > 0
      ? allMatch(hass, config.blink, entityId)
      : filament?.inUse === true;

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
    cover,
    filament,
    ring,
    blink,
    shade: cover !== undefined && (name !== "" || label !== ""),
    name,
    label,
  };
}
