// Checks a configuration before the card takes it. Pure: returns what is
// wrong as a translation key, the card turns it into text.

import { AUTO } from "./backdrop";
import { paintOf, parseColor } from "./color";
import type { StringKey } from "./localize";
import type { Gesture } from "./types";

export interface ConfigProblem {
  key: StringKey;
  values: Record<string, string>;
}

export const VARIANTS = ["default", "alarm", "neutral", "icon"] as const;
export const ICON_POSITIONS = ["left", "right"] as const;
export const INFOS = ["brightness", "count", "state", "none"] as const;
export const GESTURES: readonly Gesture[] = ["tap", "hold", "double_tap"];
export const CONDITION_LISTS = ["active", "disabled_when", "blink"] as const;
export const RING_TEXTS = ["value", "percent", "none"] as const;

const BOOLEANS = ["show_state", "timer_ring", "show_picture", "debug", "blank"] as const;
const TEXTS = ["entity", "icon"] as const;
/** Options that take a text, or one from Home Assistant. */
const TEXT_SOURCES = ["name", "label"] as const;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isValue = (value: unknown): boolean => ["string", "number", "boolean"].includes(typeof value);

const isValueOrList = (value: unknown): boolean =>
  isValue(value) || (Array.isArray(value) && value.length > 0 && value.every(isValue));

/**
 * Whether a value is a source: `{ attribute }`, `{ entity }` or both, as text,
 * and nothing else.
 */
export function isSource(value: unknown): boolean {
  if (!isObject(value)) return false;
  const keys = Object.keys(value);
  return (
    keys.length > 0 &&
    keys.every((key) => key === "entity" || key === "attribute") &&
    keys.every((key) => typeof value[key] === "string" && value[key] !== "")
  );
}

function ringProblem(ring: unknown): ConfigProblem | undefined {
  if (!isObject(ring)) return { key: "error.ring", values: {} };
  for (const option of ["value", "max"] as const) {
    const value = ring[option];
    if (option === "max" && value === undefined) continue;
    if (!(typeof value === "number" || isSource(value))) {
      return { key: "error.number_source", values: { option: `ring.${option}` } };
    }
  }
  if (ring.text !== undefined && !(RING_TEXTS as readonly unknown[]).includes(ring.text)) {
    return { key: "error.ring_text", values: { values: RING_TEXTS.join(", ") } };
  }
  if (ring.color !== undefined && !isSource(ring.color) && parseColor(ring.color) === undefined) {
    return { key: "error.ring_color", values: {} };
  }
  return undefined;
}

export const BACKGROUNDS = ["picture", "camera", "color"] as const;

/**
 * `none`, or exactly one of: a picture (an address, or a source), a camera,
 * a colour (one that can be read, or a source). A picture may have a backdrop.
 */
function backgroundProblem(background: unknown): ConfigProblem | undefined {
  if (background === "none") return undefined;
  const keys = isObject(background)
    ? Object.keys(background).filter((key) => key !== "backdrop")
    : [];
  const [kind] = keys;
  if (
    !isObject(background) ||
    keys.length !== 1 ||
    !(BACKGROUNDS as readonly unknown[]).includes(kind)
  ) {
    return { key: "error.background", values: { values: ["none", ...BACKGROUNDS].join(", ") } };
  }
  const { picture, camera, color, backdrop } = background;
  if (
    kind === "picture" &&
    !((typeof picture === "string" && picture !== "") || isSource(picture))
  ) {
    return { key: "error.text_source", values: { option: "background.picture" } };
  }
  if (kind === "camera" && !(typeof camera === "string" && /^camera\.\w+$/.test(camera))) {
    return { key: "error.background_camera", values: {} };
  }
  if (kind === "color" && !isSource(color) && paintOf(color) === undefined) {
    return { key: "error.background_color", values: {} };
  }
  if (backdrop !== undefined) {
    if (kind !== "picture") return { key: "error.backdrop_picture", values: {} };
    if (backdrop !== AUTO && !isSource(backdrop) && paintOf(backdrop) === undefined) {
      return { key: "error.backdrop", values: {} };
    }
  }
  return undefined;
}

/** "12s", "0.5s", "500ms" or a number of seconds, in seconds; undefined when invalid. */
export function parseSeconds(value: unknown): number | undefined {
  if (typeof value === "number") return value > 0 ? value : undefined;
  if (typeof value !== "string") return undefined;
  const match = /^\s*(\d+(?:\.\d+)?)\s*(ms|s)?\s*$/.exec(value);
  if (!match) return undefined;
  const number = Number(match[1]) / (match[2] === "ms" ? 1000 : 1);
  return number > 0 ? number : undefined;
}

