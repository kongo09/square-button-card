// The inventory of spec 2.4, kind by kind: what the card looks like.

import { describe, expect, it } from "vitest";
import { computeLook, FALLBACK_ICON } from "../src/look";
import type { SquareButtonCardConfig } from "../src/types";
import {
  ALARM_FLAG,
  ALEX,
  AMP,
  card,
  CHIME,
  CLIMATE,
  entity,
  EVENING,
  GUEST,
  HUMIDIFIER,
  makeHass,
  MOVIE,
  PAUSE_IDLE,
  PLAIN_LAMP,
  PORCH_CAM,
  PURIFIER,
  ROBIN,
  SOFA_OFF,
  SOFA_ON,
  SPOOL,
  TV,
  VACUUM,
  WALKMAN,
} from "./fixtures";

const NOW = Date.parse("2026-12-20T12:00:00Z");
const all = [
  SOFA_ON,
  PLAIN_LAMP,
  GUEST,
  ALARM_FLAG,
  CHIME,
  EVENING,
  MOVIE,
  ALEX,
  ROBIN,
  PURIFIER,
  HUMIDIFIER,
  VACUUM,
  CLIMATE,
  TV,
  AMP,
  PAUSE_IDLE,
  WALKMAN,
  PORCH_CAM,
];
const hass = makeHass(all);
const look = (config: Partial<SquareButtonCardConfig>, h = hass) =>
  computeLook(h, card(config), NOW);

describe("toggles", () => {
  it("a dimmable light that is on: inverted, accent icon, brightness as label", () => {
    const result = look({ entity: "light.sofa" });
    expect(result).toMatchObject({
      kind: "toggle",
      active: true,
      appearance: "inverted",
      colors: "on",
      name: "Sofa",
      label: "50%",
      blocked: false,
    });
    expect(result.icon).toBeUndefined();
  });

  it("the same light off: normal card, icon in the text colour, 0 % as the old card showed", () => {
    const result = look({ entity: "light.sofa" }, makeHass([SOFA_OFF]));
    expect(result).toMatchObject({
      active: false,
      appearance: "normal",
      colors: "plain",
      label: "0%",
    });
  });

  it("formats the brightness in the user's language", () => {
    expect(look({ entity: "light.sofa" }, makeHass([SOFA_ON], "de")).label).toBe("50\u00a0%");
  });

  it("a light without brightness has no label", () => {
    expect(look({ entity: "light.plain" }).label).toBe("");
  });

  it.each(["more-info", "navigate", "url", "none"])(
    "off, with gestures that only show (%s): grey, as a sensor",
    (action) => {
      const config = { entity: "input_boolean.guest", tap_action: { action } };
      expect(look(config).colors).toBe("status");
    },
  );

  it("off, with a hold that changes something: the text colour", () => {
    const config = {
      entity: "input_boolean.guest",
      tap_action: { action: "more-info" },
      hold_action: { action: "toggle" },
    };
    expect(look(config).colors).toBe("plain");
  });
});

describe("the line above a light's name (info)", () => {
  // A group of three: one dimmable lamp on at full brightness, two off.
  const group = entity("light.all", "on", {
    friendly_name: "All lights",
    supported_color_modes: ["brightness"],
    brightness: 255,
    entity_id: ["light.sofa", "light.plain", "light.hall"],
  });
  const members = [
    group,
    entity("light.sofa", "on", { supported_color_modes: ["brightness"], brightness: 255 }),
    entity("light.plain", "off", { supported_color_modes: ["onoff"] }),
    entity("light.hall", "off", { supported_color_modes: ["brightness"] }),
  ];

  it("brightness, the default: what Home Assistant reports, for a group too", () => {
    expect(look({ entity: "light.all" }, makeHass(members)).label).toBe("100%");
    expect(look({ entity: "light.all", info: "brightness" }, makeHass(members)).label).toBe("100%");
  });

  it("count: how many lights of the group are on, in the user's language", () => {
    expect(look({ entity: "light.all", info: "count" }, makeHass(members)).label).toBe("1 of 3");
    expect(look({ entity: "light.all", info: "count" }, makeHass(members, "de")).label).toBe(
      "1 von 3",
    );
  });

  it("count: a member Home Assistant lacks counts as off", () => {
    expect(look({ entity: "light.all", info: "count" }, makeHass([group])).label).toBe("0 of 3");
  });

  it("count: nothing for a light that is no group, or a group that is unavailable", () => {
    expect(look({ entity: "light.sofa", info: "count" }).label).toBe("");
    const gone = entity("light.all", "unavailable", { entity_id: ["light.sofa"] });
    expect(look({ entity: "light.all", info: "count" }, makeHass([gone])).label).toBe("");
  });

  it("none: an empty line", () => {
    expect(look({ entity: "light.sofa", info: "none" }).label).toBe("");
  });

  it("only for lights: a person keeps their name, a fixed label wins", () => {
    expect(look({ entity: "person.alex", info: "none" }).label).toBe("Alex");
    expect(look({ entity: "light.sofa", info: "none", label: "Lamp" }).label).toBe("Lamp");
  });
});

