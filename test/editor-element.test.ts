// The editor element: the form of editor.ts, shown with Home Assistant's
// form element.

import { afterEach, describe, expect, it, vi } from "vitest";
import type { FormSchema } from "../src/editor";
import { EDITOR_TAG, loadForm, type SquareButtonCardEditor } from "../src/editor-element";
import { CARD_TAG, SquareButtonCard } from "../src/square-button-card";
import type { HomeAssistant, SquareButtonCardConfig } from "../src/types";
import { makeHass, SOFA_ON } from "./fixtures";

const TYPE = `custom:${CARD_TAG}`;

/** Home Assistant's form element, as far as the editor sets it. */
type Form = HTMLElement & {
  hass: HomeAssistant;
  data: Record<string, unknown>;
  schema: readonly FormSchema[];
  computeLabel: (schema: FormSchema) => string | undefined;
  computeHelper: (schema: FormSchema) => string | undefined;
};

async function mount(hass: HomeAssistant, config: Partial<SquareButtonCardConfig> = {}) {
  const editor = document.createElement(EDITOR_TAG);
  editor.hass = hass;
  editor.setConfig({ type: TYPE, entity: "light.sofa", ...config });
  document.body.append(editor);
  await editor.updateComplete;
  return editor;
}

const formOf = (editor: SquareButtonCardEditor) => {
  const form = editor.shadowRoot?.querySelector<Form>("ha-form");
  if (!form) throw new Error("no form");
  return form;
};

const flat = (schema: readonly FormSchema[]): FormSchema[] =>
  schema.flatMap((item) => (item.schema ? flat(item.schema) : [item]));

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  delete (window as { loadCardHelpers?: unknown }).loadCardHelpers;
});

