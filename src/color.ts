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
export const THEME_COLORS: ReadonlyMap<string, string> = new Map([
  ["primary", "#009AC7"],
  ["accent", "#FF9800"],
  ["red", "#F44336"],
  ["pink", "#E91E63"],
  ["purple", "#926BC7"],
  ["deep-purple", "#6E41AB"],
  ["indigo", "#3F51B5"],
  ["blue", "#2196F3"],
  ["light-blue", "#03A9F4"],
  ["cyan", "#00BCD4"],
  ["teal", "#009688"],
  ["green", "#4CAF50"],
  ["light-green", "#8BC34A"],
  ["lime", "#CDDC39"],
  ["yellow", "#FFEB3B"],
  ["amber", "#FFC107"],
  ["orange", "#FF9800"],
  ["deep-orange", "#FF6F22"],
  ["brown", "#795548"],
  ["light-grey", "#BDBDBD"],
  ["grey", "#9E9E9E"],
  ["dark-grey", "#606060"],
  ["blue-grey", "#607D8B"],
  ["black", "#000000"],
  ["white", "#FFFFFF"],
]);

/**
 * What the theme makes of a named colour, such as `--cyan-color`'s value.
 * The card reads it from its styles; undefined where it cannot.
 */
export type ThemeColor = (name: string) => string | undefined;

/** One of Home Assistant's named colours, in any case, with its default value. */
function themeEntry(value: unknown): { name: string; fallback: string } | undefined {
  if (typeof value !== "string") return undefined;
  const name = value.trim().toLowerCase();
  const fallback = THEME_COLORS.get(name);
  return fallback === undefined ? undefined : { name, fallback };
}

/** CSS's named colours, as the colour dropdown takes them typed in, such as "magenta". */
const CSS_COLORS = new Map<string, string>(
  `
  aliceblue f0f8ff antiquewhite faebd7 aqua 00ffff aquamarine 7fffd4 azure f0ffff
  beige f5f5dc bisque ffe4c4 black 000000 blanchedalmond ffebcd blue 0000ff
  blueviolet 8a2be2 brown a52a2a burlywood deb887 cadetblue 5f9ea0 chartreuse 7fff00
  chocolate d2691e coral ff7f50 cornflowerblue 6495ed cornsilk fff8dc crimson dc143c
  cyan 00ffff darkblue 00008b darkcyan 008b8b darkgoldenrod b8860b darkgray a9a9a9
  darkgreen 006400 darkgrey a9a9a9 darkkhaki bdb76b darkmagenta 8b008b
  darkolivegreen 556b2f darkorange ff8c00 darkorchid 9932cc darkred 8b0000
  darksalmon e9967a darkseagreen 8fbc8f darkslateblue 483d8b darkslategray 2f4f4f
  darkslategrey 2f4f4f darkturquoise 00ced1 darkviolet 9400d3 deeppink ff1493
  deepskyblue 00bfff dimgray 696969 dimgrey 696969 dodgerblue 1e90ff firebrick b22222
  floralwhite fffaf0 forestgreen 228b22 fuchsia ff00ff gainsboro dcdcdc
  ghostwhite f8f8ff gold ffd700 goldenrod daa520 gray 808080 green 008000
  greenyellow adff2f grey 808080 honeydew f0fff0 hotpink ff69b4 indianred cd5c5c
  indigo 4b0082 ivory fffff0 khaki f0e68c lavender e6e6fa lavenderblush fff0f5
  lawngreen 7cfc00 lemonchiffon fffacd lightblue add8e6 lightcoral f08080
  lightcyan e0ffff lightgoldenrodyellow fafad2 lightgray d3d3d3 lightgreen 90ee90
  lightgrey d3d3d3 lightpink ffb6c1 lightsalmon ffa07a lightseagreen 20b2aa
  lightskyblue 87cefa lightslategray 778899 lightslategrey 778899 lightsteelblue b0c4de
  lightyellow ffffe0 lime 00ff00 limegreen 32cd32 linen faf0e6 magenta ff00ff
  maroon 800000 mediumaquamarine 66cdaa mediumblue 0000cd mediumorchid ba55d3
  mediumpurple 9370db mediumseagreen 3cb371 mediumslateblue 7b68ee
  mediumspringgreen 00fa9a mediumturquoise 48d1cc mediumvioletred c71585
  midnightblue 191970 mintcream f5fffa mistyrose ffe4e1 moccasin ffe4b5
  navajowhite ffdead navy 000080 oldlace fdf5e6 olive 808000 olivedrab 6b8e23
  orange ffa500 orangered ff4500 orchid da70d6 palegoldenrod eee8aa palegreen 98fb98
  paleturquoise afeeee palevioletred db7093 papayawhip ffefd5 peachpuff ffdab9
  peru cd853f pink ffc0cb plum dda0dd powderblue b0e0e6 purple 800080
  rebeccapurple 663399 red ff0000 rosybrown bc8f8f royalblue 4169e1 saddlebrown 8b4513
  salmon fa8072 sandybrown f4a460 seagreen 2e8b57 seashell fff5ee sienna a0522d
  silver c0c0c0 skyblue 87ceeb slateblue 6a5acd slategray 708090 slategrey 708090
  snow fffafa springgreen 00ff7f steelblue 4682b4 tan d2b48c teal 008080
  thistle d8bfd8 tomato ff6347 turquoise 40e0d0 violet ee82ee wheat f5deb3
  white ffffff whitesmoke f5f5f5 yellow ffff00 yellowgreen 9acd32
`
    .trim()
    .split(/\s+/)
    .flatMap((word, index, words) =>
      index % 2 === 0 ? [[word, words[index + 1] ?? ""] as [string, string]] : [],
    ),
);