describe("the state of a sensor above its name", () => {
  const outside = entity("sensor.garden_temperature", "15.6", { friendly_name: "Garden" });
  const window = entity("binary_sensor.attic_window", "off", { friendly_name: "Attic window" });
  const sensors = makeHass([outside, window]);

  it("a sensor and a binary sensor show their state, as Home Assistant formats it", () => {
    expect(look({ entity: "sensor.garden_temperature" }, sensors)).toMatchObject({
      name: "Garden",
      label: "15.6",
    });
    expect(look({ entity: "binary_sensor.attic_window" }, sensors).label).toBe("Off");
    expect(look({ entity: "sensor.garden_temperature", info: "state" }, sensors).label).toBe(
      "15.6",
    );
  });

  it("not when the card shows the state already: in the name line or as a ring", () => {
    const shown = look({ entity: "sensor.garden_temperature", show_state: true }, sensors);
    expect(shown).toMatchObject({ name: "15.6", label: "" });
    const ring = { value: { entity: "sensor.garden_temperature" }, max: 40 };
    expect(look({ entity: "sensor.garden_temperature", ring }, sensors).label).toBe("");
  });

  it("info: state shows it anyway", () => {
    expect(
      look({ entity: "sensor.garden_temperature", show_state: true, info: "state" }, sensors),
    ).toMatchObject({ name: "15.6", label: "15.6" });
  });

  it("switched off with info: none or an empty label; a label of its own wins", () => {
    expect(look({ entity: "sensor.garden_temperature", info: "none" }, sensors).label).toBe("");
    expect(look({ entity: "sensor.garden_temperature", label: "" }, sensors).label).toBe("");
    expect(look({ entity: "sensor.garden_temperature", label: "Shade" }, sensors).label).toBe(
      "Shade",
    );
  });

  it("a light's choices give a sensor nothing, and a light can show its state", () => {
    expect(look({ entity: "sensor.garden_temperature", info: "count" }, sensors).label).toBe("");
    expect(look({ entity: "sensor.garden_temperature", info: "brightness" }, sensors).label).toBe(
      "",
    );
    expect(look({ entity: "light.sofa", info: "state" }).label).toBe("On");
  });

  it("other domains keep their label", () => {
    const plain = look({ entity: "fan.purifier" }).label;
    expect(look({ entity: "fan.purifier", info: "state" }).label).toBe(plain);
    expect(look({ entity: "person.alex", info: "state" }).label).toBe("Alex");
  });
});

describe("other cards", () => {
  it("an input_boolean that is off, with name and icon from the config", () => {
    expect(
      look({ entity: "input_boolean.guest", name: "Gäste", icon: "mdi:account" }),
    ).toMatchObject({ name: "Gäste", icon: "mdi:account", colors: "plain", active: false });
  });

  it("a climate counts as on through `active`", () => {
    expect(look({ entity: "climate.car" }).active).toBe(false);
    expect(look({ entity: "climate.car", active: [{ state: "heat_cool" }] }).active).toBe(true);
  });

  it("unavailable and unknown: blocked, unavailable colours, never inverted look for colours", () => {
    const off = makeHass([entity("switch.x", "unavailable"), entity("switch.y", "unknown")]);
    expect(look({ entity: "switch.x" }, off)).toMatchObject({
      unavailable: true,
      blocked: true,
      colors: "unavailable",
    });
    expect(look({ entity: "switch.y" }, off).colors).toBe("unavailable");
  });

  it("a missing entity is reported as missing", () => {
    expect(look({ entity: "switch.gone" })).toMatchObject({
      missing: true,
      unavailable: true,
      name: "switch.gone",
    });
  });
});

