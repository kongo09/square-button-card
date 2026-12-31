// The card element: registration, what it shows, and what a tap does.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HOLD_MS } from "../src/gestures";
import { STILL_REFRESH_MS } from "../src/cover";
import { CARD_TAG, SquareButtonCard } from "../src/square-button-card";
import { BUMP, cardStyles } from "../src/styles";
import type { HomeAssistant, SquareButtonCardConfig } from "../src/types";
import {
  ALARM_FLAG,
  ALEX,
  CHIME,
  entity,
  GUEST,
  makeHass,
  PAUSE_IDLE,
  PLAIN_LAMP,
  PORCH_CAM,
  PURIFIER,
  ROBIN,
  SOFA_OFF,
  SOFA_ON,
  SPOOL,
  TV,
  WALKMAN,
  withStates,
} from "./fixtures";

const TYPE = `custom:${CARD_TAG}`;
const NOW = Date.parse("2026-12-20T12:00:00Z");

async function mount(
  config: Partial<SquareButtonCardConfig>,
  hass: HomeAssistant = makeHass([
    SOFA_ON,
    PLAIN_LAMP,
    GUEST,
    ALARM_FLAG,
    CHIME,
    PURIFIER,
    TV,
    ALEX,
  ]),
): Promise<SquareButtonCard> {
  const card = document.createElement(CARD_TAG);
  card.setConfig({ type: TYPE, ...config });
  card.hass = hass;
  document.body.append(card);
  await card.updateComplete;
  return card;
}

/** An element of the card, with the properties the card sets on its parts. */
type Part = HTMLElement & { icon?: string; name?: string; entityId?: string };

const q = (card: SquareButtonCard, selector: string) =>
  card.shadowRoot?.querySelector<Part>(selector) ?? null;
const text = (card: SquareButtonCard, selector: string) =>
  q(card, selector)?.textContent.replace(/\s+/g, " ").trim();
const haCard = (card: SquareButtonCard) => {
  const element = q(card, "ha-card");
  if (!element) throw new Error("no ha-card");
  return element;
};

/** The events the card sends to Home Assistant. */
function listen() {
  const events: { type: string; detail: unknown }[] = [];
  for (const type of ["hass-action", "haptic"]) {
    document.body.addEventListener(type, (event) => {
      events.push({ type, detail: (event as CustomEvent).detail });
    });
  }
  return events;
}

const press = (card: SquareButtonCard, key = "Enter") => {
  haCard(card).dispatchEvent(new KeyboardEvent("keydown", { key, cancelable: true }));
};

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.documentElement.lang = "";
});

