// Texts and numbers a config takes from Home Assistant instead of writing them
// out: `{ attribute: color_name }` of the card's entity, or the state or an
// attribute of another entity. Pure apart from Home Assistant's formatters.

import { parseColor } from "./color";
import { formatPercent } from "./format";
import type {
  HassEntity,
  HomeAssistant,
  NumberSource,
  RingConfig,
  SquareButtonCardConfig,
  TextSource,
  ValueSource,
} from "./types";

const isSource = (value: unknown): value is ValueSource =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The entity a source reads: its own, else the card's. */
const entityOf = (source: ValueSource, cardEntity: string | undefined) =>
  source.entity ?? cardEntity;

/** The raw value of a source, and the state it comes from; undefined when there is none. */
function read(
  hass: HomeAssistant,
  source: ValueSource,
  cardEntity: string | undefined,
): { stateObj: HassEntity; value: unknown } | undefined {
  const id = entityOf(source, cardEntity);
  const stateObj = id === undefined ? undefined : hass.states[id];
  if (!stateObj) return undefined;
  const value =
    source.attribute === undefined ? stateObj.state : stateObj.attributes[source.attribute];
  return value === undefined || value === null ? undefined : { stateObj, value };
}

/**
 * A text as the card shows it. A state or an attribute comes as Home Assistant
 * formats it, in the user's language; one that is not there is "".
 */
export function textOf(
  hass: HomeAssistant,
  source: TextSource,
  cardEntity: string | undefined,
): string {
  if (!isSource(source)) return source;
  const found = read(hass, source, cardEntity);
  if (!found) return "";
  const { stateObj, value } = found;
  if (source.attribute === undefined) return hass.formatEntityState(stateObj);
  if (hass.formatEntityAttributeValue) {
    return hass.formatEntityAttributeValue(stateObj, source.attribute, value);
  }
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean"
    ? String(value)
    : JSON.stringify(value);
}

/**
 * A value as Home Assistant has it, not formatted: a fixed value as it is,
 * undefined when the state or attribute is not there. A source without an
 * attribute reads `whole`: the state, or an attribute such as `entity_picture`.
 */
export function rawOf(
  hass: HomeAssistant,
  source: unknown,
  cardEntity: string | undefined,
  whole?: string,
): unknown {
  if (!isSource(source)) return source;
  const wanted = source.attribute === undefined && whole ? { ...source, attribute: whole } : source;
  return read(hass, wanted, cardEntity)?.value;
}

/** A number, or undefined when the state or attribute is not one. */
export function numberOf(
  hass: HomeAssistant,
  source: NumberSource,
  cardEntity: string | undefined,
): number | undefined {
  if (!isSource(source)) return Number.isFinite(source) ? source : undefined;
  const value = read(hass, source, cardEntity)?.value;
  const number =
    typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return value === "" || !Number.isFinite(number) ? undefined : number;
}

/** A ring as the card draws it. */
export interface RingView {
  /** How far the ring is filled, 0 to 1. */
  fraction: number;
  /** In the middle of the ring; undefined for none. */
  text?: string;
  /** For a screen reader. */
  spoken: string;
  /** A colour of one's own for the ring and its text. */
  color?: string;
}

function formatValue(value: number, language: string | undefined): string {
  const digits = Math.abs(value) < 10 && !Number.isInteger(value) ? 1 : 0;
  try {
    return new Intl.NumberFormat(language, { maximumFractionDigits: digits }).format(value);
  } catch {
    return value.toFixed(digits);
  }
}

/** A ring that shows a percent: what is left of a spool, a battery. */
export function percentRing(percent: number, language: string | undefined): RingView {
  return {
    fraction: percent / 100,
    text: String(percent),
    spoken: formatPercent(percent, language),
  };
}

/**
 * The ring of `ring:`, or undefined while its value or maximum is not a
 * number, or the maximum is not above zero: the card shows its icon then.
 */
export function ringOf(
  hass: HomeAssistant,
  ring: RingConfig,
  cardEntity: string | undefined,
): RingView | undefined {
  const value = numberOf(hass, ring.value, cardEntity);
  const max = ring.max === undefined ? 100 : numberOf(hass, ring.max, cardEntity);
  if (value === undefined || max === undefined || max <= 0) return undefined;
  const own = parseColor(rawOf(hass, ring.color, cardEntity));
  const color = own && { color: own.css ?? own.hex };
  const fraction = Math.min(1, Math.max(0, value / max));
  const percent = Math.round(fraction * 100);
  const text = ring.text ?? "value";
  if (text === "value") {
    const shown = formatValue(value, hass.language);
    return { fraction, text: shown, spoken: shown, ...color };
  }
  const view = { ...percentRing(percent, hass.language), fraction, ...color };
  return text === "percent" ? view : { ...view, text: undefined };
}

/** The entities the texts, the ring and the background of a config read. */
export function sourceEntities(
  config: SquareButtonCardConfig,
  cardEntity: string | undefined,
): string[] {
  const background = typeof config.background === "object" ? config.background : undefined;
  const sources = [
    config.name,
    config.label,
    config.ring?.value,
    config.ring?.max,
    config.ring?.color,
    background && "picture" in background ? background.picture : undefined,
    background && "picture" in background ? background.backdrop : undefined,
    background && "color" in background ? background.color : undefined,
    background && "camera" in background ? { entity: background.camera } : undefined,
  ];
  return sources
    .filter(isSource)
    .map((source) => entityOf(source, cardEntity))
    .filter((id): id is string => id !== undefined && id !== "");
}
