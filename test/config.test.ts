import { describe, expect, it } from "vitest";
import { configProblem, parseSeconds } from "../src/config";

const base = { type: "custom:square-button-card" };

describe("configProblem", () => {
  it.each([
    [{ entity: "light.sofa", name: "Sofa" }],
    [{}],
    [{ entity: "" }],
    [{ entity: "sensor.garden", info: "state" }],
    [{ background: "none" }],
    [{ background: { color: "#1E88E5" } }],
    [{ background: { color: "cyan" } }],
    [{ background: { color: "magenta" } }],
    [{ background: { color: "hsl(300, 100%, 50%)" } }],
    [{ background: { color: ["teal", "#FFFFFF"] } }],
    [{ background: { color: [30, 136, 229] } }],
    [{ background: { color: ["#FFF", "#000"] } }],
    [{ background: { color: { attribute: "rgb_color" } } }],
    [{ background: { picture: "/local/hall.jpg" } }],
    [{ background: { picture: { entity: "image.doorbell" } } }],
    [{ background: { camera: "camera.porch_2" } }],
    [{ ring: { value: 3, color: "grey" } }],
    [{ ring: { value: 3, color: { entity: "input_text.color" } } }],
    [{ background: { picture: "/a.png", backdrop: "auto" } }],
    [{ background: { backdrop: "white", picture: { entity: "image.print" } } }],
    [{ background: { picture: "/a.png", backdrop: [30, 136, 229] } }],
    [{ background: { picture: "/a.png", backdrop: { attribute: "rgb_color" } } }],
    [{ blank: true }],
    [
      {
        entity: "fan.purifier",
        variant: "neutral",
        icon_position: "right",
        show_state: true,
        timer_ring: false,
        info: "count",
        debug: true,
        tap_action: { action: "toggle" },
        active: [
          { condition: "state", entity: "media_player.tv", attribute: "source", state: "A" },
        ],
        disabled_when: [{ state_not: ["on", 1, true] }],
        icons: [{ state: "cleaning", icon: "mdi:stop" }],
        icon_spin: [{ attribute: "preset_mode", state: "turbo", duration: "0.5s" }],
      },
    ],
    [
      {
        entity: "sensor.spool",
        name: { attribute: "filament_name" },
        label: { entity: "sensor.printer", attribute: "type" },
        ring: { value: { attribute: "remaining_weight" }, max: 1000, text: "percent" },
        blink: [{ attribute: "active", state: true }],
      },
    ],
    [{ ring: { value: 3 } }],
  ])("accepts %o", (config) => {
    expect(configProblem({ ...base, ...config })).toBeUndefined();
  });

  it.each([
    [null, "error.config"],
    [[], "error.config"],
    [{ name: 3 }, "error.text_source"],
    [{ icon: 3 }, "error.text"],
    [{ name: {} }, "error.text_source"],
    [{ label: { attribute: "" } }, "error.text_source"],
    [{ label: { attribute: 3 } }, "error.text_source"],
    [{ name: { attribute: "a", state: "b" } }, "error.text_source"],
    [{ ring: 50 }, "error.ring"],
    [{ ring: {} }, "error.number_source"],
    [{ ring: { value: "50" } }, "error.number_source"],
    [{ ring: { value: 5, max: "x" } }, "error.number_source"],
    [{ ring: { value: 5, text: "both" } }, "error.ring_text"],
    [{ blink: "yes" }, "error.list"],
    [{ entity: "sofa" }, "error.entity"],
    [{ debug: "yes" }, "error.boolean"],
    [{ blank: "yes" }, "error.boolean"],
    [{ variant: "red" }, "error.variant"],
    [{ icon_position: "top" }, "error.icon_position"],
    [{ info: "average" }, "error.info"],
    [{ background: "auto" }, "error.background"],
    [{ background: {} }, "error.background"],
    [{ background: { colour: "#FFF" } }, "error.background"],
    [{ background: { color: "#FFF", picture: "/a.jpg" } }, "error.background"],
    [{ background: { color: "bluish" } }, "error.background_color"],
    [{ background: { color: { state: "x" } } }, "error.background_color"],
    [{ background: { camera: "light.porch" } }, "error.background_camera"],
    [{ background: { camera: { entity: "camera.porch" } } }, "error.background_camera"],
    [{ background: { picture: "" } }, "error.text_source"],
    [{ background: { picture: 3 } }, "error.text_source"],
    [{ ring: { value: 3, color: "greyish" } }, "error.ring_color"],
    [{ ring: { value: 3, color: ["grey", "cyan"] } }, "error.ring_color"],
    [{ background: { backdrop: "auto" } }, "error.background"],
    [{ background: { picture: "/a.png", backdrop: "bluish" } }, "error.backdrop"],
    [{ background: { picture: "/a.png", backdrop: null } }, "error.backdrop"],
    [{ background: { camera: "camera.porch", backdrop: "auto" } }, "error.backdrop_picture"],
    [{ background: { color: "cyan", backdrop: "auto" } }, "error.backdrop_picture"],
    [{ hold_action: "toggle" }, "error.action"],
    [{ tap_action: { navigation_path: "/" } }, "error.action"],
    [{ active: { state: "on" } }, "error.list"],
    [{ active: ["on"] }, "error.condition"],
    [{ active: [{ entity: 3, state: "on" }] }, "error.condition"],
    [{ active: [{ state: { a: 1 } }] }, "error.condition"],
    [{ active: [{ state: [] }] }, "error.condition"],
    [{ disabled_when: [{ condition: "numeric_state", above: 3 }] }, "error.condition_type"],
    [{ disabled_when: [{ entity: "fan.a" }] }, "error.condition_state"],
    [{ icons: [{ state: "on" }] }, "error.icon_rule"],
    [{ icons: [{ state: "on", icon: "" }] }, "error.icon_rule"],
    [{ icon_spin: [{ state: "on", duration: "fast" }] }, "error.spin_rule"],
    [{ icon_spin: [{ state: "on" }] }, "error.spin_rule"],
  ])("refuses %o with %s", (config, key) => {
    const value = config === null || Array.isArray(config) ? config : { ...base, ...config };
    expect(configProblem(value)?.key).toBe(key);
  });

  it("names the option and the entry", () => {
    expect(configProblem({ ...base, icons: [{ state: "on", icon: "a" }, { state: "x" }] })).toEqual(
      {
        key: "error.icon_rule",
        values: { option: "icons", index: "2" },
      },
    );
  });
});

describe("parseSeconds", () => {
  it.each([
    ["12s", 12],
    ["0.5s", 0.5],
    ["500ms", 0.5],
    [" 2 s ", 2],
    ["3", 3],
    [4, 4],
  ])("%o is %f s", (value, seconds) => {
    expect(parseSeconds(value)).toBe(seconds);
  });

  it.each([["0s"], [0], [-1], ["fast"], [undefined], ["1h"]])("%o is invalid", (value) => {
    expect(parseSeconds(value)).toBeUndefined();
  });
});