describe("registration", () => {
  it("registers the element and one picker entry", () => {
    expect(customElements.get(CARD_TAG)).toBe(SquareButtonCard);
    const entries = window.customCards?.filter((entry) => entry.type === CARD_TAG) ?? [];
    expect(entries).toHaveLength(1);
    const entry = entries[0];
    expect(entry?.name).toBe("Square Button Card");
    expect(entry?.preview).toBe(true);
    expect(entry?.documentationURL).toBe("https://github.com/kongo09/square-button-card");
    expect(entry?.getEntitySuggestion?.(makeHass(), "light.sofa")).toEqual({
      config: { type: TYPE, entity: "light.sofa" },
    });
  });

  it("describes itself in the language of the moment", () => {
    const entry = window.customCards?.find((item) => item.type === CARD_TAG);
    expect(entry?.description).toMatch(/^A square button/);
    document.documentElement.lang = "de";
    expect(entry?.description).toMatch(/^Eine quadratische Schaltfläche/);
  });

  it("reports its size, and starts with a light", () => {
    const card = document.createElement(CARD_TAG);
    expect(card.getCardSize()).toBe(3);
    expect(card.getGridOptions()).toEqual({ columns: 3, rows: "auto", min_columns: 2 });
    expect(SquareButtonCard.getStubConfig(makeHass([GUEST, SOFA_ON]))).toEqual({
      entity: "light.sofa",
    });
  });

  it("fills the height only when the sections view gives it rows", () => {
    const card = document.createElement(CARD_TAG);
    card.setConfig({ type: TYPE, grid_options: { rows: 2 } });
    expect(card.hasAttribute("fixed-rows")).toBe(true);
    card.setConfig({ type: TYPE });
    expect(card.hasAttribute("fixed-rows")).toBe(false);
  });

  it("rejects a broken config in the language of the page", () => {
    const card = document.createElement(CARD_TAG);
    expect(() => {
      card.setConfig({ type: TYPE, entity: "sofa" });
    }).toThrow('"sofa" is not an entity ID');
    document.documentElement.lang = "de";
    expect(() => {
      card.setConfig({ type: TYPE, entity: "sofa" });
    }).toThrow("„sofa“ ist keine Entitäts-ID");
  });

  it("points a `disabled` list to disabled_when, in the console", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const card = document.createElement(CARD_TAG);
    card.setConfig({ type: TYPE, disabled: [{ state: "off" }] } as SquareButtonCardConfig);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("use `disabled_when`"));
    warn.mockClear();
    card.setConfig({ type: TYPE });
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("what it shows", () => {
  it("shows nothing before it has Home Assistant", async () => {
    const card = document.createElement(CARD_TAG);
    card.setConfig({ type: TYPE });
    document.body.append(card);
    await card.updateComplete;
    expect(q(card, "ha-card")).toBeNull();
  });

  it("a dimmable light that is on: inverted, its brightness above its name", async () => {
    const card = await mount({ entity: "light.sofa" });
    const box = haCard(card);
    expect(box.className.trim()).toBe("inverted");
    expect(box.getAttribute("role")).toBe("button");
    expect(box.getAttribute("tabindex")).toBe("0");
    expect(box.getAttribute("aria-pressed")).toBe("true");
    expect(box.getAttribute("aria-label")).toBe("50%, Sofa");
    expect(box.hasAttribute("aria-disabled")).toBe(false);
    expect(text(card, ".label")).toBe("50%");
    expect(text(card, ".name")).toBe("Sofa");
    expect(q(card, ".icon-cell")?.dataset.colors).toBe("on");
    expect(q(card, "ha-state-icon")).not.toBeNull();
    expect(q(card, "ha-ripple")).not.toBeNull();
  });

  it("a light that is off: as usual, icon in the text colour, 0 %", async () => {
    const hass = makeHass([SOFA_OFF]);
    const card = await mount({ entity: "light.sofa", name: "Couch" }, hass);
    expect(haCard(card).className.trim()).toBe("normal");
    expect(haCard(card).getAttribute("aria-pressed")).toBe("false");
    expect(haCard(card).getAttribute("aria-label")).toBe("0%, Couch");
    expect(q(card, ".icon-cell")?.dataset.colors).toBe("plain");
    expect(text(card, ".label")).toBe("0%");
  });

  it("an alarm flag that is on is red", async () => {
    const card = await mount({ entity: "input_boolean.window_alarm", variant: "alarm" });
    expect(haCard(card).className.trim()).toBe("alarm");
    expect(q(card, ".icon-cell")?.dataset.colors).toBe("alarm");
  });

  it("a button has no on state: its icon is in the action blue", async () => {
    const card = await mount({ entity: "button.chime", icon: "mdi:bell" });
    expect(haCard(card).hasAttribute("aria-pressed")).toBe(false);
    expect(q(card, ".icon-cell")?.dataset.colors).toBe("action");
    expect(q(card, "ha-icon")?.icon).toBe("mdi:bell");
  });

  it("a person at home shows their picture, their name above the state", async () => {
    const card = await mount({ entity: "person.alex" });
    expect(q(card, "img.picture")?.getAttribute("src")).toBe("/api/image/alex.png");
    expect(text(card, ".label")).toBe("Alex");
    expect(text(card, ".name")).toBe("Home");
  });

  it("puts the icon at the top right on request, and at the left otherwise", async () => {
    const right = await mount({ entity: "light.sofa", icon_position: "right" });
    expect(haCard(right).classList.contains("icon-right")).toBe(true);
    const left = await mount({ entity: "light.sofa" });
    expect(haCard(left).classList.contains("icon-right")).toBe(false);
  });

  it("is no button when it does nothing, like a person", async () => {
    const card = await mount({ entity: "person.robin" }, makeHass([ROBIN]));
    expect(text(card, ".name")).toBe("Not home");
    expect(q(card, "ha-state-icon")).not.toBeNull();
    const box = haCard(card);
    expect(box.classList.contains("blocked")).toBe(true);
    expect(box.hasAttribute("role")).toBe(false);
    expect(box.hasAttribute("tabindex")).toBe(false);
    expect(q(card, "ha-ripple")).toBeNull();
  });

  it("an icon spins while its rule holds", async () => {
    const card = await mount({
      entity: "fan.purifier",
      icon_spin: [{ state: "on", duration: "2s" }],
    });
    const icon = q(card, ".icon");
    expect(icon?.classList.contains("spin")).toBe(true);
    expect(icon?.getAttribute("style")).toBe("--sbc-spin: 2s");
  });

  it("greys out while disabled_when holds; then only the details open", async () => {
    const events = listen();
    const card = await mount({
      entity: "fan.purifier",
      disabled_when: [{ entity: "input_boolean.guest", state: "off" }],
      hold_action: { action: "more-info" },
      double_tap_action: { action: "none" },
    });
    const box = haCard(card);
    expect(box.classList.contains("disabled")).toBe(true);
    expect(box.getAttribute("aria-disabled")).toBe("true");
    press(card);
    expect(events).toEqual([]);
  });

  it("an unavailable entity opens nothing but its details", async () => {
    vi.useFakeTimers();
    const events = listen();
    const gone = entity("switch.stars", "unavailable", { friendly_name: "Stars" });
    const card = await mount(
      {
        entity: "switch.stars",
        hold_action: { action: "more-info" },
        double_tap_action: { action: "none" },
      },
      makeHass([gone]),
    );
    expect(q(card, ".icon-cell")?.dataset.colors).toBe("unavailable");
    // Faded, like a greyed-out card.
    expect(haCard(card).classList.contains("unavailable")).toBe(true);
    expect(haCard(card).classList.contains("disabled")).toBe(false);
    press(card);
    expect(events).toEqual([]);
    haCard(card).dispatchEvent(new PointerEvent("pointerdown", { button: 0 }));
    vi.advanceTimersByTime(HOLD_MS);
    expect(events.map((event) => event.type)).toEqual(["haptic", "hass-action"]);
    expect(haCard(card).getAttribute("aria-disabled")).toBe("true");
  });

  it("an unavailable camera still runs a tap that switches it back on elsewhere", async () => {
    const events = listen();
    const toggleSwitch = {
      action: "perform-action",
      perform_action: "switch.toggle",
      target: { entity_id: "switch.porch_camera" },
    };
    const gone = entity("camera.porch", "unavailable", PORCH_CAM.attributes);
    const card = await mount(
      {
        entity: "camera.porch",
        name: " ",
        icons: [{ icon: "mdi:play", state_not: "streaming" }],
        tap_action: toggleSwitch,
      },
      makeHass([gone]),
    );
    const box = haCard(card);
    expect(box.classList.contains("unavailable")).toBe(true);
    expect(box.getAttribute("role")).toBe("button");
    expect(box.hasAttribute("aria-disabled")).toBe(false);
    expect(q(card, "ha-ripple")).not.toBeNull();
    // No picture while unavailable: the icon of the rule, faded.
    expect(q(card, ".cover")).toBeNull();
    expect(q(card, ".icon-cell ha-icon")?.icon).toBe("mdi:play");
    press(card);
    expect(events.map((event) => event.type)).toEqual(["haptic", "hass-action"]);
    expect(events[1]?.detail).toEqual({
      config: { entity: "camera.porch", tap_action: toggleSwitch },
      action: "tap",
    });
  });

  it("an unavailable entity still goes to another view", async () => {
    const events = listen();
    const gone = entity("switch.stars", "unavailable", { friendly_name: "Stars" });
    const card = await mount(
      { entity: "switch.stars", tap_action: { action: "navigate", navigation_path: "/x" } },
      makeHass([gone]),
    );
    press(card);
    expect(events.map((event) => event.type)).toEqual(["haptic", "hass-action"]);
  });

  it("an unavailable entity: an action aimed at itself waits", async () => {
    const events = listen();
    const gone = entity("camera.porch", "unavailable", PORCH_CAM.attributes);
    const card = await mount(
      {
        entity: "camera.porch",
        tap_action: {
          action: "perform-action",
          perform_action: "camera.turn_on",
          target: { entity_id: "camera.porch" },
        },
      },
      makeHass([gone]),
    );
    expect(haCard(card).getAttribute("aria-disabled")).toBe("true");
    press(card);
    expect(events).toEqual([]);
  });

  it("greyed out, an action elsewhere does not run either", async () => {
    const events = listen();
    const card = await mount({
      entity: "fan.purifier",
      disabled_when: [{ entity: "input_boolean.guest", state: "off" }],
      tap_action: { action: "navigate", navigation_path: "/x" },
    });
    expect(haCard(card).classList.contains("blocked")).toBe(true);
    press(card);
    expect(events).toEqual([]);
  });

  it("a card without an entity shows its fallback icon", async () => {
    const card = await mount({
      name: "Remote",
      tap_action: { action: "navigate", navigation_path: "/x" },
    });
    expect(q(card, "ha-icon")?.icon).toBe("mdi:gesture-tap-button");
    expect(text(card, ".name")).toBe("Remote");
  });
});

describe("a missing entity", () => {
  it("shows a warning in place of the card, and says so once in the console", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const card = await mount({ entity: "light.gone" }, makeHass([], "de"));
    expect(q(card, "ha-card.warning")?.getAttribute("role")).toBe("alert");
    expect(text(card, "ha-card.warning")).toBe("Entität nicht gefunden: light.gone");
    card.hass = makeHass([], "de");
    await card.updateComplete;
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      "square-button-card: entity not found: light.gone",
    );
  });

  it("in a condition: the card shows, the condition does not hold, the console says so", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const hass = makeHass([SOFA_ON]);
    const card = await mount(
      { entity: "light.sofa", active: [{ entity: "media_player.gone", state: "on" }] },
      hass,
    );
    expect(haCard(card).className.trim()).toBe("normal");
    card.hass = withStates(hass, entity("media_player.gone", "off"));
    await card.updateComplete;
    // Back again, and gone again: said again.
    card.hass = hass;
    await card.updateComplete;
    expect(warn.mock.calls).toEqual([
      ["square-button-card: entity not found: media_player.gone"],
      ["square-button-card: entity not found: media_player.gone"],
    ]);
  });
});

