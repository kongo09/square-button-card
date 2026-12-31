// Texts and numbers from Home Assistant, and the ring they fill.

import { describe, expect, it } from "vitest";
import type { HomeAssistant, SquareButtonCardConfig } from "../src/types";
import { numberOf, percentRing, rawOf, ringOf, sourceEntities, textOf } from "../src/values";
import { card, entity, makeHass, SPOOL } from "./fixtures";

const SPOOLMAN = entity("sensor.spoolman_spool_3", "750.5", {
  friendly_name: "Spool 3",
  filament_name: "Galaxy Black",
  remaining_weight: 750.5,
  initial_weight: "1000",
  empty_text: "",
  colors: ["#000000", "#333333"],
  nothing: null,
});
const BATTERY = entity("sensor.phone_battery", "42", { friendly_name: "Phone battery" });
const hass = makeHass([SPOOLMAN, BATTERY, SPOOL]);
const id = SPOOLMAN.entity_id;

describe("textOf", () => {
  it("a fixed text stays as it is", () => {
    expect(textOf(hass, "Sofa", id)).toBe("Sofa");
  });

  it("an attribute of the card's entity, or the state of another", () => {
    expect(textOf(hass, { attribute: "filament_name" }, id)).toBe("Galaxy Black");
    expect(textOf(hass, { entity: "sensor.phone_battery" }, id)).toBe("42");
    expect(textOf(hass, { entity: SPOOL.entity_id, attribute: "color_name" }, id)).toBe(
      "Dark Blue",
    );
  });

  it("as Home Assistant formats the attribute, when it can", () => {
    const formatting: HomeAssistant = {
      ...hass,
      formatEntityAttributeValue: (_s, attribute, value) => `${attribute}=${String(value)}`,
    };
    expect(textOf(formatting, { attribute: "remaining_weight" }, id)).toBe(
      "remaining_weight=750.5",
    );
  });

  it("a list, without Home Assistant's formatter, as JSON", () => {
    expect(textOf(hass, { attribute: "colors" }, id)).toBe('["#000000","#333333"]');
  });

  it("nothing there: empty", () => {
    expect(textOf(hass, { attribute: "nothing" }, id)).toBe("");
    expect(textOf(hass, { attribute: "absent" }, id)).toBe("");
    expect(textOf(hass, { entity: "sensor.gone" }, id)).toBe("");
    expect(textOf(hass, { attribute: "x" }, undefined)).toBe("");
  });
});

describe("numberOf", () => {
  it("a number, a number as text, a state", () => {
    expect(numberOf(hass, 7, id)).toBe(7);
    expect(numberOf(hass, { attribute: "remaining_weight" }, id)).toBe(750.5);
    expect(numberOf(hass, { attribute: "initial_weight" }, id)).toBe(1000);
    expect(numberOf(hass, { entity: "sensor.phone_battery" }, id)).toBe(42);
  });

  it("no number: undefined", () => {
    expect(numberOf(hass, Number.NaN, id)).toBeUndefined();
    expect(numberOf(hass, { attribute: "filament_name" }, id)).toBeUndefined();
    expect(numberOf(hass, { attribute: "empty_text" }, id)).toBeUndefined();
    expect(numberOf(hass, { attribute: "colors" }, id)).toBeUndefined();
    expect(numberOf(hass, { attribute: "absent" }, id)).toBeUndefined();
  });
});

