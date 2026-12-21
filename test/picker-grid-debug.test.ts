// The card picker's start config and suggestions, the size in a sections
// view, and the diagnostics text.

import { describe, expect, it } from "vitest";
import { debugText } from "../src/debug";
import { GRID_OPTIONS, hasFixedRows } from "../src/grid";
import { computeLook } from "../src/look";
import { entitySuggestion, stubConfig } from "../src/picker";
import {
  card,
  entity,
  GUEST,
  makeHass,
  PAUSE_IDLE,
  PORCH_CAM,
  PURIFIER,
  SOFA_ON,
  SPOOL,
  TV,
  WALKMAN,
} from "./fixtures";

const NOW = Date.parse("2026-12-20T12:00:00Z");

describe("stubConfig", () => {
  const sensor = entity("sensor.outside", "3");

  it("takes a light, first from the dashboard's entities", () => {
    const hass = makeHass([sensor, GUEST, SOFA_ON]);
    expect(stubConfig(hass, ["sensor.outside", "light.desk"], ["light.other"])).toEqual({
      entity: "light.desk",
    });
    expect(stubConfig(hass, [], ["light.other"])).toEqual({ entity: "light.other" });
    expect(stubConfig(hass)).toEqual({ entity: "light.sofa" });
  });

  it("takes another entity the card knows when there is no light", () => {
    expect(stubConfig(makeHass([sensor, PAUSE_IDLE]))).toEqual({ entity: "timer.pause" });
  });

  it("starts empty when the home has nothing for it", () => {
    expect(stubConfig(makeHass([sensor]))).toEqual({ entity: "" });
  });
});

describe("entitySuggestion", () => {
  it("suggests the card for the domains it knows, and nothing for others", () => {
    const type = "custom:square-button-card";
    const known = [
      "light.a",
      "scene.b",
      "person.c",
      "timer.d",
      "input_boolean.e",
      "media_player.f",
      "camera.g",
    ];
    for (const id of known) {
      expect(entitySuggestion(id, type)).toEqual({ config: { type, entity: id } });
    }
    expect(entitySuggestion("sensor.outside", type)).toBeNull();
    expect(entitySuggestion("weather.home", type)).toBeNull();
  });
});

describe("grid", () => {
  it("is a quarter of a section, square from its width", () => {
    expect(GRID_OPTIONS).toEqual({ columns: 3, rows: "auto", min_columns: 2 });
  });

  it("fills the height only when the rows are a number", () => {
    expect(hasFixedRows(card({}))).toBe(false);
    expect(hasFixedRows(card({ grid_options: { columns: 6, rows: "auto" } }))).toBe(false);
    expect(hasFixedRows(card({ grid_options: { rows: 2 } }))).toBe(true);
  });
});

