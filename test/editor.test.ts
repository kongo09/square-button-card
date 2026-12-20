// The visual editor's form and the conversion between config and form data.

import { describe, expect, it } from "vitest";
import {
  assertConfig,
  computeHelper,
  computeLabel,
  configSchema,
  fromFormData,
  toFormData,
  type FormSchema,
} from "../src/editor";
import { card } from "./fixtures";

const flat = (schema: readonly FormSchema[]): FormSchema[] =>
  schema.flatMap((item) => (item.schema ? flat(item.schema) : [item]));
const names = (schema: readonly FormSchema[]) => flat(schema).map((item) => item.name);

describe("toFormData", () => {
  it("shows the defaults the form cannot leave empty", () => {
    expect(toFormData(card({ entity: "light.sofa" }))).toEqual({
      type: "custom:square-button-card",
      entity: "light.sofa",
      timer_ring: true,
      variant: "default",
    });
    expect(toFormData(card({ timer_ring: false, variant: "alarm" }))).toMatchObject({
      timer_ring: false,
      variant: "alarm",
    });
  });

  it("shows every state of a list entry as a list of texts", () => {
    const data = toFormData(
      card({
        active: [{ state: "on" }, { entity: "media_player.tv", state_not: ["off", 0] }],
        icons: [{ icon: "mdi:fan", state: true }],
      }),
    );
    expect(data.active).toEqual([
      { state: ["on"] },
      { entity: "media_player.tv", state_not: ["off", "0"] },
    ]);
    expect(data.icons).toEqual([{ icon: "mdi:fan", state: ["true"] }]);
    expect(data.disabled_when).toBeUndefined();
  });

  it("leaves what is not a list of entries as it is, for the config check to report", () => {
    const odd = { ...card({}), active: "on", icons: ["mdi:fan"] } as never;
    expect(toFormData(odd)).toMatchObject({ active: "on", icons: ["mdi:fan"] });
  });
});

describe("fromFormData", () => {
  it("leaves out empty texts, empty lists and the default style", () => {
    expect(
      fromFormData({
        type: "custom:square-button-card",
        entity: "light.sofa",
        name: "",
        label: "",
        icon: undefined,
        variant: "default",
        timer_ring: true,
        active: [],
        icons: undefined,
        disabled_when: "x",
      }),
    ).toEqual({ type: "custom:square-button-card", entity: "light.sofa" });
  });

  it("keeps an empty label and the default style that the config had on purpose", () => {
    const previous = card({ label: "", variant: "default" });
    expect(fromFormData({ label: "", variant: "default" }, previous)).toEqual({
      label: "",
      variant: "default",
    });
  });

  it("keeps the ring switch for a timer, and an old one for anything else", () => {
    expect(fromFormData({ entity: "timer.pause", timer_ring: false })).toEqual({
      entity: "timer.pause",
      timer_ring: false,
    });
    expect(fromFormData({ entity: "", timer_ring: true })).toEqual({});
    expect(
      fromFormData({ entity: "light.a", timer_ring: true }, card({ timer_ring: false })),
    ).toEqual({ entity: "light.a", timer_ring: false });
  });

  it("turns one state back into one text, and drops empty ones", () => {
    expect(
      fromFormData({
        active: [
          { state: ["on"] },
          { entity: "media_player.tv", state_not: ["off", "", "idle"] },
          { attribute: "source", state: [] },
          "odd",
        ],
        icon_spin: [{ duration: "2s", state: "on" }],
      }),
    ).toEqual({
      active: [
        { state: "on" },
        { entity: "media_player.tv", state_not: ["off", "idle"] },
        { attribute: "source" },
        "odd",
      ],
      icon_spin: [{ duration: "2s", state: "on" }],
    });
  });

  it("gives back the config it was given", () => {
    const config = card({
      entity: "fan.purifier",
      name: "Air",
      variant: "neutral",
      active: [{ state: "on" }],
      disabled_when: [{ entity: "input_boolean.guest", state: ["on", "unknown"] }],
      icons: [{ icon: "mdi:fan-off", state: "off" }],
      icon_spin: [{ state: "on", duration: 2 }],
      tap_action: { action: "toggle" },
    });
    expect(fromFormData(toFormData(config), config)).toEqual(config);
  });
});

describe("assertConfig", () => {
  it("accepts a good config and throws for one the form would damage", () => {
    expect(() => {
      assertConfig({ entity: "light.a" });
    }).not.toThrow();
    expect(() => {
      assertConfig({ entity: "light.a", icons: [{ state: "on" }] });
    }).toThrow('Entry 1 of "icons" needs an "icon".');
  });
});

describe("configSchema", () => {
  it("has the card's options, grouped", () => {
    const schema = configSchema("en", "light.sofa");
    expect(names(schema)).toEqual([
      "entity",
      "name",
      "icon",
      "label",
      "variant",
      "show_state",
      "tap_action",
      "hold_action",
      "double_tap_action",
      "active",
      "disabled_when",
      "icons",
      "icon_spin",
      "debug",
    ]);
    expect(schema.filter((item) => item.type === "expandable").map((item) => item.title)).toEqual([
      "Display",
      "Interactions",
      "When on, when greyed out",
      "Icon by state",
    ]);
  });

  it("offers the ring switch only for a timer", () => {
    expect(names(configSchema("en", "timer.pause"))).toContain("timer_ring");
    expect(names(configSchema("en", ""))).not.toContain("timer_ring");
    expect(names(configSchema("en", undefined))).not.toContain("timer_ring");
  });

  it("names the styles in the user's language", () => {
    const variant = flat(configSchema("de", "light.a")).find((item) => item.name === "variant");
    const select = variant?.selector?.select as { options: { value: string; label: string }[] };
    expect(select.options).toEqual([
      { value: "default", label: "Invertiert, wenn an" },
      { value: "alarm", label: "Rot, wenn an" },
      { value: "neutral", label: "Nie invertiert" },
    ]);
  });

  it("gives each list entry a small form of its own", () => {
    const field = (name: string) =>
      flat(configSchema("en", "fan.a")).find((item) => item.name === name)?.selector?.object as {
        multiple: boolean;
        label_field: string;
        description_field?: string;
        fields: Record<string, { label: string; required?: boolean }>;
      };
    const active = field("active");
    expect(active.multiple).toBe(true);
    expect(active.label_field).toBe("state");
    expect(active.description_field).toBe("entity");
    expect(Object.keys(active.fields)).toEqual(["entity", "attribute", "state", "state_not"]);
    expect(active.fields.state_not?.label).toBe("Is none of");
    expect(Object.keys(field("icons").fields)).toEqual([
      "icon",
      "entity",
      "attribute",
      "state",
      "state_not",
    ]);
    expect(field("icons").fields.icon?.required).toBe(true);
    expect(field("icon_spin").fields.duration?.label).toBe("One turn takes");
    expect(field("disabled_when").label_field).toBe("state_not");
  });
});

describe("labels and helpers", () => {
  it("are the card's own for its own options, and Home Assistant's otherwise", () => {
    expect(computeLabel("en", { name: "variant" })).toBe("Style");
    expect(computeLabel("de", { name: "disabled_when" })).toBe(
      "Ausgegraut, wenn alle diese zutreffen",
    );
    expect(computeLabel("en", { name: "entity" })).toBeUndefined();
    expect(computeHelper("en", { name: "hold_action" })).toBe(
      "Empty: a dimmable light opens a brightness slider, other entities their details.",
    );
    expect(computeHelper("en", { name: "name" })).toBeUndefined();
  });
});