describe("alarm variant", () => {
  it("on: red card with content in the primary text colour", () => {
    expect(look({ entity: "input_boolean.window_alarm", variant: "alarm" })).toMatchObject({
      appearance: "alarm",
      colors: "alarm",
    });
  });

  it("off: like any toggle that is off, nothing red", () => {
    expect(look({ entity: "input_boolean.guest", variant: "alarm" })).toMatchObject({
      appearance: "normal",
      colors: "plain",
    });
  });
});

describe("icon variant: only the icon shows on", () => {
  it("on: the card stays as it is, the icon takes the accent", () => {
    expect(look({ entity: "light.sofa", variant: "icon" })).toMatchObject({
      active: true,
      appearance: "normal",
      colors: "accent",
      label: "50%",
    });
  });

  it("off: like any card that is off", () => {
    expect(look({ entity: "input_boolean.guest", variant: "icon" })).toMatchObject({
      active: false,
      appearance: "normal",
      colors: "plain",
    });
  });

  it("unavailable stays unavailable; a running timer keeps its ring", () => {
    const off = makeHass([entity("switch.x", "unavailable")]);
    expect(look({ entity: "switch.x", variant: "icon" }, off).colors).toBe("unavailable");
    const running = entity("timer.pause", "active", {
      duration: "0:10:00",
      finishes_at: "2026-12-20T12:04:30Z",
    });
    expect(look({ entity: "timer.pause", variant: "icon" }, makeHass([running]))).toMatchObject({
      appearance: "normal",
      colors: "accent",
      timer: { mode: "active" },
    });
  });
});

describe("texts and a ring from Home Assistant", () => {
  const TANK = entity("sensor.rain_tank", "640", {
    friendly_name: "Rain tank",
    capacity: 1000,
    location: "Garden",
  });
  const tankHass = makeHass([TANK, SOFA_ON, SPOOL]);
  const id = TANK.entity_id;

  it("name and label from attributes or other entities", () => {
    expect(
      look(
        { entity: id, name: { attribute: "location" }, label: { entity: "light.sofa" } },
        tankHass,
      ),
    ).toMatchObject({ name: "Garden", label: "On" });
  });

  it("a ring of the state in the capacity, in place of the icon", () => {
    expect(
      look(
        { entity: id, ring: { value: { entity: id }, max: { attribute: "capacity" } } },
        tankHass,
      ),
    ).toMatchObject({ ring: { fraction: 0.64, text: "640" }, blink: false });
  });

  it("no number: no ring, the icon stays", () => {
    expect(
      look({ entity: id, ring: { value: { attribute: "location" } } }, tankHass).ring,
    ).toBeUndefined();
  });

  it("blinks while its conditions hold", () => {
    expect(
      look({ entity: id, blink: [{ entity: "light.sofa", state: "on" }] }, tankHass).blink,
    ).toBe(true);
    expect(
      look({ entity: id, blink: [{ entity: "light.sofa", state: "off" }] }, tankHass).blink,
    ).toBe(false);
    expect(look({ entity: id, blink: [] }, tankHass).blink).toBe(false);
  });

  it("on a spool, a ring and blinking of its own win over what is left and in use", () => {
    const feeding = entity(SPOOL.entity_id, SPOOL.state, { ...SPOOL.attributes, active: true });
    const own = look(
      {
        entity: SPOOL.entity_id,
        ring: { value: { attribute: "remain" }, max: 200 },
        blink: [{ entity: "light.sofa", state: "off" }],
      },
      makeHass([feeding, SOFA_ON]),
    );
    expect(own).toMatchObject({ ring: { fraction: 0.34, text: "68" }, blink: false });
    expect(look({ entity: SPOOL.entity_id }, makeHass([feeding]))).toMatchObject({
      ring: { fraction: 0.68, text: "68" },
      blink: true,
    });
  });
});