describe("actions", () => {
  it("a tap toggles the light through Home Assistant, with a haptic", async () => {
    const events = listen();
    const card = await mount({ entity: "light.sofa" });
    press(card);
    expect(events).toEqual([
      { type: "haptic", detail: "medium" },
      {
        type: "hass-action",
        detail: {
          config: { entity: "light.sofa", tap_action: { action: "toggle" } },
          action: "tap",
        },
      },
    ]);
  });

  it("a hold on a dimmable light opens the brightness popup; closing it removes it", async () => {
    vi.useFakeTimers();
    const events = listen();
    const card = await mount({ entity: "light.sofa", name: "Couch" });
    haCard(card).dispatchEvent(new PointerEvent("pointerdown", { button: 0 }));
    vi.advanceTimersByTime(HOLD_MS);
    await card.updateComplete;
    const popup = q(card, "square-button-card-popup");
    expect(popup?.entityId).toBe("light.sofa");
    expect(popup?.name).toBe("Couch");
    expect(events.map((event) => event.type)).toEqual(["haptic"]);
    popup?.dispatchEvent(new CustomEvent("closed"));
    await card.updateComplete;
    expect(q(card, "square-button-card-popup")).toBeNull();
  });

  it("names the popup after the light when the card has no name", async () => {
    vi.useFakeTimers();
    const card = await mount({ entity: "light.sofa" });
    haCard(card).dispatchEvent(new PointerEvent("pointerdown", { button: 0 }));
    vi.advanceTimersByTime(HOLD_MS);
    await card.updateComplete;
    expect(q(card, "square-button-card-popup")?.name).toBe("Sofa");

    const bare = entity("light.bare", "on", {
      brightness: 10,
      supported_color_modes: ["brightness"],
    });
    const other = await mount({ entity: "light.bare" }, makeHass([bare]));
    haCard(other).dispatchEvent(new PointerEvent("pointerdown", { button: 0 }));
    vi.advanceTimersByTime(HOLD_MS);
    await other.updateComplete;
    expect(q(other, "square-button-card-popup")?.name).toBe("");
  });

  it("closes the popup when the card leaves the page", async () => {
    vi.useFakeTimers();
    const card = await mount({ entity: "light.sofa" });
    haCard(card).dispatchEvent(new PointerEvent("pointerdown", { button: 0 }));
    vi.advanceTimersByTime(HOLD_MS);
    await card.updateComplete;
    card.remove();
    document.body.append(card);
    await card.updateComplete;
    expect(q(card, "square-button-card-popup")).toBeNull();
  });

  it("a double tap runs its own action", async () => {
    vi.useFakeTimers();
    const events = listen();
    const card = await mount({
      entity: "fan.purifier",
      double_tap_action: { action: "perform-action", perform_action: "fan.set_preset_mode" },
    });
    for (let i = 0; i < 2; i++) {
      haCard(card).dispatchEvent(new PointerEvent("pointerdown", { button: 0 }));
      haCard(card).dispatchEvent(new PointerEvent("pointerup", { button: 0 }));
    }
    vi.advanceTimersByTime(1000);
    expect(events[1]).toEqual({
      type: "hass-action",
      detail: {
        config: {
          entity: "fan.purifier",
          double_tap_action: { action: "perform-action", perform_action: "fan.set_preset_mode" },
        },
        action: "double_tap",
      },
    });
  });

  describe("the bump of a button, scene or script", () => {
    const spyOnIcon = (card: SquareButtonCard) => {
      const animate = vi.fn();
      const cell = q(card, ".icon-cell");
      if (!cell) throw new Error("no icon");
      cell.animate = animate;
      return animate;
    };
    const motion = (reduce: boolean) =>
      vi.spyOn(window, "matchMedia").mockReturnValue({ matches: reduce } as MediaQueryList);

    it("a button's icon bumps when it runs", async () => {
      const query = motion(false);
      const card = await mount({ entity: "button.chime" });
      const animate = spyOnIcon(card);
      press(card);
      expect(query).toHaveBeenCalledWith("(prefers-reduced-motion: reduce)");
      expect(animate).toHaveBeenCalledWith(BUMP.keyframes, BUMP.options);
    });

    it("a light does not bump: its state shows what happened", async () => {
      motion(false);
      const card = await mount({ entity: "light.sofa" });
      const animate = spyOnIcon(card);
      press(card);
      expect(animate).not.toHaveBeenCalled();
    });

    it("nothing moves when the user asks for less motion", async () => {
      motion(true);
      const card = await mount({ entity: "button.chime" });
      const animate = spyOnIcon(card);
      press(card);
      expect(animate).not.toHaveBeenCalled();
    });
  });

  it("does nothing for an action of none", async () => {
    const events = listen();
    const card = await mount({ entity: "light.sofa", tap_action: { action: "none" } });
    press(card);
    expect(events).toEqual([]);
  });

  it("does nothing before it has Home Assistant", () => {
    const events = listen();
    const card = document.createElement(CARD_TAG);
    card.setConfig({ type: TYPE, entity: "light.sofa" });
    document.body.append(card);
    // The card has no ha-card yet: call the handler as a key would.
    (card as unknown as { _run: (gesture: string) => void })._run("tap");
    const empty = document.createElement(CARD_TAG);
    (empty as unknown as { _run: (gesture: string) => void })._run("tap");
    expect(events).toEqual([]);
  });
});

