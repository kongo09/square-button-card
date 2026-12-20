import { describe, expect, it } from "vitest";
import { allMatch, entitiesOf, entityExists, matches, valueOf } from "../src/conditions";
import { AMP, entity, makeHass, PURIFIER, TV } from "./fixtures";

const hass = makeHass([
  PURIFIER,
  TV,
  AMP,
  entity("sensor.count", "3", { list: [1, 2], nothing: null, level: 4, flag: true }),
]);

describe("valueOf", () => {
  it("reads the state of the card's entity", () => {
    expect(valueOf(hass, {}, "fan.purifier")).toBe("on");
  });

  it("reads an attribute of another entity", () => {
    expect(valueOf(hass, { entity: "media_player.tv", attribute: "source" }, "fan.x")).toBe(
      "Streaming A",
    );
  });

  it("turns numbers, booleans and lists into text", () => {
    expect(valueOf(hass, { attribute: "level" }, "sensor.count")).toBe("4");
    expect(valueOf(hass, { attribute: "flag" }, "sensor.count")).toBe("true");
    expect(valueOf(hass, { attribute: "list" }, "sensor.count")).toBe("[1,2]");
  });

  it("has no value without entity, for a missing entity, or a missing or null attribute", () => {
    expect(valueOf(hass, {}, undefined)).toBeUndefined();
    expect(valueOf(hass, { entity: "light.gone" }, undefined)).toBeUndefined();
    expect(valueOf(hass, { attribute: "missing" }, "sensor.count")).toBeUndefined();
    expect(valueOf(hass, { attribute: "nothing" }, "sensor.count")).toBeUndefined();
  });
});

describe("matches", () => {
  it.each([
    [{ state: "on" }, true],
    [{ state: "off" }, false],
    [{ state: ["off", "on"] }, true],
    [{ state_not: "on" }, false],
    [{ state_not: ["off", "unavailable"] }, true],
    [{ attribute: "preset_mode", state: "speed_2" }, true],
    [{ attribute: "preset_mode", state_not: "speed_2" }, false],
    [{ state: "on", state_not: "off" }, true],
  ])("%o on a purifier that is on at speed 2: %s", (condition, expected) => {
    expect(matches(hass, condition, "fan.purifier")).toBe(expected);
  });

  it("compares numbers as text", () => {
    expect(matches(hass, { state: 3 }, "sensor.count")).toBe(true);
    expect(matches(hass, { attribute: "flag", state: true }, "sensor.count")).toBe(true);
  });

  it("fails for a missing entity, with state and with state_not", () => {
    expect(matches(hass, { entity: "fan.gone", state: "on" }, undefined)).toBe(false);
    expect(matches(hass, { entity: "fan.gone", state_not: "on" }, undefined)).toBe(false);
  });

  it("treats a missing attribute as no value", () => {
    expect(matches(hass, { attribute: "missing", state: "x" }, "fan.purifier")).toBe(false);
    expect(matches(hass, { attribute: "missing", state_not: "x" }, "fan.purifier")).toBe(true);
  });

  it("ignores condition: state", () => {
    expect(matches(hass, { condition: "state", state: "on" }, "fan.purifier")).toBe(true);
  });
});

describe("allMatch", () => {
  it("ANDs the conditions: the app launcher is active only when both sources fit", () => {
    const launcher = [
      { entity: "media_player.tv", attribute: "source", state: "Streaming A" },
      { entity: "media_player.amp", attribute: "source", state: "TV" },
    ];
    expect(allMatch(hass, launcher, undefined)).toBe(true);
    const other = [
      ...launcher,
      { entity: "media_player.amp", attribute: "source", state: "Radio" },
    ];
    expect(allMatch(hass, other, undefined)).toBe(false);
  });

  it("holds for an empty list", () => {
    expect(allMatch(hass, [], undefined)).toBe(true);
  });
});

describe("entityExists and entitiesOf", () => {
  it("knows whether the entity is there", () => {
    expect(entityExists(hass, {}, "fan.purifier")).toBe(true);
    expect(entityExists(hass, {}, undefined)).toBe(false);
    expect(entityExists(hass, { entity: "fan.gone" }, "fan.purifier")).toBe(false);
  });

  it("lists the entities, the card's own where none is named", () => {
    expect(
      entitiesOf([{ state: "on" }, { entity: "media_player.tv", state: "on" }], "fan.x"),
    ).toEqual(["fan.x", "media_player.tv"]);
    expect(entitiesOf([{ state: "on" }], undefined)).toEqual([]);
    expect(entitiesOf(undefined, "fan.x")).toEqual([]);
  });
});