describe("editor element", () => {
  it("is what the card hands to Home Assistant", async () => {
    const editor = await SquareButtonCard.getConfigElement();
    expect(editor.localName).toBe(EDITOR_TAG);
    expect(customElements.get(EDITOR_TAG)).toBeDefined();
  });

  it("shows nothing until it has the config and Home Assistant", async () => {
    const editor = document.createElement(EDITOR_TAG);
    document.body.append(editor);
    await editor.updateComplete;
    expect(editor.shadowRoot?.querySelector("ha-form")).toBeNull();
    editor.setConfig({ type: TYPE, entity: "light.sofa" });
    await editor.updateComplete;
    expect(editor.shadowRoot?.querySelector("ha-form")).toBeNull();
  });

  it("hands the form data and the form to Home Assistant's form element", async () => {
    const hass = { ...makeHass([], "de"), localize: (key: string) => `ha:${key}` };
    const editor = await mount(hass, { name: "Sofa" });
    const form = formOf(editor);
    expect(form.hass).toBe(hass);
    expect(form.data).toMatchObject({
      type: TYPE,
      entity: "light.sofa",
      name: "Sofa",
      timer_ring: true,
      blank: false,
      variant: "default",
      label_choice: "auto",
      hold: "none",
      background_choice: "none",
      ring_choice: "none",
    });
    expect(form.computeLabel({ name: "variant" })).toBe("Stil");
    // Fields without a word of the card's own get Home Assistant's.
    expect(form.computeLabel({ name: "tap_action" })).toBe(
      "ha:ui.panel.lovelace.editor.card.generic.tap_action",
    );
    expect(form.computeHelper({ name: "variant" })).toBe(
      "Wie die Karte aussieht, wenn sie an ist.",
    );
  });

  it("builds the form anew only when the language or the entity's domain changes", async () => {
    const hass = makeHass();
    const editor = await mount(hass);
    const before = formOf(editor).schema;

    editor.setConfig({ type: TYPE, entity: "light.desk", name: "Desk" });
    editor.hass = { ...hass };
    await editor.updateComplete;
    expect(formOf(editor).schema).toBe(before);

    editor.setConfig({ type: TYPE, entity: "timer.pause" });
    await editor.updateComplete;
    expect(formOf(editor).schema).not.toBe(before);
    expect(flat(formOf(editor).schema).map((item) => item.name)).toContain("timer_ring");

    const timer = formOf(editor).schema;
    editor.hass = { ...hass, language: "de" };
    await editor.updateComplete;
    expect(formOf(editor).schema).not.toBe(timer);

    editor.hass = { ...hass, language: undefined };
    editor.setConfig({ type: TYPE });
    await editor.updateComplete;
    expect(formOf(editor).computeLabel({ name: "entity" })).toBe(
      "ui.panel.lovelace.editor.card.generic.entity",
    );
  });

  it("shows only the blank switch for a blank card, and the whole form again without it", async () => {
    const editor = await mount(makeHass(), { name: "Sofa" });
    const names = () => flat(formOf(editor).schema).map((item) => item.name);
    expect(names()).toContain("blank");
    expect(names().length).toBeGreaterThan(1);

    editor.setConfig({ type: TYPE, entity: "light.sofa", name: "Sofa", blank: true });
    await editor.updateComplete;
    expect(names()).toEqual(["blank"]);
    // The rest stays in the data, for switching back.
    expect(formOf(editor).data).toMatchObject({ entity: "light.sofa", name: "Sofa", blank: true });

    editor.setConfig({ type: TYPE, entity: "light.sofa", name: "Sofa" });
    await editor.updateComplete;
    expect(names()).toContain("entity");
  });

  it("passes a change on as the new config, and keeps the form's event inside", async () => {
    const editor = await mount(makeHass(), { label: "" });
    const changes: unknown[] = [];
    const outer: Event[] = [];
    document.body.addEventListener("config-changed", (event) => {
      changes.push((event as CustomEvent).detail);
    });
    document.body.addEventListener("value-changed", (event) => outer.push(event));

    const value = {
      type: TYPE,
      entity: "light.sofa",
      label: "",
      label_choice: "none",
      variant: "default",
      name: "",
    };
    formOf(editor).dispatchEvent(
      new CustomEvent("value-changed", { detail: { value }, bubbles: true, composed: true }),
    );
    expect(changes).toEqual([{ config: { type: TYPE, entity: "light.sofa", label: "" } }]);
    expect(outer).toEqual([]);
  });

  it("offers the slider for a light that can be dimmed, and keeps a custom hold chosen", async () => {
    const editor = await mount(makeHass([SOFA_ON]));
    const names = () => flat(formOf(editor).schema).map((item) => item.name);
    const configs: SquareButtonCardConfig[] = [];
    editor.addEventListener("config-changed", (event) => {
      const config = (event as CustomEvent<{ config: SquareButtonCardConfig }>).detail.config;
      configs.push(config);
      // As Home Assistant does: the new config comes back.
      editor.setConfig(config);
    });
    const choose = async (value: Record<string, unknown>) => {
      formOf(editor).dispatchEvent(
        new CustomEvent("value-changed", {
          detail: { value: { ...formOf(editor).data, ...value } },
        }),
      );
      await editor.updateComplete;
    };
    expect(formOf(editor).data.hold).toBe("dimmer");
    expect(names()).not.toContain("hold_action");

    // Custom, before an action is set: the choice stays, the action field shows.
    await choose({ hold: "custom" });
    expect(configs.at(-1)?.hold_action).toBeUndefined();
    expect(formOf(editor).data.hold).toBe("custom");
    expect(names()).toContain("hold_action");

    await choose({ hold: "custom", hold_action: { action: "toggle" } });
    expect(configs.at(-1)?.hold_action).toEqual({ action: "toggle" });

    await choose({ hold: "info" });
    expect(configs.at(-1)?.hold_action).toEqual({ action: "more-info" });
    expect(formOf(editor).data.hold).toBe("info");
    expect(names()).not.toContain("hold_action");
  });

  it("shows the label's text field for a text of one's own, before one is typed", async () => {
    const editor = await mount(makeHass([SOFA_ON]));
    const names = () => flat(formOf(editor).schema).map((item) => item.name);
    const configs: SquareButtonCardConfig[] = [];
    editor.addEventListener("config-changed", (event) => {
      const config = (event as CustomEvent<{ config: SquareButtonCardConfig }>).detail.config;
      configs.push(config);
      editor.setConfig(config);
    });
    const choose = async (value: Record<string, unknown>) => {
      formOf(editor).dispatchEvent(
        new CustomEvent("value-changed", {
          detail: { value: { ...formOf(editor).data, ...value } },
        }),
      );
      await editor.updateComplete;
    };
    expect(names()).not.toContain("label");

    await choose({ label_choice: "text" });
    expect(configs.at(-1)?.label).toBeUndefined();
    expect(formOf(editor).data.label_choice).toBe("text");
    expect(names()).toContain("label");

    await choose({ label: "Reading" });
    expect(configs.at(-1)?.label).toBe("Reading");

    await choose({ label_choice: "none" });
    expect(configs.at(-1)?.label).toBe("");
    expect(names()).not.toContain("label");

    await choose({ label_choice: "count" });
    expect(configs.at(-1)).toMatchObject({ info: "count" });
    expect(configs.at(-1)?.label).toBeUndefined();
  });

  it("keeps a background or a ring chosen before its fields are filled in", async () => {
    const editor = await mount(makeHass([SOFA_ON]));
    const names = () => flat(formOf(editor).schema).map((item) => item.name);
    const configs: SquareButtonCardConfig[] = [];
    editor.addEventListener("config-changed", (event) => {
      const config = (event as CustomEvent<{ config: SquareButtonCardConfig }>).detail.config;
      configs.push(config);
      editor.setConfig(config);
    });
    const choose = async (value: Record<string, unknown>) => {
      formOf(editor).dispatchEvent(
        new CustomEvent("value-changed", {
          detail: { value: { ...formOf(editor).data, ...value } },
        }),
      );
      await editor.updateComplete;
    };
    expect(names()).not.toContain("bg_camera");

    await choose({ background_choice: "camera" });
    expect(configs.at(-1)?.background).toBeUndefined();
    expect(formOf(editor).data.background_choice).toBe("camera");
    expect(names()).toContain("bg_camera");

    await choose({ bg_camera: "camera.porch" });
    expect(configs.at(-1)?.background).toEqual({ camera: "camera.porch" });

    await choose({ background_choice: "color", bg_color: [30, 136, 229] });
    expect(configs.at(-1)?.background).toEqual({ color: "#1E88E5" });
    expect(names()).toContain("bg_color");
    expect(names()).not.toContain("bg_camera");

    // A backdrop chosen before its picture, and a colour chosen before it is picked.
    await choose({ background_choice: "url" });
    await choose({ backdrop_choice: "auto" });
    expect(configs.at(-1)?.background).toBeUndefined();
    await choose({ bg_url: "/a.png" });
    expect(configs.at(-1)?.background).toEqual({ picture: "/a.png", backdrop: "auto" });
    expect(names()).not.toContain("bg_backdrop");
    await choose({ backdrop_choice: "color" });
    expect(configs.at(-1)?.background).toEqual({ picture: "/a.png" });
    expect(names()).toContain("bg_backdrop");
    await choose({ bg_backdrop: "white" });
    expect(configs.at(-1)?.background).toEqual({ picture: "/a.png", backdrop: "white" });

    await choose({ ring_choice: "ring" });
    expect(configs.at(-1)?.ring).toEqual({ value: { entity: "light.sofa" } });
    expect(names()).toContain("ring_attribute");

    await choose({ ring_choice: "none" });
    expect(configs.at(-1)?.ring).toBeUndefined();
    expect(names()).not.toContain("ring_attribute");
  });

  it("shows the colour that stays when what was typed is none", async () => {
    const editor = await mount(makeHass([SOFA_ON]), { background: { color: "magenta" } });
    const configs: SquareButtonCardConfig[] = [];
    // Home Assistant hands back no config that is the same as before.
    editor.addEventListener("config-changed", (event) => {
      configs.push((event as CustomEvent<{ config: SquareButtonCardConfig }>).detail.config);
    });
    const form = formOf(editor);
    // A first change settles what the editor remembers, such as the background chosen.
    form.dispatchEvent(new CustomEvent("value-changed", { detail: { value: form.data } }));
    await editor.updateComplete;
    // The colour dropdown shows what was typed into it.
    form.data = { ...form.data, bg_color: "bluish" };
    form.dispatchEvent(new CustomEvent("value-changed", { detail: { value: form.data } }));
    await editor.updateComplete;
    expect(configs.at(-1)?.background).toEqual({ color: "magenta" });
    expect(formOf(editor).data.bg_color).toBe("magenta");
  });

  it("refuses a config the form would damage, so Home Assistant shows YAML", () => {
    const editor = document.createElement(EDITOR_TAG);
    expect(() => {
      editor.setConfig({ type: TYPE, variant: "loud" } as unknown as SquareButtonCardConfig);
    }).toThrow('"variant" must be one of');
  });
});