describe("updates", () => {
  it("counting a group's lights, renders again when a member switches", async () => {
    const group = entity("light.all", "on", { entity_id: ["light.sofa", "light.plain"] });
    const hass = makeHass([group, SOFA_ON, PLAIN_LAMP, GUEST]);
    const card = await mount({ entity: "light.all", info: "count" }, hass);
    expect(text(card, ".label")).toBe("2 of 2");
    const render = vi.spyOn(card as unknown as { render: () => unknown }, "render");
    card.hass = withStates(hass, entity("input_boolean.guest", "on"));
    await card.updateComplete;
    expect(render).not.toHaveBeenCalled();
    // The group stays on, and the same object: only a member changed.
    card.hass = withStates(card.hass, entity("light.plain", "off"));
    await card.updateComplete;
    expect(text(card, ".label")).toBe("1 of 2");
  });

  it("renders again only when an entity it reads has changed", async () => {
    const hass = makeHass([SOFA_ON, GUEST, TV]);
    const card = await mount(
      { entity: "light.sofa", active: [{ entity: "media_player.tv", state: "on" }] },
      hass,
    );
    const render = vi.spyOn(card as unknown as { render: () => unknown }, "render");
    card.hass = withStates(hass, entity("input_boolean.guest", "on"));
    await card.updateComplete;
    expect(render).not.toHaveBeenCalled();

    card.hass = withStates(card.hass, entity("media_player.tv", "off"));
    await card.updateComplete;
    expect(render).toHaveBeenCalledOnce();
    expect(haCard(card).className.trim()).toBe("normal");

    // New state texts or another language: everything may read differently.
    card.hass = { ...card.hass, formatEntityState: (stateObj) => stateObj.state };
    await card.updateComplete;
    card.hass = { ...card.hass, language: "de" };
    await card.updateComplete;
    card.hass = { ...card.hass, localize: (key) => key };
    await card.updateComplete;
    // Another theme, or dark mode: a named colour may change.
    card.hass = { ...card.hass, themes: { darkMode: true } };
    await card.updateComplete;
    expect(render).toHaveBeenCalledTimes(5);
  });
});

describe("a timer", () => {
  const running = (finishes_at: string) =>
    entity("timer.pause", "active", {
      friendly_name: "Pause",
      duration: "0:10:00",
      finishes_at,
    });

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  it("shows a running ring with the minutes left, and counts them down", async () => {
    const card = await mount(
      { entity: "timer.pause" },
      makeHass([running("2026-12-20T12:05:30Z")]),
    );
    const left = q(card, "circle.left");
    expect(left?.classList.contains("running")).toBe(true);
    expect(left?.getAttribute("style")).toBe("--sbc-duration: 600s; --sbc-delay: -270s");
    expect(text(card, ".minutes")).toBe("5");
    expect(haCard(card).className.trim()).toBe("inverted");

    vi.advanceTimersByTime(31_000);
    await card.updateComplete;
    expect(text(card, ".minutes")).toBe("4");
    // The animation keeps its start: the ring is not restarted.
    expect(q(card, "circle.left")?.getAttribute("style")).toContain("--sbc-delay: -270s");
  });

  it("on a card filled with colour, its ring and minutes are in the ink, as a spool's", async () => {
    const card = await mount(
      { entity: "timer.pause", background: { color: "teal" } },
      makeHass([running("2026-12-20T12:05:30Z")]),
    );
    const box = haCard(card);
    expect(box.classList.contains("painted")).toBe(true);
    expect(box.dataset.ink).toBe("dark");
    expect(q(card, "svg.ring circle.left.running")).not.toBeNull();
    // Every ring on such a card, not only a level, and the timer's minutes.
    const rules = cardStyles.cssText.replace(/\s+/g, " ");
    expect(rules).toContain(
      "ha-card.painted .ring .left { stroke: var(--sbc-ring, var(--sbc-ink)); }",
    );
    expect(rules).toContain("ha-card.painted .ring .track { opacity: 0.3; }");
    expect(rules).toContain(
      "ha-card.painted .minutes, ha-card.painted .level-text { color: var(--sbc-ring, var(--sbc-ink)); }",
    );
  });

  it("starts the ring anew when the timer is restarted", async () => {
    const hass = makeHass([running("2026-12-20T12:05:00Z")]);
    const card = await mount({ entity: "timer.pause" }, hass);
    card.hass = withStates(hass, running("2026-12-20T12:10:00Z"));
    await card.updateComplete;
    expect(q(card, "circle.left")?.getAttribute("style")).toContain("--sbc-delay: 0s");
  });

  it("shows a paused ring where it stopped, and no ring when idle or switched off", async () => {
    const paused = entity("timer.pause", "paused", { duration: "0:10:00", remaining: "0:02:30" });
    const card = await mount({ entity: "timer.pause" }, makeHass([paused]));
    expect(q(card, "svg.ring")?.classList.contains("paused")).toBe(true);
    expect(q(card, "circle.left")?.getAttribute("style")).toBe("stroke-dashoffset: 75");
    expect(text(card, ".minutes")).toBe("2");

    const idle = await mount({ entity: "timer.pause" }, makeHass([PAUSE_IDLE]));
    expect(q(idle, "svg.ring")).toBeNull();

    const off = await mount(
      { entity: "timer.pause", timer_ring: false },
      makeHass([running("2026-12-20T12:05:00Z")]),
    );
    expect(q(off, "svg.ring")).toBeNull();
  });

  it("stops counting when it leaves the page", async () => {
    const card = await mount(
      { entity: "timer.pause" },
      makeHass([running("2026-12-20T12:05:30Z")]),
    );
    card.remove();
    const update = vi.spyOn(card, "requestUpdate");
    vi.advanceTimersByTime(120_000);
    expect(update).not.toHaveBeenCalled();
  });
});