describe("ringOf", () => {
  it("the value of 100 by default, with the value in the middle", () => {
    expect(ringOf(hass, { value: { entity: "sensor.phone_battery" } }, id)).toEqual({
      fraction: 0.42,
      text: "42",
      spoken: "42",
    });
  });

  it("of a maximum from an attribute; small values keep a decimal", () => {
    const weight = ringOf(
      hass,
      { value: { attribute: "remaining_weight" }, max: { attribute: "initial_weight" } },
      id,
    );
    expect(weight).toEqual({ fraction: 0.7505, text: "751", spoken: "751" });
    expect(ringOf(hass, { value: 3.75, max: 5 }, id)?.text).toBe("3.8");
  });

  it("as a percent, or without text", () => {
    const ring = { value: { attribute: "remaining_weight" }, max: 1000 };
    expect(ringOf(hass, { ...ring, text: "percent" }, id)).toEqual({
      fraction: 0.7505,
      text: "75",
      spoken: "75%",
    });
    expect(ringOf(hass, { ...ring, text: "none" }, id)).toEqual({
      fraction: 0.7505,
      text: undefined,
      spoken: "75%",
    });
  });

  it("in a colour of its own", () => {
    const color = (value: string | number[] | { attribute: string }) =>
      ringOf(hass, { value: 5, color: value }, id)?.color;
    expect(color("grey")).toBe("var(--grey-color, #9E9E9E)");
    expect(color([30, 136, 229])).toBe("#1E88E5");
    expect(color({ attribute: "colors" })).toBeUndefined();
    expect(color({ attribute: "missing" })).toBeUndefined();
    const spool = entity(id, "750", { hex: "2B2D42" });
    expect(ringOf(makeHass([spool]), { value: 5, color: { attribute: "hex" } }, id)?.color).toBe(
      "#2B2D42",
    );
    expect(ringOf(hass, { value: 5, color: "grey", text: "percent" }, id)?.color).toBeDefined();
  });

  it("stays between empty and full", () => {
    expect(ringOf(hass, { value: 140 }, id)?.fraction).toBe(1);
    expect(ringOf(hass, { value: -5 }, id)?.fraction).toBe(0);
  });

  it("no ring without a number, or with a maximum not above zero", () => {
    expect(ringOf(hass, { value: { attribute: "filament_name" } }, id)).toBeUndefined();
    expect(ringOf(hass, { value: 5, max: 0 }, id)).toBeUndefined();
    expect(ringOf(hass, { value: 5, max: { attribute: "absent" } }, id)).toBeUndefined();
  });

  it("formats in the user's language", () => {
    const de = makeHass([SPOOLMAN], "de");
    expect(ringOf(de, { value: 1.25, max: 2 }, id)?.text).toBe("1,3");
    expect(ringOf({ ...de, language: "not a language!" }, { value: 1.25, max: 2 }, id)?.text).toBe(
      "1.3",
    );
  });

  it("a percent ring, as a spool's", () => {
    expect(percentRing(68, "en")).toEqual({ fraction: 0.68, text: "68", spoken: "68%" });
  });
});

describe("rawOf", () => {
  const hass = makeHass([SPOOLMAN, entity("image.door", "x", { entity_picture: "/door.jpg" })]);

  it("a value as Home Assistant has it, not formatted", () => {
    expect(rawOf(hass, { attribute: "colors" }, id)).toEqual(["#000000", "#333333"]);
    expect(rawOf(hass, { attribute: "remaining_weight" }, id)).toBe(750.5);
    expect(rawOf(hass, { entity: id }, undefined)).toBe("750.5");
    expect(rawOf(hass, { attribute: "missing" }, id)).toBeUndefined();
  });

  it("a fixed value as it is", () => {
    expect(rawOf(hass, "#FFF", id)).toBe("#FFF");
    expect(rawOf(hass, [1, 2, 3], id)).toEqual([1, 2, 3]);
  });

  it("a source without an attribute reads the one asked for", () => {
    expect(rawOf(hass, { entity: "image.door" }, id, "entity_picture")).toBe("/door.jpg");
    expect(rawOf(hass, { entity: "image.door", attribute: "nope" }, id, "entity_picture")).toBe(
      undefined,
    );
  });
});

describe("sourceEntities", () => {
  it("the entities of the texts and of the ring", () => {
    expect(
      sourceEntities(
        card({
          name: { attribute: "filament_name" },
          label: { entity: "sensor.printer_state" },
          ring: {
            value: { entity: "sensor.phone_battery" },
            max: 100,
            color: { entity: "input_text.color" },
          },
        }),
        id,
      ),
    ).toEqual([id, "sensor.printer_state", "sensor.phone_battery", "input_text.color"]);
    expect(sourceEntities(card({ name: "Fixed", label: { attribute: "x" } }), undefined)).toEqual(
      [],
    );
  });

  it("the entities of the background", () => {
    const of = (background: SquareButtonCardConfig["background"]) =>
      sourceEntities(card({ background }), "light.desk");
    expect(of({ color: { attribute: "rgb_color" } })).toEqual(["light.desk"]);
    expect(of({ color: [1, 2, 3] })).toEqual([]);
    expect(of({ picture: { entity: "image.door" } })).toEqual(["image.door"]);
    expect(of({ picture: "/local/a.jpg" })).toEqual([]);
    expect(of({ picture: "/a.png", backdrop: "auto" })).toEqual([]);
    expect(
      of({ picture: { entity: "image.door" }, backdrop: { entity: "input_text.color" } }),
    ).toEqual(["image.door", "input_text.color"]);
    expect(of({ camera: "camera.porch" })).toEqual(["camera.porch"]);
    expect(of("none")).toEqual([]);
  });
});
