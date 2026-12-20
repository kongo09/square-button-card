import { describe, expect, it } from "vitest";
import {
  actionFor,
  allowedWhenBlocked,
  defaultAction,
  hasAction,
  NONE,
  POPUP_ACTION,
} from "../src/actions";
import { card, entity, PLAIN_LAMP, SOFA_ON } from "./fixtures";

describe("default tap per domain (spec 3.1)", () => {
  it.each(["light.a", "switch.a", "input_boolean.a", "fan.a", "climate.a", "humidifier.a"])(
    "%s toggles",
    (id) => {
      expect(defaultAction("tap", id, undefined)).toEqual({ action: "toggle" });
    },
  );

  it.each([
    ["button.a", "button.press"],
    ["input_button.a", "input_button.press"],
    ["scene.a", "scene.turn_on"],
    ["script.a", "script.turn_on"],
  ])("%s performs %s on itself", (id, action) => {
    expect(defaultAction("tap", id, undefined)).toEqual({
      action: "perform-action",
      perform_action: action,
      target: { entity_id: id },
    });
  });

  it.each(["person.a", "device_tracker.a"])("%s does nothing", (id) => {
    expect(defaultAction("tap", id, undefined)).toEqual(NONE);
  });

  it.each(["timer.a", "vacuum.a", "sensor.a"])("%s opens the details", (id) => {
    expect(defaultAction("tap", id, undefined)).toEqual({ action: "more-info" });
  });

  it("without entity nothing happens", () => {
    expect(defaultAction("tap", undefined, undefined)).toEqual(NONE);
    expect(defaultAction("hold", undefined, undefined)).toEqual(NONE);
  });
});

describe("default hold and double tap", () => {
  it("a dimmable light opens the brightness popup", () => {
    expect(defaultAction("hold", "light.sofa", SOFA_ON)).toEqual({ action: POPUP_ACTION });
  });

  it("a light without brightness, and other entities, open the details", () => {
    expect(defaultAction("hold", "light.plain", PLAIN_LAMP)).toEqual({ action: "more-info" });
    expect(defaultAction("hold", "switch.a", entity("switch.a", "on"))).toEqual({
      action: "more-info",
    });
  });

  it("a person does nothing on hold", () => {
    expect(defaultAction("hold", "person.a", undefined)).toEqual(NONE);
  });

  it("double tap does nothing by default", () => {
    expect(defaultAction("double_tap", "light.sofa", SOFA_ON)).toEqual(NONE);
  });
});

describe("actionFor", () => {
  it("takes the config's action", () => {
    const action = { action: "navigate", navigation_path: "/remote" };
    expect(actionFor(card({ tap_action: action }), "tap", undefined)).toBe(action);
  });

  it("replaces the popup with any hold_action, none included", () => {
    expect(actionFor(card({ entity: "light.sofa", hold_action: NONE }), "hold", SOFA_ON)).toEqual(
      NONE,
    );
  });

  it("falls back to the default; an empty entity counts as none", () => {
    expect(actionFor(card({ entity: "light.sofa" }), "hold", SOFA_ON).action).toBe(POPUP_ACTION);
    expect(actionFor(card({ entity: "" }), "tap", undefined)).toEqual(NONE);
  });
});

describe("helpers", () => {
  it("hasAction", () => {
    expect(hasAction(NONE)).toBe(false);
    expect(hasAction({ action: "toggle" })).toBe(true);
  });

  it("only the details dialog runs on a blocked card", () => {
    expect(allowedWhenBlocked({ action: "more-info" })).toBe(true);
    expect(allowedWhenBlocked({ action: "toggle" })).toBe(false);
  });
});