describe("diagnostics", () => {
  function clipboard(writeText: (text: string) => Promise<void>) {
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  }

  it("shows what the card sees, to copy", async () => {
    vi.useFakeTimers();
    const writeText = vi.fn(() => Promise.resolve());
    clipboard(writeText);
    const card = await mount({ entity: "light.sofa", debug: true });
    expect(text(card, "ha-card.debug pre")).toContain("entity: light.sofa = on");
    const button = q(card, "ha-card.debug button");
    expect(button?.textContent.trim()).toBe("Copy");
    button?.click();
    expect(writeText).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("light.sofa"));
    await Promise.resolve();
    await card.updateComplete;
    expect(text(card, "ha-card.debug button")).toBe("Copied");
    vi.advanceTimersByTime(2000);
    await card.updateComplete;
    expect(text(card, "ha-card.debug button")).toBe("Copy");
  });

  it("stays quiet without a clipboard, and shows for a missing entity too", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    clipboard(() => Promise.reject(new Error("no clipboard")));
    const card = await mount({ entity: "light.gone", debug: true }, makeHass([]));
    expect(q(card, "ha-card.warning")).not.toBeNull();
    q(card, "ha-card.debug button")?.click();
    await Promise.resolve();
    await card.updateComplete;
    expect(text(card, "ha-card.debug button")).toBe("Copy");
    expect(warn).toHaveBeenCalled();
  });
});

describe("the icon variant", () => {
  it("on: the card stays as it is, only the icon takes the accent", async () => {
    const card = await mount({ entity: "light.sofa", variant: "icon" });
    expect(haCard(card).className.trim()).toBe("normal");
    expect(haCard(card).getAttribute("aria-pressed")).toBe("true");
    expect(q(card, ".icon-cell")?.dataset.colors).toBe("accent");
  });
});

describe("a ring and blinking of the card's own", () => {
  const BATTERY = entity("sensor.phone_battery", "42", { friendly_name: "Phone" });

  it("a battery as a ring, with its level in the middle and for a screen reader", async () => {
    const card = await mount(
      { entity: BATTERY.entity_id, ring: { value: { entity: BATTERY.entity_id } } },
      makeHass([BATTERY]),
    );
    expect(q(card, ".icon-cell .ring.level .left")?.getAttribute("style")).toBe(
      "stroke-dashoffset: 58",
    );
    expect(text(card, ".level-text")).toBe("42");
    expect(q(card, ".ring.level")?.hasAttribute("style")).toBe(false);
    expect(haCard(card).getAttribute("aria-label")).toBe("Phone, 42");
    expect(haCard(card).classList.contains("painted")).toBe(false);
  });

  it("a ring in a colour of its own, its text too, also on a coloured card", async () => {
    const card = await mount(
      {
        entity: BATTERY.entity_id,
        ring: { value: { entity: BATTERY.entity_id }, color: "grey" },
        background: { color: "white" },
      },
      makeHass([BATTERY]),
    );
    const grey = "--sbc-ring: var(--grey-color, #9E9E9E)";
    expect(q(card, ".ring.level")?.getAttribute("style")).toBe(grey);
    expect(q(card, ".level-text")?.getAttribute("style")).toBe(grey);
    expect(cardStyles.cssText).toContain("stroke: var(--sbc-ring, var(--sbc-accent))");
    expect(cardStyles.cssText).toContain("stroke: var(--sbc-ring, var(--sbc-ink))");
  });

  it("a ring without text", async () => {
    const card = await mount(
      { entity: BATTERY.entity_id, ring: { value: { entity: BATTERY.entity_id }, text: "none" } },
      makeHass([BATTERY]),
    );
    expect(q(card, ".level-text")).toBeNull();
    expect(haCard(card).getAttribute("aria-label")).toBe("Phone, 42%");
  });

  it("the icon blinks while the conditions hold", async () => {
    const card = await mount(
      { entity: BATTERY.entity_id, blink: [{ state: "42" }] },
      makeHass([BATTERY]),
    );
    expect(q(card, ".icon-cell .icon.blink")).not.toBeNull();
  });

  it("the popup takes the entity's name when the card's name comes from Home Assistant", async () => {
    const card = await mount(
      { entity: "light.sofa", name: { attribute: "friendly_name" } },
      makeHass([SOFA_ON]),
    );
    expect(text(card, ".name")).toBe("Sofa");
  });
});

