// A colour that fills the card, and the black or white that reads on it: a
// spool's filament, a light's colour, a colour of one's own. Pure.

/** The colour of text, ring and icon that reads best on the card's colour. */
export type Ink = "light" | "dark";

/** A card filled with colour. */
export interface Paint {
  /** The card's background: one colour, or a gradient for several. */
  background: string;
  ink: Ink;
  /**
   * The ink falls short of a contrast of 4.5 to 1 somewhere, as on a gradient
   * from white to black: text and ring get an outline in the other colour.
   */
  halo: boolean;
}

export interface Rgb {
  hex: string;
  r: number;
  g: number;
  b: number;
  /** What fills the card, where it is not `hex`: a colour of the theme. */
  css?: string;
}

/**
 * Home Assistant's named colours, as the tile card offers them, with the
 * values of its default theme. A theme may change them.
 */
export const THEME_COLORS: Readonly<Record<string, string>> = {
  primary: "#009AC7",
  accent: "#FF9800",
  red: "#F44336",
  pink: "#E91E63",
  purple: "#926BC7",
  "deep-purple": "#6E41AB",
  indigo: "#3F51B5",
  blue: "#2196F3",
  "light-blue": "#03A9F4",
  cyan: "#00BCD4",
  teal: "#009688",
  green: "#4CAF50",
  "light-green": "#8BC34A",
  lime: "#CDDC39",
  yellow: "#FFEB3B",
  amber: "#FFC107",
  orange: "#FF9800",
  "deep-orange": "#FF6F22",
  brown: "#795548",
  "light-grey": "#BDBDBD",
  grey: "#9E9E9E",
  "dark-grey": "#606060",
  "blue-grey": "#607D8B",
  black: "#000000",
  white: "#FFFFFF",
};

/**
 * What the theme makes of a named colour, such as `--cyan-color`'s value.
 * The card reads it from its styles; undefined where it cannot.
 */
export type ThemeColor = (name: string) => string | undefined;

export const isThemeColor = (value: unknown): value is string =>
  typeof value === "string" && Object.hasOwn(THEME_COLORS, value);

const RGB_FUNCTION =
  /^rgba?\(\s*(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)\s*(?:[,/][^)]*)?\)$/i;

const HEX = /^#?([0-9a-f]{6})([0-9a-f]{2})?$/i;

const hex2 = (n: number) => n.toString(16).padStart(2, "0").toUpperCase();

const isChannel = (n: unknown): n is number =>
  typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 255;

/** An `[r, g, b]` list, as Home Assistant gives a light's `rgb_color`. */
const isRgbList = (value: unknown): value is [number, number, number] =>
  Array.isArray(value) && value.length === 3 && value.every(isChannel);

/**
 * A colour: "#042F56", "#042F56FF" or "042F56" as the Bambu Lab integration
 * writes it, "#4AF", `[r, g, b]`, or one of Home Assistant's named colours
 * such as "cyan". Undefined for anything else, and for a colour that is fully
 * transparent. A named colour fills the card as the theme has it; its ink
 * comes from the theme's value where `theme` reads one, else from the default.
 */
export function parseColor(value: unknown, theme?: ThemeColor): Rgb | undefined {
  if (isThemeColor(value)) {
    const fallback = THEME_COLORS[value] ?? "";
    const own = theme?.(value)?.trim() ?? "";
    const rgb = parseColor(own.startsWith("rgb") ? rgbFunction(own) : own) ?? parseColor(fallback);
    return rgb && { ...rgb, css: `var(--${value}-color, ${fallback})` };
  }
  if (isRgbList(value)) {
    const [r, g, b] = value.map(Math.round) as [number, number, number];
    return { hex: `#${hex2(r)}${hex2(g)}${hex2(b)}`, r, g, b };
  }
  if (typeof value !== "string") return undefined;
  // "#4AF" is "#44AAFF".
  const long = value.trim().replace(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/i, "#$1$1$2$2$3$3");
  const match = HEX.exec(long);
  if (!match) return undefined;
  const [, rgb = "", alpha] = match;
  if (alpha?.toLowerCase() === "00") return undefined;
  const channel = (at: number) => parseInt(rgb.slice(at, at + 2), 16);
  return { hex: `#${rgb.toUpperCase()}`, r: channel(0), g: channel(2), b: channel(4) };
}

/** `[r, g, b]` from "rgb(3, 169, 244)", as a theme may write a colour. */
function rgbFunction(value: string): number[] | undefined {
  const match = RGB_FUNCTION.exec(value);
  return match ? match.slice(1, 4).map(Number) : undefined;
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

/** One colour fills the card; several lie side by side in a gradient. */
export function paintFrom(colors: readonly [Rgb, ...Rgb[]]): Paint {
  const background =
    colors.length === 1
      ? (colors[0].css ?? colors[0].hex)
      : `linear-gradient(135deg, ${colors.map((c) => c.css ?? c.hex).join(", ")})`;
  return { background, ...inkFor(colors) };
}

/**
 * The paint for a value: one colour, or a list of them for a gradient.
 * Undefined when no colour in it can be read.
 */
export function paintOf(value: unknown, theme?: ThemeColor): Paint | undefined {
  const list = Array.isArray(value) && !isRgbList(value) ? (value as unknown[]) : [value];
  const colors = list
    .map((item) => parseColor(item, theme))
    .filter((c): c is Rgb => c !== undefined);
  const [first, ...rest] = colors;
  return first === undefined ? undefined : paintFrom([first, ...rest]);
}
