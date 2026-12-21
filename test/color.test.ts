// A colour that fills the card, and the ink that reads on it.

import { describe, expect, it } from "vitest";
import { paintOf, parseColor } from "../src/color";

describe("parseColor", () => {
  it.each([
    ["#042F56", "#042F56"],
    ["#042f56ff", "#042F56"],
    ["042F56", "#042F56"],
    [" #4af ", "#44AAFF"],
    [[30, 136, 229], "#1E88E5"],
    [[29.6, 136.2, 229], "#1E88E5"],
  ])("%j is %s", (value, hex) => {
    expect(parseColor(value)?.hex).toBe(hex);
  });

  it.each<[unknown, string]>([
    ["#042F5600", "transparent"],
    ["blue", "a name"],
    ["#12345", "five digits"],
    [[30, 136], "two channels"],
    [[30, 136, 300], "a channel above 255"],
    [[30, 136, Number.NaN], "a channel that is no number"],
    [undefined, "nothing"],
    [42, "a number"],
  ])("%j is no colour: %s", (value) => {
    expect(parseColor(value)).toBeUndefined();
  });
});

describe("paintOf", () => {
  it("one colour fills the card, in the ink that reads on it", () => {
    expect(paintOf("#042F56")).toEqual({ background: "#042F56", ink: "light", halo: false });
    expect(paintOf([255, 255, 255])).toEqual({ background: "#FFFFFF", ink: "dark", halo: false });
  });

  it("several colours lie side by side; one that cannot be read is left out", () => {
    expect(paintOf(["#FFFFFF", [244, 238, 42], "nope"])).toEqual({
      background: "linear-gradient(135deg, #FFFFFF, #F4EE2A)",
      ink: "dark",
      halo: false,
    });
    expect(paintOf(["#FFFFFF", "#1A1A1A"])?.halo).toBe(true);
    expect(paintOf(["nope", "#042F56"])?.background).toBe("#042F56");
  });

  it("nothing to read: no paint", () => {
    expect(paintOf("nope")).toBeUndefined();
    expect(paintOf([])).toBeUndefined();
    expect(paintOf(undefined)).toBeUndefined();
  });
});
