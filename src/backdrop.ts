// The backdrop behind a picture with transparent parts: a colour of one's own,
// or a light or dark one that stands out from the picture. Pure apart from
// `readPixels`, which draws the loaded picture to a canvas of its own.

import { paintOf, type Paint } from "./color";

/** `backdrop: auto`: the card picks it once it has seen the picture. */
export const AUTO = "auto";

/** What lies behind a picture: a colour, or one still to be picked. */
export type Backdrop = Paint | typeof AUTO;

/** Behind a dark picture, and behind a light one. */
const LIGHT = paintOf("#E0E0E0");
const DARK = paintOf("#1C1C1C");

/** A picture brighter than this, of 255, is a light one. */
const BRIGHT = 150;

/** A pixel less opaque than this, of 255, is mostly transparent and does not count. */
const OPAQUE = 128;

/** The picture is read at this width and height, in pixels: enough for an average. */
const SIZE = 128;

/**
 * The average brightness of a picture's pixels, 0 to 255, from the red, green,
 * blue and opacity of each. Undefined when they are all (mostly) transparent.
 */
export function brightnessOf(pixels: ArrayLike<number>): number | undefined {
  let sum = 0;
  let count = 0;
  for (let at = 0; at + 3 < pixels.length; at += 4) {
    const [r = 0, g = 0, b = 0, alpha = 0] = [0, 1, 2, 3].map((n) => pixels[at + n]);
    if (alpha < OPAQUE) continue;
    sum += 0.299 * r + 0.587 * g + 0.114 * b;
    count += 1;
  }
  return count === 0 ? undefined : sum / count;
}

/**
 * The backdrop a picture stands out from: light behind a dark one, dark behind
 * a light one. Undefined for a picture without a pixel to see.
 */
export function backdropFor(pixels: ArrayLike<number>): Paint | undefined {
  const brightness = brightnessOf(pixels);
  if (brightness === undefined) return undefined;
  return brightness > BRIGHT ? DARK : LIGHT;
}

/**
 * The pixels of a picture that has loaded. Throws where the browser does not
 * let the page read them, as for a picture from another site.
 */
export function readPixels(img: HTMLImageElement): ArrayLike<number> {
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("no canvas");
  context.drawImage(img, 0, 0, SIZE, SIZE);
  return context.getImageData(0, 0, SIZE, SIZE).data;
}