describe("a spool of filament", () => {
  const spoolHass = makeHass([SPOOL, SOFA_ON]);
  const id = SPOOL.entity_id;

  it("named after its colour, under its kind, in the ink of the filament", () => {
    expect(look({ entity: id }, spoolHass)).toMatchObject({
      appearance: "normal",
      colors: "ink",
      label: "PLA Matte",
      name: "Dark Blue",
      paint: { background: "#042F56", ink: "light" },
      filament: { remain: 68 },
    });
  });

  it("its own name and label win", () => {
    expect(look({ entity: id, name: "Slot 1", label: "AMS" }, spoolHass)).toMatchObject({
      name: "Slot 1",
      label: "AMS",
    });
  });

  it("stays in the filament's colour when on", () => {
    const on = look({ entity: id, active: [{ entity: "light.sofa", state: "on" }] }, spoolHass);
    expect(on).toMatchObject({ active: true, appearance: "normal", colors: "ink" });
    const alarm = {
      entity: id,
      variant: "alarm" as const,
      active: [{ entity: "light.sofa", state: "on" }],
    };
    expect(look(alarm, spoolHass).appearance).toBe("normal");
  });

  it("an empty slot is a usual sensor card, with its state above the name", () => {
    const empty = entity(id, "Empty", { ...SPOOL.attributes, empty: true });
    expect(look({ entity: id }, makeHass([empty]))).toMatchObject({
      filament: undefined,
      name: "Workshop AMS Slot 1",
      label: "Empty",
      colors: "status",
    });
  });

  it("a spool keeps its kind above the name, unless info asks for the state", () => {
    expect(look({ entity: id }, makeHass([SPOOL])).label).toBe("PLA Matte");
    expect(look({ entity: id, info: "state" }, makeHass([SPOOL])).label).toBe("Bambu PLA Matte");
  });
});

describe("media players and cameras", () => {
  it("a media player that plays counts as on and is covered by its art", () => {
    expect(look({ entity: "media_player.walkman" })).toMatchObject({
      kind: "toggle",
      active: true,
      appearance: "inverted",
      name: "Walkman",
      cover: { kind: "art", src: WALKMAN.attributes.entity_picture, grey: false },
      shade: true,
    });
  });

  it("a name of only spaces is no name, and the cover gets no shade", () => {
    expect(look({ entity: "media_player.walkman", name: " " })).toMatchObject({
      name: "",
      label: "",
      shade: false,
    });
    expect(look({ entity: "media_player.walkman", name: " ", label: "  " }).shade).toBe(false);
  });

  it("a label alone keeps the shade under it", () => {
    expect(look({ entity: "media_player.walkman", name: " ", label: "Kitchen" })).toMatchObject({
      name: "",
      label: "Kitchen",
      shade: true,
    });
  });

  it("no cover, no shade, whatever the text", () => {
    expect(look({ entity: "light.sofa" }).shade).toBe(false);
    expect(look({ entity: "light.sofa", name: " " }).name).toBe("");
  });

  it("paused: not on, its cover art in grey", () => {
    const paused = makeHass([entity("media_player.walkman", "paused", WALKMAN.attributes)]);
    expect(look({ entity: "media_player.walkman" }, paused)).toMatchObject({
      active: false,
      cover: { kind: "art", grey: true },
    });
  });

  it("conditions under active decide the grey, not whether the player plays", () => {
    const onlyWithSofa = {
      entity: "media_player.walkman",
      active: [{ entity: "light.sofa", state: "on" }],
    };
    const playing = (sofa: typeof SOFA_ON) => makeHass([WALKMAN, sofa]);
    expect(look(onlyWithSofa, playing(SOFA_OFF))).toMatchObject({
      active: false,
      cover: { kind: "art", grey: true },
    });
    expect(look(onlyWithSofa, playing(SOFA_ON))).toMatchObject({
      active: true,
      cover: { kind: "art", grey: false },
    });
    const paused = makeHass([
      entity("media_player.walkman", "paused", WALKMAN.attributes),
      SOFA_ON,
    ]);
    expect(look(onlyWithSofa, paused).cover?.grey).toBe(false);
    // An empty list is no condition: the player's own state decides.
    expect(look({ entity: "media_player.walkman", active: [] }, paused).cover?.grey).toBe(true);
  });

  it("and the grey of a camera's picture", () => {
    const cam = { entity: "camera.porch", active: [{ entity: "light.sofa", state: "on" }] };
    expect(look(cam, makeHass([PORCH_CAM, SOFA_OFF])).cover).toMatchObject({
      kind: "live",
      grey: true,
    });
    const idle = entity("camera.porch", "idle", PORCH_CAM.attributes);
    expect(look(cam, makeHass([idle, SOFA_ON])).cover).toMatchObject({
      kind: "still",
      grey: false,
    });
  });

  it("a camera is covered by its stream; show_picture: false keeps the icon", () => {
    expect(look({ entity: "camera.porch" }).cover?.kind).toBe("live");
    expect(look({ entity: "camera.porch", show_picture: false }).cover).toBeUndefined();
  });
});

