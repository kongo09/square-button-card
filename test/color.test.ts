// A colour that fills the card, and the ink that reads on it.

import { describe, expect, it } from "vitest";
import { paintOf, parseColor, THEME_COLORS } from "../src/color";

describe("parseColor", () => {
  it.each([
    ["#042F56", "#042F56"],
    ["#042f56ff", "#042F56"],
    ["042F56", "#042F56"],
    [" #4af ", "#44AAFF"],
    [[30, 136, 229], "#1E88E5"],
    [[29.6, 136.2, 229], "#1E88E5"],
    ["#F008", "#FF0000"],
    // Any other colour CSS knows, as Chrome reads it.
    ["magenta", "#FF00FF"],
    [" RebeccaPurple ", "#663399"],
    ["navy", "#000080"],
    ["rgb(255 0 255 / 50%)", "#FF00FF"],
    ["rgba(255, 0, 255, 0.5)", "#FF00FF"],
    ["rgb(100%, 0%, 50%)", "#FF0080"],
    ["hsl(300, 100%, 50%)", "#FF00FF"],
    ["hsl(120deg 100% 25%)", "#008000"],
    ["hsla(0.5turn, 50%, 40%, 0.8)", "#339999"],
    ["hsl(210 60% 70%)", "#85B3E0"],
    ["hsl(-60, 100%, 50%)", "#FF00FF"],
    ["hsl(200grad 100% 50%)", "#00FFFF"],
    ["hsl(3.14159265rad 100% 50%)", "#00FFFF"],
  ])("%j is %s", (value, hex) => {
    expect(parseColor(value)?.hex).toBe(hex);
  });

  it.each<[unknown, string]>([
    ["#042F5600", "transparent"],
    ["bluish", "a name CSS does not know"],
    ["transparent", "transparent"],
    ["#F0F0", "transparent, in four digits"],
    ["rgba(255, 0, 255, 0)", "transparent, as rgba()"],
    ["hsl(300 100% 50% / 0%)", "transparent, as hsl()"],
    ["rgb(1, 2)", "two channels"],
    ["rgb(1, 2, 3, 4, 5)", "five numbers"],
    ["rgb(a, b, c)", "no numbers"],
    ["hsl(10%, 50%, 50%)", "a hue in percent"],
    ["lab(50% 40 59)", "a colour function the card does not read"],
    ["constructor", "a name of the object"],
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

describe("Home Assistant's named colours", () => {
  it("fill the card as the theme has them, with the default theme's ink", () => {
    expect(parseColor("cyan")).toEqual({
      hex: "#00BCD4",
      r: 0,
      g: 188,
      b: 212,
      css: "var(--cyan-color, #00BCD4)",
    });
    expect(paintOf("cyan")).toEqual({
      background: "var(--cyan-color, #00BCD4)",
      ink: "dark",
      halo: false,
    });
    expect(paintOf("deep-purple")?.ink).toBe("light");
  });

  it("come before CSS's colours of the same name, in any case, as on the tile card", () => {
    expect(parseColor("red")?.hex).toBe("#F44336");
    expect(parseColor(" Cyan ")?.css).toBe("var(--cyan-color, #00BCD4)");
    // Any other colour fills the card as it is.
    expect(paintOf("magenta")?.background).toBe("#FF00FF");
  });

  it("all 25 of them, as the tile card offers them", () => {
    expect(THEME_COLORS.size).toBe(25);
    for (const [name, value] of THEME_COLORS) {
      expect(parseColor(name)?.css).toBe(`var(--${name}-color, ${value})`);
    }
  });

  it("the ink follows the theme's value, as hex or rgb()", () => {
    const theme = (values: Record<string, string>) => (name: string) => values[name];
    // A theme with a dark primary: white reads on it, not black as on the default.
    expect(paintOf("primary")?.ink).toBe("dark");
    expect(paintOf("primary", theme({ primary: " #1A237E " }))?.ink).toBe("light");
    expect(paintOf("primary", theme({ primary: "rgb(26, 35, 126)" }))?.ink).toBe("light");
    expect(paintOf("primary", theme({ primary: "rgba(26 35 126 / 0.9)" }))?.ink).toBe("light");
    expect(paintOf("primary", theme({ primary: "hsl(235 66% 30%)" }))?.ink).toBe("light");
    // Still the theme's colour that fills the card.
    expect(paintOf("primary", theme({ primary: "#1A237E" }))?.background).toBe(
      "var(--primary-color, #009AC7)",
    );
  });

  it("a theme value that cannot be read: the default's ink", () => {
    for (const value of ["", "lab(29% 39 -20)", "var(--x)", "rgb(1, 2)"]) {
      expect(paintOf("primary", () => value)?.ink).toBe("dark");
    }
    expect(paintOf("primary", () => undefined)?.ink).toBe("dark");
  });

  it("in a gradient, next to other colours", () => {
    expect(paintOf(["teal", "#FFFFFF"])?.background).toBe(
      "linear-gradient(135deg, var(--teal-color, #009688), #FFFFFF)",
    );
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
