// The brightness popup: the slider, its keys, and the ways to close it.

import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import {
  KEY_COMMIT_MS,
  percentAt,
  percentForKey,
  POPUP_TAG,
  SWIPE_CLOSE_PX,
  type SquareButtonCardPopup,
} from "../src/popup";
import type { HomeAssistant } from "../src/types";
import { makeHass, SOFA_OFF, SOFA_ON } from "./fixtures";

describe("percentAt", () => {
  const rect = { top: 100, height: 200 };

  it("is 100 at the top and 0 at the bottom, rounded", () => {
    expect(percentAt(100, rect)).toBe(100);
    expect(percentAt(300, rect)).toBe(0);
    expect(percentAt(250, rect)).toBe(25);
    expect(percentAt(201, rect)).toBe(50);
  });

  it("stays between 0 and 100, also for a slider without height", () => {
    expect(percentAt(0, rect)).toBe(100);
    expect(percentAt(900, rect)).toBe(0);
    expect(percentAt(150, { top: 0, height: 0 })).toBe(0);
  });
});

describe("percentForKey", () => {
  it("steps by one, by ten, and jumps to the ends", () => {
    expect(percentForKey("ArrowUp", 50)).toBe(51);
    expect(percentForKey("ArrowRight", 50)).toBe(51);
    expect(percentForKey("ArrowDown", 50)).toBe(49);
    expect(percentForKey("ArrowLeft", 50)).toBe(49);
    expect(percentForKey("PageUp", 95)).toBe(100);
    expect(percentForKey("PageDown", 5)).toBe(0);
    expect(percentForKey("Home", 50)).toBe(0);
    expect(percentForKey("End", 50)).toBe(100);
    expect(percentForKey("a", 50)).toBeUndefined();
  });
});