describe("debugText", () => {
  it("lists what the card sees and concludes, condition by condition", () => {
    const hass = makeHass([PURIFIER, TV]);
    const config = card({
      entity: "fan.purifier",
      variant: "neutral",
      active: [{ entity: "media_player.tv", attribute: "source", state: "Streaming A" }],
      disabled_when: [{ state_not: ["on", "auto"] }],
      icons: [{ attribute: "preset_mode", state: "speed_2", icon: "mdi:fan-speed-2" }],
      icon_spin: [{ state: "on", duration: "2s" }],
    });
    const text = debugText("1.2.3", hass, config, computeLook(hass, config, NOW));
    expect(text.split("\n")).toEqual([
      "square-button-card 1.2.3",
      "Home Assistant 2026.12.2, language en",
      "entity: fan.purifier = on",
      "kind: toggle, variant: neutral",
      "active: true, disabled: false, unavailable: false",
      "appearance: normal, icon colours: plain",
      "icon: mdi:fan-speed-2, spin 2s",
      'active[1]: media_player.tv[source] = Streaming A, state "Streaming A": yes',
      'disabled_when[1]: fan.purifier = on, state_not ["on","auto"]: no',
      'icons[1]: fan.purifier[preset_mode] = speed_2, state "speed_2": yes',
      'icon_spin[1]: fan.purifier = on, state "on": yes',
      'tap_action: {"action":"toggle"}',
      'hold_action: {"action":"none"}',
      'double_tap_action: {"action":"none"}',
    ]);
  });

  it("says what is missing, and shows a timer and a picture", () => {
    const running = entity("timer.pause", "active", {
      duration: "0:10:00",
      finishes_at: "2026-12-20T12:05:00Z",
    });
    const hass = { ...makeHass([running]), config: undefined, language: undefined };
    const config = card({ entity: "timer.pause", active: [{ entity: "light.gone", state: "on" }] });
    const text = debugText("1.2.3", hass, config, computeLook(hass, config, NOW));
    expect(text).toContain("Home Assistant ?, language ?");
    expect(text).toContain("icon: (entity's own)");
    expect(text).toContain("not found: light.gone");
    expect(text).toContain('active[1]: light.gone = (no value), state "on": no');
    expect(text).toContain("timer: active, 300 of 600 s left");

    const none = card({});
    const empty = debugText("1.2.3", hass, none, computeLook(hass, none, NOW));
    expect(empty).toContain("entity: (none) = (no state)");
    expect(empty).toContain("variant: default");

    const alex = entity("person.alex", "home", { entity_picture: "/a.png" });
    const withPicture = makeHass([alex]);
    const person = card({ entity: "person.alex", active: [{ state: "home" }] });
    expect(debugText("1", withPicture, person, computeLook(withPicture, person, NOW))).toContain(
      "icon: (entity's own), picture",
    );
    const cam = makeHass([PORCH_CAM]);
    const camera = card({ entity: "camera.porch" });
    expect(debugText("1", cam, camera, computeLook(cam, camera, NOW))).toContain(
      "icon: (entity's own), covered by live",
    );
    const playIcon = card({ entity: "camera.porch", icon: "mdi:play" });
    expect(debugText("1", cam, playIcon, computeLook(cam, playIcon, NOW))).toContain(
      "icon: mdi:play, over live",
    );
    const paused = makeHass([entity("media_player.walkman", "paused", WALKMAN.attributes)]);
    const player = card({ entity: "media_player.walkman" });
    expect(debugText("1", paused, player, computeLook(paused, player, NOW))).toContain(
      "covered by art in grey",
    );
    const spools = makeHass([
      SPOOL,
      entity("sensor.ams_slot_2", "PLA", {
        ...SPOOL.attributes,
        remain_enabled: false,
        in_extruder: true,
      }),
    ]);
    const slot1 = card({ entity: SPOOL.entity_id });
    expect(debugText("1", spools, slot1, computeLook(spools, slot1, NOW))).toContain(
      "colour: #042F56, light ink\nfilament: 68 % left",
    );
    const slot2 = card({ entity: "sensor.ams_slot_2" });
    expect(debugText("1", spools, slot2, computeLook(spools, slot2, NOW))).toContain(
      "filament: left unknown, in use",
    );
    const level = card({
      entity: SPOOL.entity_id,
      ring: { value: { attribute: "remain" }, text: "none" },
      blink: [{ attribute: "active", state: false }],
    });
    const levelText = debugText("1", spools, level, computeLook(spools, level, NOW));
    expect(levelText).toContain("ring: 68 % full, text none, blinking");
    expect(levelText).toContain("blink[1]:");
    const broken = card({ entity: SPOOL.entity_id, ring: { value: { attribute: "name" } } });
    expect(debugText("1", spools, broken, computeLook(spools, broken, NOW))).toContain(
      "ring: no number in value or max, icon shown",
    );
    const painted = card({ background: { color: ["#FFFFFF", "#000000"] } });
    expect(debugText("1", spools, painted, computeLook(spools, painted, NOW))).toContain(
      'colour: linear-gradient(135deg, #FFFFFF, #000000), light ink, outlined\nbackground: {"color":["#FFFFFF","#000000"]}\n',
    );
    const unpainted = card({ background: { color: { entity: "sensor.nowhere" } } });
    expect(debugText("1", spools, unpainted, computeLook(spools, unpainted, NOW))).toContain(
      'background: {"color":{"entity":"sensor.nowhere"}}, nothing to show',
    );
    const plain = card({ entity: SPOOL.entity_id, background: "none" });
    expect(debugText("1", spools, plain, computeLook(spools, plain, NOW))).not.toContain(
      "background:",
    );
    const noEntity = card({ active: [{ state: "on" }] });
    expect(
      debugText("1", withPicture, noEntity, computeLook(withPicture, noEntity, NOW)),
    ).toContain('active[1]: (none) = (no value), state "on": no');
  });
});
