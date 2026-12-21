// What the card makes of an entity by its domain and features. Pure.

import type { HassEntity } from "./types";

export const domainOf = (entityId: string | undefined): string =>
  entityId === undefined ? "" : entityId.slice(0, Math.max(0, entityId.indexOf(".")));

/** Domains whose tap toggles the entity. */
export const TOGGLE_DOMAINS = new Set([
  "automation",
  "climate",
  "fan",
  "group",
  "humidifier",
  "input_boolean",
  "light",
  "siren",
  "switch",
]);

/** Domains whose tap triggers something; they have no "on" of their own. */
export const TRIGGER_DOMAINS = new Set(["button", "input_button", "scene", "script"]);

export const PRESENCE_DOMAINS = new Set(["person", "device_tracker"]);

/**
 * What kind of button the card is:
 * - toggle: an entity that is on or off; its icon shows that state.
 * - trigger: runs something (no entity, button, scene, script).
 * - presence: a person, with picture and whereabouts.
 * - timer: a timer, with the countdown ring.
 */
export type Kind = "toggle" | "trigger" | "presence" | "timer";

export function kindOf(entityId: string | undefined): Kind {
  const domain = domainOf(entityId);
  if (entityId === undefined || TRIGGER_DOMAINS.has(domain)) return "trigger";
  if (PRESENCE_DOMAINS.has(domain)) return "presence";
  if (domain === "timer") return "timer";
  return "toggle";
}

/** States in which a card counts as on, when the config says nothing. */
/** Entities that only report a value: their state is what the card is for. */
export const READING_DOMAINS: ReadonlySet<string> = new Set(["sensor", "binary_sensor"]);

export const ACTIVE_STATES = new Set(["on", "home", "cleaning", "active", "playing"]);

/** Home Assistant's media player features PAUSE and PLAY. */
const PLAY_PAUSE = 1 | 16384;

/** A media player that can be played or paused. */
export function canPlayPause(stateObj: HassEntity | undefined): boolean {
  if (!stateObj || domainOf(stateObj.entity_id) !== "media_player") return false;
  const features = stateObj.attributes.supported_features;
  return typeof features === "number" && (features & PLAY_PAUSE) !== 0;
}

/** A light whose brightness can be set. */
export function hasBrightness(stateObj: HassEntity | undefined): boolean {
  if (!stateObj || domainOf(stateObj.entity_id) !== "light") return false;
  const modes = stateObj.attributes.supported_color_modes;
  if (!Array.isArray(modes)) return typeof stateObj.attributes.brightness === "number";
  return modes.some((mode) => mode !== "onoff");
}

/**
 * The brightness in percent as the old template showed it: 0 for a dimmable
 * light that is off, undefined for a light without brightness or one that is
 * unavailable.
 */
export function brightnessPercent(stateObj: HassEntity | undefined): number | undefined {
  if (!stateObj || !hasBrightness(stateObj)) return undefined;
  if (stateObj.state === "off") return 0;
  const brightness = stateObj.attributes.brightness;
  if (stateObj.state !== "on" || typeof brightness !== "number") return undefined;
  return Math.round(brightness / 2.55);
}

/** The members of a group, as Home Assistant lists them; undefined for an entity that is no group. */
export function groupMembers(stateObj: HassEntity | undefined): string[] | undefined {
  const members = stateObj?.attributes.entity_id;
  if (!Array.isArray(members)) return undefined;
  return members.filter((id): id is string => typeof id === "string");
}