describe("loading Home Assistant's form element", () => {
  /** A customElements registry that knows the given elements. */
  function registry(known: Record<string, unknown>) {
    vi.stubGlobal("customElements", { get: (name: string) => known[name] });
    return known;
  }

  const setHelpers = (helpers: unknown) => {
    (window as { loadCardHelpers?: unknown }).loadCardHelpers = helpers;
  };

  it("does nothing when the form element is there", async () => {
    const getConfigElement = vi.fn();
    registry({ "ha-form": {}, "hui-button-card": { getConfigElement } });
    await loadForm();
    expect(getConfigElement).not.toHaveBeenCalled();
  });

  it("asks the button card for its editor, which brings the form element", async () => {
    const getConfigElement = vi.fn(() => Promise.resolve());
    registry({ "hui-button-card": { getConfigElement } });
    await loadForm();
    expect(getConfigElement).toHaveBeenCalledOnce();
  });

  it("has Home Assistant load the button card first when it is not there", async () => {
    const getConfigElement = vi.fn();
    const known = registry({});
    const createCardElement = vi.fn(() => {
      known["hui-button-card"] = { getConfigElement };
    });
    setHelpers(() => Promise.resolve({ createCardElement }));
    await loadForm();
    expect(createCardElement).toHaveBeenCalledExactlyOnceWith({ type: "button" });
    expect(getConfigElement).toHaveBeenCalledOnce();
  });

  it("gives up quietly when nothing helps", async () => {
    registry({});
    await expect(loadForm()).resolves.toBeUndefined();
    setHelpers(() => Promise.resolve({}));
    await expect(loadForm()).resolves.toBeUndefined();
    setHelpers(() => Promise.reject(new Error("not loaded")));
    await expect(loadForm()).resolves.toBeUndefined();
    registry({ "hui-button-card": {} });
    await expect(loadForm()).resolves.toBeUndefined();
  });
});
