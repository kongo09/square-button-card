// A spool of 3D printer filament, as the Bambu Lab integration describes an
// AMS slot or the external spool: its colour fills the card, the part left is
// a ring. Pure.

import { paintFrom, parseColor, type Paint, type Rgb } from "./color";
import { pictureOff } from "./cover";
import { domainOf } from "./domain";
import type { HassEntity, SquareButtonCardConfig } from "./types";

export interface Filament {
  /** The filament's colour, or its colours side by side, and the ink that reads on them. */
  paint: Paint;
  /** Percent left, 0 to 100; undefined while the AMS does not know. */
  remain?: number;
  /** The kind of filament without its brand, such as "PLA Matte". */
  kind?: string;
  /** The name of its colour, such as "Dark Blue". */
  colorName?: string;
  /** The printer feeds from this spool now: its ring blinks slowly. */
  inUse: boolean;
}

/** Brands the integration puts before the kind: "Bambu PLA Matte", "Generic PETG". */
const BRANDS = /^(?:Bambu|Generic)\s+/i;

const text = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;

function remainOf(attributes: Record<string, unknown>): number | undefined {
  const { remain } = attributes;
  if (attributes.remain_enabled === false || typeof remain !== "number") return undefined;
  if (!Number.isFinite(remain) || remain < 0) return undefined;
  return Math.min(100, Math.round(remain));
}

/** Whether a state is the integration's spool: a sensor with a colour, a part left and an id. */
export function isFilament(stateObj: HassEntity | undefined): stateObj is HassEntity {
  if (!stateObj || domainOf(stateObj.entity_id) !== "sensor") return false;
  const { attributes } = stateObj;
  return (
    typeof attributes.color === "string" &&
    "remain" in attributes &&
    (attributes.tray_uuid !== undefined || attributes.filament_id !== undefined)
  );
}

/**
 * The filament on the card, or undefined for the usual card: an empty slot, a
 * colour that is transparent or unreadable, a sensor that is unavailable, and
 * a card with `background: none` (or `show_picture: false`). Another
 * background keeps the spool, only its colour gives way.
 */
export function filamentOf(
  config: SquareButtonCardConfig,
  stateObj: HassEntity | undefined,
): Filament | undefined {
  if (pictureOff(config) || !isFilament(stateObj)) return undefined;
  if (stateObj.state === "unavailable" || stateObj.state === "unknown") return undefined;
  const { attributes } = stateObj;
  if (attributes.empty === true) return undefined;
  const color = parseColor(attributes.color);
  if (!color) return undefined;

  // A filament of several colours lists them all; the card shows them side by side.
  const several = Array.isArray(attributes.cols)
    ? attributes.cols.map((c) => parseColor(c)).filter((c): c is Rgb => c !== undefined)
    : [];
  const [first, second, ...rest] = several;

  const name = text(attributes.name);
  const kind = name === undefined ? text(attributes.type) : text(name.replace(BRANDS, ""));
  return {
    paint: first && second ? paintFrom([first, second, ...rest]) : paintFrom([color]),
    remain: remainOf(attributes),
    kind,
    colorName: text(attributes.color_name),
    inUse: attributes.active === true || attributes.in_extruder === true,
  };
}
