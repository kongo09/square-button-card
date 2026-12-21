import { describe, expect, it } from "vitest";
import {
  brightnessPercent,
  canPlayPause,
  domainOf,
  groupMembers,
  hasBrightness,
  kindOf,
} from "../src/domain";
import { countedMembers, watchedEntities } from "../src/watch";
import { card, entity, makeHass, PLAIN_LAMP, SOFA_OFF, SOFA_ON } from "./fixtures";

describe("domain", () => {
  it("domainOf", () => {
    expect(domainOf("light.a")).toBe("light");
    expect(domainOf(undefined)).toBe("");
    expect(domainOf("nodot")).toBe("");
  });

  it.each([
    [undefined, "trigger"],
    ["scene.a", "trigger"],
    ["input_button.a", "trigger"],
    ["person.a", "presence"],
    ["device_tracker.a", "presence"],
    ["timer.a", "timer"],
    ["light.a", "toggle"],
    ["vacuum.a", "toggle"],
  ])("%s is a %s", (id, kind) => {
    expect(kindOf(id)).toBe(kind);
  });

  it("hasBrightness", () => {
    expect(hasBrightness(SOFA_ON)).toBe(true);
    expect(hasBrightness(PLAIN_LAMP)).toBe(false);
    expect(hasBrightness(undefined)).toBe(false);
    expect(hasBrightness(entity("switch.a", "on", { brightness: 3 }))).toBe(false);
    // Very old lights report no colour modes, only the brightness.
    expect(hasBrightness(entity("light.old", "on", { brightness: 3 }))).toBe(true);
    expect(hasBrightness(entity("light.old", "off"))).toBe(false);
  });

  it("canPlayPause: a media player that can play or pause", () => {
    const player = (supported_features?: number) =>
      entity("media_player.a", "playing", { supported_features });
    expect(canPlayPause(player(1))).toBe(true);
    expect(canPlayPause(player(16384))).toBe(true);
    expect(canPlayPause(player(16385))).toBe(true);
    // Browsing and searching only, such as a media library.
    expect(canPlayPause(player(4325376))).toBe(false);
    expect(canPlayPause(player(undefined))).toBe(false);
    expect(canPlayPause(entity("switch.a", "on", { supported_features: 1 }))).toBe(false);
    expect(canPlayPause(undefined)).toBe(false);
  });

  it("brightnessPercent rounds as the old template did", () => {
    expect(brightnessPercent(SOFA_ON)).toBe(50);
    expect(brightnessPercent(entity("light.a", "on", { brightness: 255 }))).toBe(100);
    expect(brightnessPercent(entity("light.a", "on", { brightness: 1 }))).toBe(0);
    expect(brightnessPercent(SOFA_OFF)).toBe(0);
    expect(
      brightnessPercent(
        entity("light.a", "unavailable", { supported_color_modes: ["brightness"] }),
      ),
    ).toBeUndefined();
    expect(
      brightnessPercent(entity("light.a", "on", { supported_color_modes: ["onoff"] })),
    ).toBeUndefined();
    expect(
      brightnessPercent(entity("light.a", "on", { supported_color_modes: ["brightness"] })),
    ).toBeUndefined();
    expect(brightnessPercent(undefined)).toBeUndefined();
  });
});

describe("watchedEntities", () => {
  it("a blank card reads nothing, whatever else it names", () => {
    expect(
      watchedEntities(
        card({ blank: true, entity: "light.a", active: [{ entity: "switch.b", state: "on" }] }),
      ),
    ).toEqual([]);
  });

  it("lists the card's entity and every entity in a condition, once", () => {
    expect(
      watchedEntities(
        card({
          entity: "fan.a",
          active: [{ entity: "media_player.tv", state: "x" }],
          disabled_when: [{ state: "off" }],
          icons: [{ entity: "humidifier.a", state: "x", icon: "mdi:a" }],
          icon_spin: [{ entity: "sensor.speed", state: "1", duration: 2 }],
          blink: [{ entity: "binary_sensor.alarm", state: "on" }],
          name: { entity: "sensor.name" },
          ring: { value: { attribute: "level" }, max: { entity: "sensor.max" } },
        }),
      ),
    ).toEqual([
      "fan.a",
      "media_player.tv",
      "humidifier.a",
      "sensor.speed",
      "binary_sensor.alarm",
      "sensor.name",
      "sensor.max",
    ]);
  });

  it("is empty without entity", () => {
    expect(watchedEntities(card({ entity: "" }))).toEqual([]);
  });
});

describe("group members", () => {
  const group = entity("light.all", "on", { entity_id: ["light.a", 3, "light.b"] });

  it("groupMembers lists the members' IDs; undefined for an entity that is no group", () => {
    expect(groupMembers(group)).toEqual(["light.a", "light.b"]);
    expect(groupMembers(SOFA_ON)).toBeUndefined();
    expect(groupMembers(undefined)).toBeUndefined();
  });

  it("countedMembers: only while the card counts them", () => {
    const hass = makeHass([group]);
    expect(countedMembers(hass, card({ entity: "light.all", info: "count" }))).toEqual([
      "light.a",
      "light.b",
    ]);
    expect(countedMembers(hass, card({ entity: "light.all" }))).toEqual([]);
    expect(countedMembers(hass, card({ entity: "", info: "count" }))).toEqual([]);
    expect(countedMembers(hass, card({ entity: "light.gone", info: "count" }))).toEqual([]);
  });
});
