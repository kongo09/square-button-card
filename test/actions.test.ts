import { describe, expect, it } from "vitest";
import {
  actionFor,
  allowedWhenBlocked,
  changesSomething,
  defaultAction,
  hasAction,
  NONE,
  POPUP_ACTION,
} from "../src/actions";
import { card, entity, PLAIN_LAMP, PORCH_CAM, SOFA_ON, WALKMAN } from "./fixtures";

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

  it.each(["timer.a", "vacuum.a", "sensor.a", "camera.a"])("%s opens the details", (id) => {
    expect(defaultAction("tap", id, undefined)).toEqual({ action: "more-info" });
  });

  it("a media player plays or pauses", () => {
    expect(defaultAction("tap", "media_player.walkman", WALKMAN)).toEqual({
      action: "perform-action",
      perform_action: "media_player.media_play_pause",
      target: { entity_id: "media_player.walkman" },
    });
  });

  it("a media player that cannot play or pause, or is gone, opens the details", () => {
    const library = entity("media_player.library", "playing", { supported_features: 4325376 });
    expect(defaultAction("tap", "media_player.library", library)).toEqual({
      action: "more-info",
    });
    expect(defaultAction("tap", "media_player.gone", undefined)).toEqual({
      action: "more-info",
    });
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

  it.each([
    ["light.plain", PLAIN_LAMP],
    ["light.a", entity("light.a", "unavailable")],
    ["light.gone", undefined],
    ["switch.a", entity("switch.a", "on")],
    ["button.a", entity("button.a", "unknown")],
    ["timer.a", entity("timer.a", "idle")],
    ["person.a", undefined],
  ])("%s does nothing on hold: nothing is set for it", (id, stateObj) => {
    expect(defaultAction("hold", id, stateObj)).toEqual(NONE);
  });

  it("a media player opens its details, with every control, whatever it can do", () => {
    expect(defaultAction("hold", "media_player.walkman", WALKMAN)).toEqual({
      action: "more-info",
    });
    expect(defaultAction("hold", "media_player.gone", undefined)).toEqual({
      action: "more-info",
    });
  });

  it("a camera does nothing on hold: a tap opens its details", () => {
    expect(defaultAction("hold", "camera.porch", PORCH_CAM)).toEqual(NONE);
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

  it("the slider set for something that cannot be dimmed is no action", () => {
    const popup = { action: POPUP_ACTION };
    expect(
      actionFor(card({ entity: "light.plain", hold_action: popup }), "hold", PLAIN_LAMP),
    ).toEqual(NONE);
    expect(actionFor(card({ entity: "switch.a", hold_action: popup }), "hold", undefined)).toEqual(
      NONE,
    );
    expect(actionFor(card({ entity: "light.sofa", hold_action: popup }), "hold", SOFA_ON)).toBe(
      popup,
    );
  });
});

describe("helpers", () => {
  it("hasAction", () => {
    expect(hasAction(NONE)).toBe(false);
    expect(hasAction({ action: "toggle" })).toBe(true);
  });

  it.each(["toggle", "perform-action", "call-service", "assist", POPUP_ACTION])(
    "changesSomething: %s does",
    (action) => {
      expect(changesSomething({ action })).toBe(true);
    },
  );

  it.each(["none", "more-info", "navigate", "url"])("changesSomething: %s only shows", (action) => {
    expect(changesSomething({ action })).toBe(false);
  });

  it("only the details dialog runs on a blocked card", () => {
    expect(allowedWhenBlocked({ action: "more-info" })).toBe(true);
    expect(allowedWhenBlocked({ action: "toggle" })).toBe(false);
  });
});
