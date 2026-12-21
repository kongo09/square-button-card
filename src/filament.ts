// A spool of 3D printer filament, as the Bambu Lab integration describes an
// AMS slot or the external spool: its colour fills the card, the part left is
// a ring. Pure.

import { domainOf } from "./domain";
import type { HassEntity, SquareButtonCardConfig } from "./types";

/** The colour of text, ring and icon that reads best on the filament. */
export type Ink = "light" | "dark";

export interface Filament {
  /** The card's background: one colour, or a gradient for a filament of several. */
  background: string;
  ink: Ink;
  /**
   * The ink falls short of a contrast of 4.5 to 1 somewhere, as on a gradient
   * from white to black: text and ring get an outline in the other colour.
   */
  halo: boolean;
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

const HEX = /^#?([0-9a-f]{6})([0-9a-f]{2})?$/i;

interface Rgb {
  hex: string;
  r: number;
  g: number;
  b: number;
}

/** A colour as the integration writes it, "#042F56FF" or "042F56"; undefined if transparent. */
function parseColor(value: unknown): Rgb | undefined {
  if (typeof value !== "string") return undefined;
  const match = HEX.exec(value.trim());
  if (!match) return undefined;
  const [, rgb = "", alpha] = match;
  if (alpha?.toLowerCase() === "00") return undefined;
  const channel = (at: number) => parseInt(rgb.slice(at, at + 2), 16);
  return { hex: `#${rgb.toUpperCase()}`, r: channel(0), g: channel(2), b: channel(4) };
}

/** Relative luminance, as WCAG defines it. */
function luminance({ r, g, b }: Rgb): number {
  const linear = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** WCAG's contrast for normal text. One colour always reaches it in black or white. */
const READABLE = 4.5;

/**
 * White or black, whichever has the higher contrast ratio on every one of the
 * colours: on a gradient, the ink has to read on its worst part.
 */
function inkFor(colors: readonly Rgb[]): { ink: Ink; halo: boolean } {
  const lums = colors.map(luminance);
  const white = Math.min(...lums.map((l) => 1.05 / (l + 0.05)));
  const black = Math.min(...lums.map((l) => (l + 0.05) / 0.05));
  return { ink: white >= black ? "light" : "dark", halo: Math.max(white, black) < READABLE };
}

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
 * any card with `show_picture: false`.
 */
export function filamentOf(
  config: SquareButtonCardConfig,
  stateObj: HassEntity | undefined,
): Filament | undefined {
  if (config.show_picture === false || !isFilament(stateObj)) return undefined;
  if (stateObj.state === "unavailable" || stateObj.state === "unknown") return undefined;
  const { attributes } = stateObj;
  if (attributes.empty === true) return undefined;
  const color = parseColor(attributes.color);
  if (!color) return undefined;

  // A filament of several colours lists them all; the card shows them side by side.
  const several = Array.isArray(attributes.cols)
    ? attributes.cols.map(parseColor).filter((c): c is Rgb => c !== undefined)
    : [];
  const colors = several.length >= 2 ? several : [color];
  const background =
    colors.length === 1
      ? color.hex
      : `linear-gradient(135deg, ${colors.map((c) => c.hex).join(", ")})`;

  const name = text(attributes.name);
  const kind = name === undefined ? text(attributes.type) : text(name.replace(BRANDS, ""));
  return {
    background,
    ...inkFor(colors),
    remain: remainOf(attributes),
    kind,
    colorName: text(attributes.color_name),
    inUse: attributes.active === true || attributes.in_extruder === true,
  };
}