describe("a spool of filament", () => {
  it("fills the card with its colour, and shows the part left as a ring", async () => {
    const card = await mount({ entity: SPOOL.entity_id }, makeHass([SPOOL]));
    const box = haCard(card);
    expect(box.classList.contains("painted")).toBe(true);
    expect(box.dataset.ink).toBe("light");
    expect(box.getAttribute("style")).toBe("--sbc-paint: #042F56");
    expect(q(card, ".icon-cell .ring.level .left")?.getAttribute("style")).toBe(
      "stroke-dashoffset: 32",
    );
    expect(text(card, ".level-text")).toBe("68");
    expect(text(card, ".label")).toBe("PLA Matte");
    expect(text(card, ".name")).toBe("Dark Blue");
    expect(box.getAttribute("aria-label")).toBe("PLA Matte, Dark Blue, 68%");
    expect(box.classList.contains("halo")).toBe(false);
    expect(q(card, ".ring.blink")).toBeNull();
  });

  it("the spool in use: its ring blinks, and the label says so", async () => {
    const feeding = entity(SPOOL.entity_id, SPOOL.state, { ...SPOOL.attributes, active: true });
    const card = await mount({ entity: SPOOL.entity_id }, makeHass([feeding], "de"));
    const box = haCard(card);
    expect(q(card, ".icon-cell .ring.level.blink")).not.toBeNull();
    expect(box.getAttribute("aria-label")).toBe("PLA Matte, Dark Blue, 68\u00a0%, in Verwendung");
  });

  it("a gradient from white to black: the ink gets a halo", async () => {
    const panda = entity(SPOOL.entity_id, SPOOL.state, {
      ...SPOOL.attributes,
      cols: ["#FFFFFFFF", "#000000FF"],
    });
    const card = await mount({ entity: SPOOL.entity_id }, makeHass([panda]));
    expect(haCard(card).classList.contains("halo")).toBe(true);
    expect(haCard(card).getAttribute("style")).toBe(
      "--sbc-paint: linear-gradient(135deg, #FFFFFF, #000000)",
    );
  });

  it("the part left unknown: the sensor's icon, in the ink", async () => {
    const unknown = entity(SPOOL.entity_id, SPOOL.state, { ...SPOOL.attributes, remain: -1 });
    const card = await mount({ entity: SPOOL.entity_id }, makeHass([unknown]));
    expect(q(card, ".ring")).toBeNull();
    expect(q(card, ".icon-cell .icon")?.dataset.colors).toBe("ink");
    expect(haCard(card).getAttribute("aria-label")).toBe("PLA Matte, Dark Blue");
  });

  it("an empty slot: the usual card, without the filament's colour", async () => {
    const empty = entity(SPOOL.entity_id, "Empty", { ...SPOOL.attributes, empty: true });
    const card = await mount({ entity: SPOOL.entity_id }, makeHass([empty]));
    const box = haCard(card);
    expect(box.classList.contains("painted")).toBe(false);
    expect(box.hasAttribute("style")).toBe(false);
    expect(box.hasAttribute("data-ink")).toBe(false);
  });
});

describe("a background of one's own", () => {
  it("a light's colour fills the card while it is on; it does not invert", async () => {
    const lamp = entity("light.desk", "on", { friendly_name: "Desk", rgb_color: [255, 128, 0] });
    const config = { entity: "light.desk", background: { color: { attribute: "rgb_color" } } };
    const card = await mount(config, makeHass([lamp]));
    const box = haCard(card);
    expect(box.classList.contains("painted")).toBe(true);
    expect(box.classList.contains("inverted")).toBe(false);
    expect(box.getAttribute("style")).toBe("--sbc-paint: #FF8000");
    expect(q(card, ".icon-cell")?.dataset.colors).toBe("ink");
  });

  it("a named colour as the theme has it, with the ink that reads on it", async () => {
    const card = await mount({ name: "Party", background: { color: "primary" } });
    const box = haCard(card);
    expect(box.getAttribute("style")).toBe("--sbc-paint: var(--primary-color, #009AC7)");
    expect(box.dataset.ink).toBe("dark");
    // A theme with a dark primary: the card reads it from its styles.
    card.style.setProperty("--primary-color", "#1A237E");
    card.hass = { ...card.hass, themes: { theme: "navy" } } as HomeAssistant;
    await card.updateComplete;
    expect(haCard(card).dataset.ink).toBe("light");
  });

  it("a picture on a light's card, in grey while the light is off", async () => {
    const config = { entity: "light.sofa", background: { picture: "/local/hall.jpg" } };
    const card = await mount(config, makeHass([SOFA_OFF]));
    expect(q(card, ".cover")?.dataset.kind).toBe("picture");
    expect(q(card, ".cover.grey")).not.toBeNull();
    expect(q(card, ".cover img")?.getAttribute("src")).toBe("/local/hall.jpg");
  });
});

