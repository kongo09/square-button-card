// A spool of filament: its colour on the card, the ink that reads on it, the part left.

import { describe, expect, it } from "vitest";
import { filamentOf, isFilament } from "../src/filament";
import { card, entity, SOFA_ON, SPOOL } from "./fixtures";

const spool = (attributes: Record<string, unknown>, state = SPOOL.state) =>
  entity(SPOOL.entity_id, state, { ...SPOOL.attributes, ...attributes });

describe("a spool", () => {
  it("dark blue: the colour fills the card, in white ink, with the part left", () => {
    expect(filamentOf(card({}), SPOOL)).toEqual({
      paint: { background: "#042F56", ink: "light", halo: false },
      remain: 68,
      kind: "PLA Matte",
      colorName: "Dark Blue",
      inUse: false,
    });
  });

  it.each([
    ["active", { active: true }],
    ["in the extruder", { in_extruder: true }],
  ])("%s: in use", (_, attributes) => {
    expect(filamentOf(card({}), spool(attributes))?.inUse).toBe(true);
  });

  it.each([
    ["#FFFFFFFF", "dark"],
    ["#000000FF", "light"],
    // A mid grey: black reads better on it than white (6.4 to 3.3).
    ["#8E9089FF", "dark"],
    ["#C12E1FFF", "light"],
    ["#F4EE2AFF", "dark"],
    ["00AE42", "dark"],
  ])("%s: %s ink, whichever contrasts more, and no halo", (color, ink) => {
    expect(filamentOf(card({}), spool({ color }))?.paint).toMatchObject({ ink, halo: false });
  });

  it("a colour without the hash and without alpha is read as well", () => {
    expect(filamentOf(card({}), spool({ color: "8e9089" }))?.paint.background).toBe("#8E9089");
  });

  it("several colours: a gradient, and an ink that reads on each of them", () => {
    const sunny = spool({ cols: ["#FFFFFFFF", "F4EE2AFF", "not a colour"] });
    expect(filamentOf(card({}), sunny)?.paint).toMatchObject({
      background: "linear-gradient(135deg, #FFFFFF, #F4EE2A)",
      ink: "dark",
      halo: false,
    });
    // From white to black no ink reads everywhere: it gets a halo.
    const panda = spool({ cols: ["#FFFFFFFF", "#1A1A1AFF"] });
    expect(filamentOf(card({}), panda)?.paint).toMatchObject({ ink: "dark", halo: true });
    // A single colour in the list is the colour of the card.
    expect(filamentOf(card({}), spool({ cols: ["#FF0000FF"] }))?.paint.background).toBe("#042F56");
  });

  it.each([
    ["the AMS does not know", { remain_enabled: false }],
    ["below zero", { remain: -1 }],
    ["no number", { remain: "68" }],
    ["not finite", { remain: Number.NaN }],
  ])("the part left is unknown when %s", (_, attributes) => {
    expect(filamentOf(card({}), spool(attributes))?.remain).toBeUndefined();
  });

  it("the part left is rounded and at most 100", () => {
    expect(filamentOf(card({}), spool({ remain: 120 }))?.remain).toBe(100);
    expect(filamentOf(card({}), spool({ remain: 41.6 }))?.remain).toBe(42);
  });

  it("the kind loses its brand, or is the type without a name", () => {
    expect(filamentOf(card({}), spool({ name: "Generic PETG" }))?.kind).toBe("PETG");
    expect(filamentOf(card({}), spool({ name: "Overture PLA" }))?.kind).toBe("Overture PLA");
    expect(filamentOf(card({}), spool({ name: undefined }))?.kind).toBe("PLA");
    expect(filamentOf(card({}), spool({ name: "", type: "" }))?.kind).toBeUndefined();
    expect(filamentOf(card({}), spool({ color_name: " " }))?.colorName).toBeUndefined();
  });

  it.each([
    ["an empty slot", spool({ empty: true })],
    ["a transparent colour", spool({ color: "#00000000" })],
    ["an unreadable colour", spool({ color: "dark blue" })],
    ["an unavailable sensor", spool({}, "unavailable")],
    ["an unknown sensor", spool({}, "unknown")],
  ])("%s: the usual card", (_, stateObj) => {
    expect(filamentOf(card({}), stateObj)).toBeUndefined();
  });

  it("show_picture: false keeps the usual card", () => {
    expect(filamentOf(card({ show_picture: false }), SPOOL)).toBeUndefined();
  });
});

describe("what counts as a spool", () => {
  it("a sensor with a colour, a part left and the id of a tray or a filament", () => {
    expect(isFilament(SPOOL)).toBe(true);
    expect(isFilament(spool({ tray_uuid: undefined }))).toBe(true);
    expect(isFilament(spool({ filament_id: undefined }))).toBe(true);
    expect(isFilament(spool({ tray_uuid: undefined, filament_id: undefined }))).toBe(false);
  });

  it("not a light with a colour, nor a sensor without one", () => {
    expect(isFilament(SOFA_ON)).toBe(false);
    expect(isFilament(entity("light.strip", "on", SPOOL.attributes))).toBe(false);
    expect(isFilament(spool({ color: undefined }))).toBe(false);
    expect(isFilament(undefined)).toBe(false);
    expect(filamentOf(card({}), undefined)).toBeUndefined();
  });
});
