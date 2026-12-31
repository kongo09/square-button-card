// The backdrop the card picks behind a picture with transparent parts.

import { afterEach, describe, expect, it, vi } from "vitest";
import { backdropFor, brightnessOf, readPixels } from "../src/backdrop";

/** Pixels as a canvas gives them: red, green, blue and opacity in a row. */
const pixels = (...list: [number, number, number, number][]) => Uint8ClampedArray.from(list.flat());

const CLEAR: [number, number, number, number] = [0, 0, 0, 0];

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the brightness of a picture", () => {
  it("weighs red, green and blue as the eye does", () => {
    expect(brightnessOf(pixels([255, 0, 0, 255]))).toBeCloseTo(76.2, 1);
    expect(brightnessOf(pixels([0, 255, 0, 255]))).toBeCloseTo(149.7, 1);
    expect(brightnessOf(pixels([0, 0, 255, 255]))).toBeCloseTo(29.1, 1);
  });

  it("leaves out what is mostly transparent", () => {
    expect(brightnessOf(pixels([200, 200, 200, 255], CLEAR, [0, 0, 0, 127]))).toBeCloseTo(200);
    expect(brightnessOf(pixels([200, 200, 200, 255], [100, 100, 100, 128]))).toBeCloseTo(150);
    expect(brightnessOf(pixels(CLEAR, CLEAR))).toBeUndefined();
  });
});

describe("the backdrop", () => {
  it("is light behind a dark picture, dark behind a light one", () => {
    const light = { background: "#E0E0E0", ink: "dark" };
    const dark = { background: "#1C1C1C", ink: "light" };
    expect(backdropFor(pixels([20, 20, 20, 255], CLEAR))).toMatchObject(light);
    expect(backdropFor(pixels([240, 240, 240, 255], CLEAR))).toMatchObject(dark);
    // The threshold, 150, still counts as dark.
    expect(backdropFor(pixels([150, 150, 150, 255]))).toMatchObject(light);
    expect(backdropFor(pixels([151, 151, 151, 255]))).toMatchObject(dark);
  });

  it("is none for a picture that is transparent all over", () => {
    expect(backdropFor(pixels(CLEAR, CLEAR))).toBeUndefined();
  });
});

describe("reading a picture", () => {
  it("draws all of it to a small canvas", () => {
    const data = pixels([1, 2, 3, 255]);
    const context = { drawImage: vi.fn(), getImageData: vi.fn(() => ({ data })) };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as never);
    const img = document.createElement("img");
    expect(readPixels(img)).toBe(data);
    expect(context.drawImage).toHaveBeenCalledWith(img, 0, 0, 128, 128);
    expect(context.getImageData).toHaveBeenCalledWith(0, 0, 128, 128);
  });

  it("throws without a canvas", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    expect(() => readPixels(document.createElement("img"))).toThrow("no canvas");
  });
});