describe("a backdrop behind a picture", () => {
  const PRINT = "/api/image_proxy/image.print?token=t1";
  const print = (address = PRINT) =>
    entity("image.print", "2026-12-20T11:00:00+00:00", { entity_picture: address });
  const config = {
    name: "Print",
    background: { picture: { entity: "image.print" }, backdrop: "auto" },
  };
  const LIGHT = "--sbc-backdrop: #E0E0E0";
  const DARK = "--sbc-backdrop: #1C1C1C";
  const THEME = "--sbc-backdrop: var(--sbc-card)";

  /** The canvas gives these pixels: red, green, blue and opacity in a row. */
  const canvas = (...data: number[]) => {
    const read = vi.fn(() => ({ data }));
    const context = { drawImage: vi.fn(), getImageData: read };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as never);
    return read;
  };
  const load = async (card: SquareButtonCard) => {
    q(card, ".cover img")?.dispatchEvent(new Event("load"));
    await card.updateComplete;
  };
  const style = (card: SquareButtonCard) => q(card, ".cover")?.getAttribute("style");

  it("without one, the cover is as it was, and no picture is read", async () => {
    const read = canvas(0, 0, 0, 255);
    const plain = { ...config, background: { picture: { entity: "image.print" } } };
    const card = await mount(plain, makeHass([print()]));
    await load(card);
    expect(q(card, ".cover")?.hasAttribute("style")).toBe(false);
    expect(q(card, ".cover")?.hasAttribute("data-ink")).toBe(false);
    expect(read).not.toHaveBeenCalled();
  });

  it("a colour, which stays while the picture is in grey", async () => {
    const own = { picture: "/local/print.png", backdrop: "white" };
    const card = await mount({ entity: "light.sofa", background: own }, makeHass([SOFA_OFF]));
    expect(q(card, ".cover")?.classList.contains("grey")).toBe(true);
    expect(style(card)).toBe("--sbc-backdrop: var(--white-color, #FFFFFF)");
    expect(q(card, ".cover")?.dataset.ink).toBe("dark");
    expect(cardStyles.cssText).toMatch(/\.cover\.grey \{\s*background: var\(--sbc-backdrop,/);
    expect(cardStyles.cssText).not.toMatch(/\.cover\.grey \{[^}]*(filter|opacity)/);
  });

  it("auto: light behind a dark picture, dark behind a light one", async () => {
    canvas(20, 20, 20, 255, 255, 255, 255, 0);
    const dark = await mount(config, makeHass([print()]));
    // Until the picture is there, the theme's card background.
    expect(style(dark)).toBe(THEME);
    await load(dark);
    expect(style(dark)).toBe(LIGHT);
    expect(q(dark, ".cover")?.dataset.ink).toBe("dark");

    canvas(240, 240, 240, 255, 0, 0, 0, 0);
    const light = await mount(config, makeHass([print()]));
    await load(light);
    expect(style(light)).toBe(DARK);
    expect(q(light, ".cover")?.dataset.ink).toBe("light");
  });

  it("auto: the theme's card background behind a picture transparent all over", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    canvas(0, 0, 0, 0);
    const card = await mount(config, makeHass([print()]));
    await load(card);
    expect(style(card)).toBe(THEME);
    expect(warn).not.toHaveBeenCalled();
  });

  it("auto: a picture that cannot be read, the theme's card background and one message", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    canvas().mockImplementation(() => {
      throw new Error("tainted");
    });
    const card = await mount(config, makeHass([print()]));
    for (const address of [PRINT, "https://example.com/a.png", "https://example.com/b.png"]) {
      card.hass = makeHass([print(address)]);
      await card.updateComplete;
      await load(card);
      card.requestUpdate();
      await card.updateComplete;
      expect(style(card)).toBe(THEME);
    }
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0]?.[0]).toContain("does not let the card read the picture");
  });

  it("auto: read once per address, the last backdrop kept while the next loads", async () => {
    const first = canvas(20, 20, 20, 255);
    const card = await mount(config, makeHass([print()]));
    await load(card);
    await load(card);
    card.requestUpdate();
    await card.updateComplete;
    expect(first).toHaveBeenCalledOnce();

    const second = canvas(240, 240, 240, 255);
    card.hass = makeHass([print("/api/image_proxy/image.print?token=t2")]);
    await card.updateComplete;
    expect(second).not.toHaveBeenCalled();
    expect(style(card)).toBe(LIGHT);
    await load(card);
    expect(second).toHaveBeenCalledOnce();
    expect(style(card)).toBe(DARK);
  });

  it("auto: read again when an image entity's picture changes behind the same token", async () => {
    canvas(20, 20, 20, 255);
    const card = await mount(config, makeHass([print()]));
    await load(card);
    const before = q(card, ".cover img")?.getAttribute("src");
    canvas(240, 240, 240, 255);
    card.hass = makeHass([
      entity("image.print", "2026-12-20T11:30:00+00:00", { entity_picture: PRINT }),
    ]);
    await card.updateComplete;
    expect(q(card, ".cover img")?.getAttribute("src")).not.toBe(before);
    await load(card);
    expect(style(card)).toBe(DARK);
  });

  it("auto: set in the editor for a picture that is there already", async () => {
    canvas(20, 20, 20, 255);
    const plain = { ...config, background: { picture: { entity: "image.print" } } };
    const card = await mount(plain, makeHass([print()]));
    await load(card);
    card.setConfig({ type: TYPE, ...config });
    await card.updateComplete;
    expect(style(card)).toBe(LIGHT);
  });
});