describe("popup", () => {
  let hass: HomeAssistant;
  let call: Mock<HomeAssistant["callService"]>;
  let closed: number;

  async function mount(open = true, entityId: string | undefined = "light.sofa") {
    const popup = document.createElement(POPUP_TAG);
    popup.hass = hass;
    popup.entityId = entityId;
    popup.name = "Sofa";
    popup.open = open;
    popup.addEventListener("closed", () => (closed += 1));
    document.body.append(popup);
    await popup.updateComplete;
    return popup;
  }

  const part = (popup: SquareButtonCardPopup, selector: string): HTMLElement => {
    const element = popup.shadowRoot?.querySelector<HTMLElement>(selector);
    if (!element) throw new Error(`no ${selector}`);
    return element;
  };
  const dialogOf = (popup: SquareButtonCardPopup) => part(popup, "dialog") as HTMLDialogElement;

  const pointer = (type: string, clientY: number, target: Element) => {
    target.dispatchEvent(
      new PointerEvent(type, { clientY, pointerId: 1, bubbles: true, composed: true }),
    );
  };

  /** The slider is 200 px high, from 100 to 300. */
  function slider(popup: SquareButtonCardPopup) {
    const element = part(popup, ".slider");
    element.getBoundingClientRect = () => ({ top: 100, height: 200 }) as DOMRect;
    return element;
  }

  beforeEach(() => {
    call = vi.fn(() => Promise.resolve());
    hass = { ...makeHass([SOFA_ON]), callService: call };
    closed = 0;
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.useRealTimers();
  });

  it("opens as a modal dialog with the light's name and brightness", async () => {
    const popup = await mount();
    const dialog = dialogOf(popup);
    expect(dialog.open).toBe(true);
    expect(dialog.getAttribute("aria-label")).toBe("Brightness of Sofa");
    expect(part(popup, ".name").textContent).toBe("Sofa");
    expect(part(popup, ".value").textContent).toBe("50%");
    const bar = part(popup, ".slider");
    expect(bar.getAttribute("role")).toBe("slider");
    expect(bar.getAttribute("aria-valuenow")).toBe("50");
    expect(bar.getAttribute("aria-valuetext")).toBe("50%");
    expect(part(popup, ".fill").getAttribute("style")).toBe("height: 50%");
    expect(part(popup, ".close").textContent.trim()).toBe("Close");
  });

  it("shows nothing while closed, and closes the dialog when told to", async () => {
    const popup = await mount(false);
    expect(popup.shadowRoot?.querySelector(".panel")).toBeNull();
    popup.open = true;
    await popup.updateComplete;
    expect(dialogOf(popup).open).toBe(true);
    popup.open = false;
    await popup.updateComplete;
    expect(dialogOf(popup).open).toBe(false);
  });

  it("shows 0 for a light that is off, or not there", async () => {
    hass = makeHass([SOFA_OFF]);
    expect((await mount()).value).toBe(0);
    expect((await mount(true, "light.gone")).value).toBe(0);
    expect((await mount(true, "")).value).toBe(0);
  });

  it("sets the brightness where the slider is let go", async () => {
    const popup = await mount();
    const bar = slider(popup);
    pointer("pointerdown", 250, bar);
    await popup.updateComplete;
    expect(popup.value).toBe(25);
    pointer("pointermove", 150, bar);
    await popup.updateComplete;
    expect(part(popup, ".value").textContent).toBe("75%");
    expect(call).not.toHaveBeenCalled();
    pointer("pointerup", 150, bar);
    expect(call).toHaveBeenCalledExactlyOnceWith(
      "light",
      "turn_on",
      { brightness_pct: 75 },
      { entity_id: "light.sofa" },
    );
    // The chosen value stays until the light reports it.
    expect(popup.value).toBe(75);
    await Promise.resolve();
    await popup.updateComplete;
    expect(popup.value).toBe(50);
    // A slider drag never closes the popup.
    expect(closed).toBe(0);
  });

  it("turns the light off at 0", async () => {
    const popup = await mount();
    const bar = slider(popup);
    pointer("pointerdown", 400, bar);
    pointer("pointercancel", 400, bar);
    expect(call).toHaveBeenCalledExactlyOnceWith(
      "light",
      "turn_off",
      {},
      { entity_id: "light.sofa" },
    );
  });

  it("ignores moves and releases without a press", async () => {
    const popup = await mount();
    const bar = slider(popup);
    pointer("pointermove", 150, bar);
    pointer("pointerup", 150, bar);
    expect(popup.value).toBe(50);
    expect(call).not.toHaveBeenCalled();
  });

  it("keeps the value when a call fails", async () => {
    call.mockImplementation(() => Promise.reject(new Error("offline")));
    const popup = await mount();
    const bar = slider(popup);
    pointer("pointerdown", 200, bar);
    pointer("pointerup", 200, bar);
    await Promise.resolve();
    await Promise.resolve();
    expect(popup.value).toBe(50);
  });

  it("does nothing without Home Assistant or a light", async () => {
    const popup = await mount(true, "");
    const bar = slider(popup);
    pointer("pointerdown", 200, bar);
    pointer("pointerup", 200, bar);
    expect(call).not.toHaveBeenCalled();
  });

  it("commits keys after a pause, once", async () => {
    vi.useFakeTimers();
    const popup = await mount();
    const bar = part(popup, ".slider");
    const up = new KeyboardEvent("keydown", { key: "ArrowUp", cancelable: true });
    bar.dispatchEvent(up);
    expect(up.defaultPrevented).toBe(true);
    bar.dispatchEvent(new KeyboardEvent("keydown", { key: "PageUp" }));
    bar.dispatchEvent(new KeyboardEvent("keydown", { key: "x" }));
    expect(popup.value).toBe(61);
    vi.advanceTimersByTime(KEY_COMMIT_MS);
    expect(call).toHaveBeenCalledExactlyOnceWith(
      "light",
      "turn_on",
      { brightness_pct: 61 },
      { entity_id: "light.sofa" },
    );
  });

  it("drops a waiting key when it closes or leaves the page", async () => {
    vi.useFakeTimers();
    const popup = await mount();
    part(popup, ".slider").dispatchEvent(new KeyboardEvent("keydown", { key: "End" }));
    part(popup, ".close").click();
    expect(closed).toBe(1);
    part(popup, ".slider").dispatchEvent(new KeyboardEvent("keydown", { key: "End" }));
    popup.remove();
    vi.advanceTimersByTime(KEY_COMMIT_MS);
    expect(call).not.toHaveBeenCalled();
  });

  it("closes on a tap outside the panel, not on one inside", async () => {
    const popup = await mount();
    const press = (selector: string) => {
      part(popup, selector).dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
      part(popup, selector).click();
    };
    press(".name");
    expect(closed).toBe(0);
    press("dialog");
    expect(closed).toBe(1);
  });

  it("stays open for the click that ends the hold which opened it", async () => {
    // On a touch screen the finger lifts over the backdrop, and the browser
    // sends a click there: the press began on the card, not on the backdrop.
    const popup = await mount();
    part(popup, "dialog").click();
    expect(closed).toBe(0);
    // A press inside the panel that ends outside it does not close either.
    part(popup, ".name").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    part(popup, "dialog").click();
    expect(closed).toBe(0);
  });

  it("closes on Escape, and leaves closing the dialog to the card", async () => {
    const popup = await mount();
    const cancel = new Event("cancel", { cancelable: true });
    part(popup, "dialog").dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
    expect(closed).toBe(1);
  });

  it("closes on a swipe down, not on a short one or a cancelled one", async () => {
    const popup = await mount();
    const panel = part(popup, ".panel");
    const name = part(popup, ".name");
    pointer("pointerdown", 100, name);
    pointer("pointerup", 100 + SWIPE_CLOSE_PX, name);
    expect(closed).toBe(0);
    pointer("pointerdown", 100, name);
    pointer("pointercancel", 300, panel);
    pointer("pointerup", 300, panel);
    expect(closed).toBe(0);
    pointer("pointerdown", 100, name);
    pointer("pointerup", 101 + SWIPE_CLOSE_PX, panel);
    expect(closed).toBe(1);
    expect(panel.hasPointerCapture(1)).toBe(true);
  });

  it("leaves the pointer to the close button", async () => {
    const popup = await mount();
    const panel = part(popup, ".panel");
    pointer("pointerdown", 100, part(popup, ".close"));
    expect(panel.hasPointerCapture(1)).toBe(false);
  });

  it("speaks the user's language", async () => {
    hass = makeHass([SOFA_ON], "de");
    const popup = await mount();
    expect(part(popup, "dialog").getAttribute("aria-label")).toBe("Helligkeit von Sofa");
    expect(part(popup, ".value").textContent).toBe("50\u00a0%");
  });
});