const HEX = /^#?([0-9a-f]{6})([0-9a-f]{2})?$/i;
const FUNCTION = /^(rgb|hsl)a?\(.*\)$/i;
const NUMBER = /^([-+]?(?:\d+\.?\d*|\.\d+))(%|deg|grad|rad|turn)?$/i;

/** Degrees in one of a hue's units; without a unit, degrees. */
const DEGREES: Readonly<Record<string, number>> = {
  "": 1,
  deg: 1,
  grad: 0.9,
  rad: 180 / Math.PI,
  turn: 360,
};

const hex2 = (n: number) => n.toString(16).padStart(2, "0").toUpperCase();

const isChannel = (n: unknown): n is number =>
  typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 255;

/** An `[r, g, b]` list, as Home Assistant gives a light's `rgb_color`. */
const isRgbList = (value: unknown): value is [number, number, number] =>
  Array.isArray(value) && value.length === 3 && value.every(isChannel);

const rgbOf = (channels: readonly number[]): Rgb => {
  const [r = 0, g = 0, b = 0] = channels.map((c) => Math.round(Math.min(255, Math.max(0, c))));
  return { hex: `#${hex2(r)}${hex2(g)}${hex2(b)}`, r, g, b };
};

interface Unit {
  value: number;
  unit: string;
}

const isThreeOrFour = (numbers: Unit[]): numbers is [Unit, Unit, Unit] | [Unit, Unit, Unit, Unit] =>
  numbers.length === 3 || numbers.length === 4;

/** A number of a colour function with its unit, such as "50%" or "120deg". */
function numberOf(text: string): Unit | undefined {
  const match = NUMBER.exec(text);
  return match ? { value: Number(match[1]), unit: (match[2] ?? "").toLowerCase() } : undefined;
}

/** "rgb(255 0 255)", "rgba(255, 0, 255, 0.5)", "hsl(300, 100%, 50%)", "hsl(120deg 100% 25%)". */
function functionColor(value: string): Rgb | undefined {
  if (!FUNCTION.test(value)) return undefined;
  const parts = value
    .slice(value.indexOf("(") + 1, -1)
    .split(/[\s,/]+/)
    .filter(Boolean);
  const numbers = parts.map(numberOf).filter((n) => n !== undefined);
  if (numbers.length < parts.length || !isThreeOrFour(numbers)) return undefined;
  const [first, second, third, alpha] = numbers;
  if (alpha && (alpha.unit === "%" ? alpha.value / 100 : alpha.value) <= 0) return undefined;
  if (value.slice(0, 3).toLowerCase() === "rgb") {
    return rgbOf(
      [first, second, third].map((n) => (n.unit === "%" ? (n.value * 255) / 100 : n.value)),
    );
  }
  const degrees = DEGREES[first.unit];
  if (degrees === undefined) return undefined;
  const hue = (((first.value * degrees) % 360) + 360) % 360;
  // Saturation and lightness in percent, with or without the sign.
  const fraction = (n: { value: number }) => Math.min(1, Math.max(0, n.value / 100));
  const s = fraction(second);
  const l = fraction(third);
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + hue / 30) % 12;
    return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return rgbOf([f(0), f(8), f(4)]);
}

/**
 * A colour: "#042F56", "#042F56FF" or "042F56" as the Bambu Lab integration
 * writes it, "#4AF" or "#4AF8", `[r, g, b]`, one of Home Assistant's named
 * colours such as "cyan", or any other colour CSS knows: a name such as
 * "magenta", rgb() or hsl(). Undefined for anything else, and for a colour
 * that is fully transparent. A name of Home Assistant's comes first, as on the
 * tile card: it fills the card as the theme has it, and its ink comes from the
 * theme's value where `theme` reads one, else from the default theme.
 */
export function parseColor(value: unknown, theme?: ThemeColor): Rgb | undefined {
  const entry = themeEntry(value);
  if (entry !== undefined) {
    const { name, fallback } = entry;
    const rgb = parseColor(theme?.(name)) ?? parseColor(fallback);
    return rgb && { ...rgb, css: `var(--${name}-color, ${fallback})` };
  }
  if (isRgbList(value)) return rgbOf(value);
  if (typeof value !== "string") return undefined;
  const text = value.trim();
  const named = CSS_COLORS.get(text.toLowerCase());
  if (named !== undefined) return parseColor(named);
  // "#4AF" is "#44AAFF", "#4AF8" is "#44AAFF88".
  const long = text.replace(
    /^#([0-9a-f])([0-9a-f])([0-9a-f])([0-9a-f])?$/i,
    (_: string, r: string, g: string, b: string, a: string | undefined) =>
      `#${r}${r}${g}${g}${b}${b}${a ?? ""}${a ?? ""}`,
  );
  const match = HEX.exec(long);
  if (!match) return functionColor(text);
  const [, rgb = "", alpha] = match;
  if (alpha?.toLowerCase() === "00") return undefined;
  const channel = (at: number) => parseInt(rgb.slice(at, at + 2), 16);
  return rgbOf([channel(0), channel(2), channel(4)]);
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