describe("triggers", () => {
  it.each([
    ["button.chime", "Chime"],
    ["scene.evening", "Evening"],
    ["script.movie", "Movie"],
  ])("%s: never on, icon in the action blue, not blocked when unknown", (id, name) => {
    expect(look({ entity: id })).toMatchObject({
      kind: "trigger",
      active: false,
      colors: "action",
      blocked: false,
      name,
    });
  });

  it("a navigation button without entity: fallback icon, name from the config", () => {
    expect(look({ name: "Remote", variant: "neutral" })).toMatchObject({
      kind: "trigger",
      icon: FALLBACK_ICON,
      name: "Remote",
      colors: "status",
      missing: false,
    });
    const navigating = {
      name: "Remote",
      tap_action: { action: "navigate", navigation_path: "/x" },
    };
    expect(look(navigating).colors).toBe("action");
  });

  it("an empty entity counts as none", () => {
    expect(look({ entity: "", name: "X" })).toMatchObject({ kind: "trigger", missing: false });
  });

  it("app launcher: active when TV and amplifier sources fit", () => {
    const launcher = look({
      name: "Streaming A",
      tap_action: { action: "perform-action", perform_action: "script.turn_on" },
      active: [
        { entity: "media_player.tv", attribute: "source", state: "Streaming A" },
        { entity: "media_player.amp", attribute: "source", state: "TV" },
      ],
    });
    expect(launcher).toMatchObject({ active: true, appearance: "inverted", colors: "on" });
  });

  it("neutral never inverts, even when active", () => {
    expect(look({ entity: "light.sofa", variant: "neutral" })).toMatchObject({
      active: true,
      appearance: "normal",
      colors: "plain",
    });
  });
});

describe("presence", () => {
  it("at home: picture, friendly name as label, state as name, inverted", () => {
    expect(look({ entity: "person.alex" })).toMatchObject({
      kind: "presence",
      picture: "/api/image/alex.png",
      label: "Alex",
      name: "Home",
      appearance: "inverted",
    });
  });

  it("away without picture: the person's own icon, not inverted", () => {
    expect(look({ entity: "person.robin" })).toMatchObject({
      picture: undefined,
      icon: undefined,
      name: "Not home",
      label: "Robin",
      active: false,
      colors: "status",
    });
  });

  it("away with an action that changes something: the text colour", () => {
    const config = { entity: "person.robin", tap_action: { action: "perform-action" } };
    expect(look(config).colors).toBe("plain");
  });

  it("a name from the config goes into the label line", () => {
    expect(look({ entity: "person.alex", name: "A." }).label).toBe("A.");
  });

  it("an icon from the config replaces the picture", () => {
    expect(look({ entity: "person.alex", icon: "mdi:account" }).picture).toBeUndefined();
  });
});