describe("a picture over the card", () => {
  const cover = (card: SquareButtonCard) => q(card, ".cover img");

  it("a media player that plays: its cover art over the whole card, the text on top", async () => {
    const card = await mount({ entity: "media_player.walkman" }, makeHass([WALKMAN]));
    const box = haCard(card);
    expect(box.classList.contains("covered")).toBe(true);
    expect(box.getAttribute("aria-pressed")).toBe("true");
    expect(q(card, ".cover")?.dataset.kind).toBe("art");
    expect(q(card, ".cover")?.classList.contains("grey")).toBe(false);
    expect(cover(card)?.getAttribute("src")).toBe(WALKMAN.attributes.entity_picture);
    expect(cover(card)?.getAttribute("alt")).toBe("");
    expect(q(card, ".icon-cell .icon")).toBeNull();
    expect(text(card, ".name")).toBe("Walkman");
    expect(q(card, ".cover")?.classList.contains("shade")).toBe(true);
  });

  it("no name to show: the picture alone, without the shade at its foot", async () => {
    const card = await mount({ entity: "media_player.walkman", name: " " }, makeHass([WALKMAN]));
    expect(q(card, ".cover")?.classList.contains("shade")).toBe(false);
    expect(text(card, ".name")).toBe("");
    expect(haCard(card).hasAttribute("aria-label")).toBe(false);
  });

  it("paused: its cover art stays, greyed out", async () => {
    const paused = entity("media_player.walkman", "paused", WALKMAN.attributes);
    const card = await mount({ entity: "media_player.walkman" }, makeHass([paused]));
    expect(haCard(card).classList.contains("covered")).toBe(true);
    expect(haCard(card).getAttribute("aria-pressed")).toBe("false");
    expect(q(card, ".cover")?.classList.contains("grey")).toBe(true);
    expect(cover(card)?.getAttribute("src")).toBe(WALKMAN.attributes.entity_picture);
  });

  it("stopped without a picture: the icon as usual", async () => {
    const stopped = entity("media_player.walkman", "idle", { friendly_name: "Walkman" });
    const card = await mount({ entity: "media_player.walkman" }, makeHass([stopped]));
    expect(haCard(card).classList.contains("covered")).toBe(false);
    expect(cover(card)).toBeNull();
    expect(q(card, "ha-state-icon")).not.toBeNull();
  });

  it("a tap plays or pauses, a hold opens the details", async () => {
    vi.useFakeTimers();
    const events = listen();
    const card = await mount({ entity: "media_player.walkman" }, makeHass([WALKMAN]));
    press(card);
    haCard(card).dispatchEvent(new PointerEvent("pointerdown", { button: 0 }));
    vi.advanceTimersByTime(HOLD_MS);
    expect(events.filter((event) => event.type === "hass-action")).toEqual([
      {
        type: "hass-action",
        detail: {
          config: {
            entity: "media_player.walkman",
            tap_action: {
              action: "perform-action",
              perform_action: "media_player.media_play_pause",
              target: { entity_id: "media_player.walkman" },
            },
          },
          action: "tap",
        },
      },
      {
        type: "hass-action",
        detail: {
          config: { entity: "media_player.walkman", hold_action: { action: "more-info" } },
          action: "hold",
        },
      },
    ]);
  });

  it("a picture that does not load gives way to the icon, until its address changes", async () => {
    const hass = makeHass([WALKMAN]);
    const card = await mount({ entity: "media_player.walkman" }, hass);
    cover(card)?.dispatchEvent(new Event("error"));
    await card.updateComplete;
    expect(cover(card)).toBeNull();
    expect(haCard(card).classList.contains("covered")).toBe(false);
    expect(q(card, "ha-state-icon")).not.toBeNull();

    const next = entity("media_player.walkman", "playing", {
      ...WALKMAN.attributes,
      entity_picture: "/api/media_player_proxy/media_player.walkman?token=t1&cache=c2",
    });
    card.hass = withStates(hass, next);
    await card.updateComplete;
    expect(cover(card)?.getAttribute("src")).toBe(next.attributes.entity_picture);
  });

  it("a camera that streams: its live stream", async () => {
    const card = await mount({ entity: "camera.porch" }, makeHass([PORCH_CAM]));
    expect(q(card, ".cover")?.dataset.kind).toBe("live");
    expect(cover(card)?.getAttribute("src")).toBe("/api/camera_proxy_stream/camera.porch?token=t1");
    expect(q(card, ".icon-cell .icon")).toBeNull();
  });

  it("an icon of the card's own is drawn over the picture, the entity's own is not", async () => {
    const config = {
      entity: "camera.porch",
      icons: [{ icon: "mdi:play", state_not: "streaming" }],
    };
    const idle = entity("camera.porch", "idle", PORCH_CAM.attributes);
    const card = await mount(config, makeHass([idle]));
    expect(q(card, ".cover")?.dataset.kind).toBe("still");
    expect(q(card, ".cover")?.classList.contains("grey")).toBe(true);
    expect(q(card, ".icon-cell ha-icon")?.icon).toBe("mdi:play");
    expect(q(card, ".icon-cell ha-state-icon")).toBeNull();

    card.hass = makeHass([PORCH_CAM]);
    await card.updateComplete;
    expect(q(card, ".cover")?.dataset.kind).toBe("live");
    expect(q(card, ".cover")?.classList.contains("grey")).toBe(false);
    expect(q(card, ".icon-cell .icon")).toBeNull();
  });

  it("a camera that is idle: its still image, fetched anew every 10 seconds", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    const idle = entity("camera.porch", "idle", PORCH_CAM.attributes);
    const card = await mount({ entity: "camera.porch" }, makeHass([idle]));
    const first = cover(card)?.getAttribute("src");
    expect(first).toMatch(/^\/api\/camera_proxy\/camera\.porch\?token=t1&time=\d+$/);
    vi.advanceTimersByTime(STILL_REFRESH_MS + 100);
    await card.updateComplete;
    const second = cover(card)?.getAttribute("src");
    expect(second).not.toBe(first);
    expect(second).toMatch(/&time=\d+$/);
  });

  it("show_picture: false keeps the icon", async () => {
    const card = await mount(
      { entity: "camera.porch", show_picture: false },
      makeHass([PORCH_CAM]),
    );
    expect(cover(card)).toBeNull();
    expect(q(card, "ha-state-icon")).not.toBeNull();
  });

  it("off the page, the stream stops and nothing is fetched; back on, it loads again", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    const card = await mount({ entity: "camera.porch" }, makeHass([PORCH_CAM]));
    const img = cover(card);
    card.remove();
    await card.updateComplete;
    expect(img?.hasAttribute("src")).toBe(false);
    document.body.append(card);
    await card.updateComplete;
    expect(cover(card)?.getAttribute("src")).toBe("/api/camera_proxy_stream/camera.porch?token=t1");

    const idle = entity("camera.porch", "idle", PORCH_CAM.attributes);
    const still = await mount({ entity: "camera.porch" }, makeHass([idle]));
    still.remove();
    await still.updateComplete;
    const update = vi.spyOn(still, "requestUpdate");
    vi.advanceTimersByTime(60_000);
    expect(update).not.toHaveBeenCalled();
  });
});

describe("a blank card", () => {
  it("takes the room of a card and shows nothing: no card, no button, nothing to read", async () => {
    const card = await mount({ blank: true });
    const blank = q(card, ".blank");
    expect(blank).not.toBeNull();
    expect(blank?.getAttribute("aria-hidden")).toBe("true");
    expect(blank?.classList.contains("preview")).toBe(false);
    expect(q(card, "ha-card")).toBeNull();
    expect(q(card, "[role=button]")).toBeNull();
    expect(q(card, "[tabindex]")).toBeNull();
  });

  it("ignores everything else it names, without a warning for a missing entity", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const card = await mount({ blank: true, entity: "light.gone", name: "X", debug: true });
    expect(q(card, ".blank")).not.toBeNull();
    expect(q(card, ".warning")).toBeNull();
    expect(q(card, ".debug")).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it("needs nothing from Home Assistant", async () => {
    const card = document.createElement(CARD_TAG);
    card.setConfig({ type: TYPE, blank: true });
    document.body.append(card);
    await card.updateComplete;
    expect(q(card, ".blank")).not.toBeNull();
  });

  it("is outlined while the dashboard is edited", async () => {
    const card = await mount({ blank: true });
    card.preview = true;
    await card.updateComplete;
    expect(q(card, ".blank")?.classList.contains("preview")).toBe(true);
  });
});