function conditionProblem(
  item: unknown,
  option: string,
  index: number,
  complete: boolean,
): ConfigProblem | undefined {
  const values = { option, index: String(index + 1) };
  if (!isObject(item)) return { key: "error.condition", values };
  if (item.condition !== undefined && item.condition !== "state") {
    return { key: "error.condition_type", values };
  }
  for (const key of ["entity", "attribute"] as const) {
    if (item[key] !== undefined && typeof item[key] !== "string") {
      return { key: "error.condition", values };
    }
  }
  if (complete && item.state === undefined && item.state_not === undefined) {
    return { key: "error.condition_state", values };
  }
  for (const key of ["state", "state_not"] as const) {
    if (item[key] !== undefined && !isValueOrList(item[key])) {
      return { key: "error.condition", values };
    }
  }
  return undefined;
}

function listProblem(
  config: Record<string, unknown>,
  option: string,
  complete: boolean,
  extra?: (item: Record<string, unknown>, index: number) => ConfigProblem | undefined,
): ConfigProblem | undefined {
  const list = config[option];
  if (list === undefined) return undefined;
  if (!Array.isArray(list)) return { key: "error.list", values: { option } };
  for (const [index, item] of list.entries()) {
    const problem = conditionProblem(item, option, index, complete);
    if (problem) return problem;
    const more = complete ? extra?.(item as Record<string, unknown>, index) : undefined;
    if (more) return more;
  }
  return undefined;
}

/**
 * What is wrong with a configuration, or undefined when nothing is. With
 * `complete: false`, an entry of a list may still lack what it needs (a state,
 * an icon, a duration): the visual editor shows such an entry as it is.
 */
export function configProblem(config: unknown, complete = true): ConfigProblem | undefined {
  if (!isObject(config)) return { key: "error.config", values: {} };
  for (const option of TEXTS) {
    if (config[option] !== undefined && typeof config[option] !== "string") {
      return { key: "error.text", values: { option } };
    }
  }
  for (const option of TEXT_SOURCES) {
    const value = config[option];
    if (value !== undefined && typeof value !== "string" && !isSource(value)) {
      return { key: "error.text_source", values: { option } };
    }
  }
  if (config.ring !== undefined) {
    const problem = ringProblem(config.ring);
    if (problem) return problem;
  }
  if (config.background !== undefined) {
    const problem = backgroundProblem(config.background);
    if (problem) return problem;
  }
  if (typeof config.entity === "string" && config.entity !== "" && !config.entity.includes(".")) {
    return { key: "error.entity", values: { entity: config.entity } };
  }
  for (const option of BOOLEANS) {
    if (config[option] !== undefined && typeof config[option] !== "boolean") {
      return { key: "error.boolean", values: { option } };
    }
  }
  if (config.variant !== undefined && !(VARIANTS as readonly unknown[]).includes(config.variant)) {
    return { key: "error.variant", values: { values: VARIANTS.join(", ") } };
  }
  if (
    config.icon_position !== undefined &&
    !(ICON_POSITIONS as readonly unknown[]).includes(config.icon_position)
  ) {
    return { key: "error.icon_position", values: { values: ICON_POSITIONS.join(", ") } };
  }
  if (config.info !== undefined && !(INFOS as readonly unknown[]).includes(config.info)) {
    return { key: "error.info", values: { values: INFOS.join(", ") } };
  }
  for (const gesture of GESTURES) {
    const option = `${gesture}_action`;
    const action = config[option];
    if (action !== undefined && !(isObject(action) && typeof action.action === "string")) {
      return { key: "error.action", values: { option } };
    }
  }
  for (const option of CONDITION_LISTS) {
    const problem = listProblem(config, option, complete);
    if (problem) return problem;
  }
  const iconProblem = listProblem(config, "icons", complete, (item, index) =>
    typeof item.icon === "string" && item.icon !== ""
      ? undefined
      : { key: "error.icon_rule", values: { option: "icons", index: String(index + 1) } },
  );
  if (iconProblem) return iconProblem;
  return listProblem(config, "icon_spin", complete, (item, index) =>
    parseSeconds(item.duration) === undefined
      ? { key: "error.spin_rule", values: { option: "icon_spin", index: String(index + 1) } }
      : undefined,
  );
}