describe("state buttons", () => {
  it("vacuum: active while cleaning, icon by state, state shown instead of name", () => {
    const config = {
      entity: "vacuum.robo",
      show_state: true,
      icon: "mdi:play",
      icons: [{ state: "cleaning", icon: "mdi:stop" }],
    };
    expect(look(config)).toMatchObject({ active: true, icon: "mdi:stop", name: "Cleaning" });
    const docked = makeHass([entity("vacuum.robo", "docked")]);
    expect(look(config, docked)).toMatchObject({ active: false, icon: "mdi:play", name: "Docked" });
  });

  it("show_state without entity gives an empty name", () => {
    expect(look({ show_state: true }).name).toBe("");
  });

  it("purifier fan: icon by preset, spinning by preset, first match wins", () => {
    const config: Partial<SquareButtonCardConfig> = {
      entity: "fan.purifier",
      icon: "pap:fan_speed_button",
      icons: [
        { attribute: "preset_mode", state: "speed_1", icon: "pap:speed_1" },
        { attribute: "preset_mode", state: "speed_2", icon: "pap:speed_2" },
        { attribute: "preset_mode", state: ["speed_2", "turbo"], icon: "pap:never" },
      ],
      icon_spin: [
        { attribute: "preset_mode", state: "speed_1", duration: "12s" },
        { attribute: "preset_mode", state: "speed_2", duration: "6s" },
      ],
    };
    expect(look(config)).toMatchObject({ icon: "pap:speed_2", spinS: 6 });
    const auto = makeHass([entity("fan.purifier", "on", { preset_mode: "auto" })]);
    expect(look(config, auto)).toMatchObject({ icon: "pap:fan_speed_button", spinS: undefined });
  });

  it("purifier mode: a state_not rule on another entity", () => {
    const config = {
      entity: "fan.purifier",
      icon: "pap:purification_only_mode",
      icons: [
        {
          entity: "humidifier.purifier",
          attribute: "action",
          state_not: "idle",
          icon: "pap:two_in_one_mode",
        },
      ],
    };
    expect(look(config).icon).toBe("pap:two_in_one_mode");
  });

  it("disabled while the purifier is off: greyed out and blocked", () => {
    const config = {
      entity: "fan.purifier",
      disabled_when: [{ entity: "fan.purifier", state_not: "on" }],
    };
    expect(look(config)).toMatchObject({ disabled: false, blocked: false });
    const off = makeHass([entity("fan.purifier", "off")]);
    expect(look(config, off)).toMatchObject({ disabled: true, blocked: true });
  });

  it("empty condition lists change nothing", () => {
    expect(look({ entity: "light.sofa", active: [], disabled_when: [] })).toMatchObject({
      active: true,
      disabled: false,
    });
  });
});

describe("labels", () => {
  it("a fixed label replaces the brightness; an empty one hides it", () => {
    expect(look({ entity: "light.sofa", label: "Upstairs" }).label).toBe("Upstairs");
    expect(look({ entity: "light.sofa", label: "" }).label).toBe("");
  });

  it("falls back when the language is not one Intl knows", () => {
    expect(look({ entity: "light.sofa" }, makeHass([SOFA_ON], "not a language!")).label).toBe(
      "50 %",
    );
  });
});

describe("timer", () => {
  const running = entity("timer.pause", "active", {
    duration: "0:10:00",
    finishes_at: "2026-12-20T12:04:30Z",
  });

  it("idle: no ring, grey icon, as a tap only shows its details", () => {
    expect(look({ entity: "timer.pause" })).toMatchObject({
      kind: "timer",
      timer: undefined,
      colors: "status",
    });
  });

  it("idle with a start action: the text colour, like a light that is off", () => {
    const start = { action: "perform-action", perform_action: "timer.start" };
    expect(look({ entity: "timer.pause", tap_action: start }).colors).toBe("plain");
  });

  it("running: ring with what is left, counts as on", () => {
    expect(look({ entity: "timer.pause" }, makeHass([running]))).toMatchObject({
      active: true,
      timer: { mode: "active", durationS: 600, remainingS: 270 },
    });
  });

  it("timer_ring: false shows the icon", () => {
    expect(
      look({ entity: "timer.pause", timer_ring: false }, makeHass([running])).timer,
    ).toBeUndefined();
  });
});
