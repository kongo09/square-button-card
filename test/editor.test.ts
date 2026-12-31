// The visual editor's form and the conversion between config and form data.

import { describe, expect, it } from "vitest";
import {
  assertConfig,
  computeHelper,
  computeLabel,
  configSchema,
  formContext,
  fromFormData,
  toFormData,
  type FormContext,
  type FormSchema,
} from "../src/editor";
import type { SquareButtonCardConfig } from "../src/types";
import { card, entity, PORCH_CAM, SOFA_ON, SPOOL, WALKMAN } from "./fixtures";

const plain: FormContext = { dimmable: false };

const flat = (schema: readonly FormSchema[]): FormSchema[] =>
  schema.flatMap((item) => (item.schema ? flat(item.schema) : [item]));
const names = (schema: readonly FormSchema[]) => flat(schema).map((item) => item.name);

describe("toFormData", () => {
  it("shows the defaults the form cannot leave empty", () => {
    expect(toFormData(card({ entity: "light.sofa" }))).toEqual({
      type: "custom:square-button-card",
      entity: "light.sofa",
      timer_ring: true,
      blank: false,
      variant: "default",
      icon_position: "left",
      label_choice: "auto",
      hold: "none",
      background_choice: "none",
      backdrop_choice: "none",
      background_of: "light.sofa",
      ring_choice: "none",
      ring_entity: undefined,
      ring_attribute: undefined,
      ring_max: undefined,
      ring_max_attribute: undefined,
      ring_text: "value",
      ring_of: "light.sofa",
    });
    expect(toFormData(card({ timer_ring: false, variant: "alarm" }))).toMatchObject({
      timer_ring: false,
      variant: "alarm",
    });
  });

  it("shows the label as a choice: what the card shows by itself, a text, or nothing", () => {
    const choice = (config: Partial<SquareButtonCardConfig>, context: FormContext = plain) =>
      toFormData(card(config), context).label_choice;
    expect(choice({ entity: "light.a" })).toBe("auto");
    expect(choice({ entity: "light.a", info: "brightness" })).toBe("auto");
    expect(choice({ entity: "light.a", info: "count" })).toBe("count");
    expect(choice({ entity: "light.a", info: "none" })).toBe("none");
    expect(choice({ entity: "sensor.garden" })).toBe("auto");
    expect(choice({ entity: "sensor.garden", info: "count" })).toBe("auto");
    expect(choice({ entity: "person.alex" })).toBe("auto");
    expect(choice({ entity: "switch.a" })).toBe("none");
    expect(choice({})).toBe("none");
    expect(choice({ entity: "switch.a", label: "Hall" })).toBe("text");
    expect(choice({ entity: "light.a", label: "", info: "count" })).toBe("none");
    expect(choice({ entity: "light.a" }, { ...plain, customLabel: true })).toBe("text");
  });

  it("shows the hold as a choice: the slider by default only for a light that can be dimmed", () => {
    const hold = (hold_action?: { action: string; [key: string]: unknown }, dimmable = false) =>
      toFormData(card({ entity: "light.a", hold_action }), { dimmable }).hold;
    expect(hold(undefined, true)).toBe("dimmer");
    expect(hold(undefined)).toBe("none");
    expect(hold({ action: "brightness-popup" })).toBe("dimmer");
    expect(hold({ action: "more-info" }, true)).toBe("info");
    expect(hold({ action: "none" }, true)).toBe("none");
    expect(hold({ action: "navigate", navigation_path: "/a" })).toBe("custom");
    // Chosen in the form before an action is set.
    expect(toFormData(card({}), { dimmable: false, customHold: true }).hold).toBe("custom");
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
        icon_position: "left",
        timer_ring: true,
        label_choice: "auto",
        hold: "none",
        active: [],
        icons: undefined,
        disabled_when: "x",
      }),
    ).toEqual({ type: "custom:square-button-card", entity: "light.sofa" });
  });

  it("puts an option chosen in the form after the ones the config has", () => {
    const data = toFormData(card({ entity: "light.a", name: "A" }));
    const config = fromFormData({ ...data, variant: "alarm", icon_position: "right" });
    expect(Object.keys(config)).toEqual(["type", "entity", "name", "variant", "icon_position"]);
  });

  it("keeps the default style that the config had on purpose", () => {
    const previous = card({ variant: "default" });
    expect(fromFormData({ variant: "default" }, previous)).toEqual({ variant: "default" });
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
    // On by default: not written out, unless the config had it.
    expect(fromFormData({ entity: "timer.pause", timer_ring: true })).toEqual({
      entity: "timer.pause",
    });
    expect(
      fromFormData({ entity: "timer.pause", timer_ring: true }, card({ timer_ring: true })),
    ).toEqual({ entity: "timer.pause", timer_ring: true });
  });

  it("keeps a ring, blinking and a background through the form", () => {
    const ring = { value: { attribute: "level" }, max: 50 };
    const blink = [{ state: "on" }];
    const background = { color: { attribute: "rgb_color" } };
    const config = card({ entity: "sensor.tank", ring, blink, background });
    expect(fromFormData(toFormData(config), config)).toEqual({
      type: "custom:square-button-card",
      entity: "sensor.tank",
      blink,
      background,
      ring,
    });
    for (const old of [
      card({ entity: "media_player.tv", background: "none" }),
      card({ entity: "media_player.tv", show_picture: false }),
      card({ entity: "media_player.tv", show_picture: true }),
      card({ entity: "light.a", show_picture: false }),
    ]) {
      expect(fromFormData(toFormData(old), old)).toEqual(old);
    }
  });

  it("the panels write the background and the ring", () => {
    const data = {
      ...toFormData(card({ entity: "media_player.tv" })),
      background_choice: "none",
      ring_choice: "ring",
      ring_attribute: "volume_level",
      ring_max: 1,
    };
    expect(fromFormData(data, card({ entity: "media_player.tv" }))).toEqual({
      type: "custom:square-button-card",
      entity: "media_player.tv",
      background: "none",
      ring: { value: { attribute: "volume_level" }, max: 1 },
    });
    // Without the panels' fields, as from a form of an older card, the options pass as they are.
    expect(fromFormData({ entity: "light.a", show_picture: false })).toEqual({
      entity: "light.a",
      show_picture: false,
    });
  });

  describe("the label choice", () => {
    // What the form sends for a choice, and what the config had before.
    const label = (
      entity: string,
      label_choice: string,
      before: Partial<SquareButtonCardConfig> = {},
      text?: string,
    ) => {
      const data = { ...toFormData(card({ entity, ...before })), label_choice, label: text };
      const { label: line, info } = fromFormData(data, card({ entity, ...before }));
      return { label: line, info };
    };

    it("what the card shows by itself is not written out", () => {
      expect(label("light.a", "auto")).toEqual({ label: undefined, info: undefined });
      expect(label("sensor.garden", "auto")).toEqual({ label: undefined, info: undefined });
      expect(label("light.a", "auto", { info: "count" })).toEqual({});
      expect(label("light.a", "auto", { label: "Hall" })).toEqual({});
    });

    it("the count of lights on, for a light", () => {
      expect(label("light.a", "count")).toEqual({ label: undefined, info: "count" });
    });

    it("nothing: an empty label, or nothing to write where the label is empty anyway", () => {
      expect(label("sensor.garden", "none")).toEqual({ label: "", info: undefined });
      expect(label("light.a", "none", { info: "count" })).toEqual({ label: "", info: undefined });
      expect(label("switch.a", "none", { label: "Hall" })).toEqual({});
    });

    it("a text of one's own, in place of the info", () => {
      expect(label("switch.a", "text", {}, "Hall")).toEqual({ label: "Hall", info: undefined });
      expect(label("light.a", "text", { info: "count" }, "Hall")).toEqual({
        label: "Hall",
        info: undefined,
      });
      // Chosen, nothing typed yet.
      expect(label("switch.a", "text", {}, "")).toEqual({});
    });

    it("a choice left as it was keeps what the config had", () => {
      expect(label("sensor.garden", "auto", { info: "state" })).toEqual({ info: "state" });
      expect(label("light.a", "auto", { info: "state" })).toEqual({ info: "state" });
      expect(label("light.a", "none", { info: "none" })).toEqual({ info: "none" });
      expect(label("sensor.garden", "none", { label: "" })).toEqual({ label: "" });
    });

    it("a choice the new entity does not offer becomes its default", () => {
      // The count of a light, left in the form after picking a sensor or a switch.
      expect(label("sensor.garden", "count")).toEqual({});
      expect(label("switch.a", "count")).toEqual({});
      expect(label("switch.a", "auto")).toEqual({});
    });

    it("a spool keeps its kind of filament by itself", () => {
      const spool = formContext(SPOOL.entity_id, SPOOL);
      expect(toFormData(card({ entity: SPOOL.entity_id }), spool).label_choice).toBe("auto");
      const data = { entity: SPOOL.entity_id, label_choice: "none" };
      expect(fromFormData(data, undefined, spool)).toEqual({ entity: SPOOL.entity_id, label: "" });
    });
  });

  it("turns the hold choice into the hold action; the entity's default is left out", () => {
    const dimmable = { dimmable: true };
    const hold = (data: Record<string, unknown>, context = dimmable, previous = card({})) =>
      fromFormData({ entity: "light.a", ...data }, previous, context).hold_action;
    expect(hold({ hold: "dimmer" })).toBeUndefined();
    expect(hold({ hold: "none" }, { dimmable: false })).toBeUndefined();
    expect(hold({ hold: "none" })).toEqual({ action: "none" });
    expect(hold({ hold: "info" })).toEqual({ action: "more-info" });
    expect(hold({ hold: "dimmer" }, { dimmable: false })).toEqual({ action: "brightness-popup" });
    // The default stays written out when the config had a hold action.
    expect(hold({ hold: "dimmer" }, dimmable, card({ hold_action: { action: "none" } }))).toEqual({
      action: "brightness-popup",
    });
    // Custom: the action field's, or nothing yet.
    const navigate = { action: "navigate", navigation_path: "/a" };
    expect(hold({ hold: "custom", hold_action: navigate })).toBe(navigate);
    expect(hold({ hold: "custom" })).toBeUndefined();
    // Without a choice, the action field as it is.
    expect(hold({ hold_action: navigate })).toBe(navigate);
  });

  it("leaves out the details on hold for a media player: they are its default", () => {
    const media = formContext("media_player.walkman", WALKMAN);
    const hold = (choice: string) =>
      fromFormData({ entity: "media_player.walkman", hold: choice }, card({}), media).hold_action;
    expect(hold("info")).toBeUndefined();
    expect(hold("none")).toEqual({ action: "none" });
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

describe("formContext", () => {
  it("knows what a hold does by default, as the card does", () => {
    expect(formContext("light.sofa", SOFA_ON)).toEqual({
      dimmable: true,
      defaultHold: "dimmer",
      customHold: false,
      customLabel: false,
      customRing: false,
      filament: false,
    });
    expect(
      formContext("media_player.walkman", WALKMAN, {
        customHold: true,
        customLabel: true,
        backgroundChoice: "camera",
        customRing: true,
      }),
    ).toEqual({
      dimmable: false,
      defaultHold: "info",
      customHold: true,
      customLabel: true,
      backgroundChoice: "camera",
      customRing: true,
      filament: false,
    });
    expect(formContext(SPOOL.entity_id, SPOOL).filament).toBe(true);
    expect(formContext("camera.porch", PORCH_CAM).defaultHold).toBe("none");
    expect(formContext(undefined, undefined).defaultHold).toBe("none");
  });

  it("shows the entity's default hold as its choice", () => {
    const media = formContext("media_player.tv", entity("media_player.tv", "off"));
    expect(toFormData(card({ entity: "media_player.tv" }), media).hold).toBe("info");
    expect(
      toFormData(card({ entity: "media_player.tv", hold_action: { action: "none" } }), media).hold,
    ).toBe("none");
  });
});

describe("assertConfig", () => {
  it("accepts a good config and throws for one the form would damage", () => {
    expect(() => {
      assertConfig({ entity: "light.a" });
    }).not.toThrow();
    expect(() => {
      assertConfig({ entity: "light.a", icons: "mdi:fan" });
    }).toThrow('"icons" must be a list.');
    expect(() => {
      assertConfig({ entity: "light.a", active: [{ condition: "numeric_state", above: 3 }] });
    }).toThrow('Entry 1 of "active": only state conditions are supported.');
  });

  it("hands what the form cannot show over to YAML; a ring and blinking pass", () => {
    expect(() => {
      assertConfig({ entity: "sensor.a", label: { attribute: "type" } });
    }).toThrow('"label" comes from Home Assistant.');
    expect(() => {
      assertConfig({ entity: "sensor.a", name: { entity: "sensor.b" } });
    }).toThrow('"name" comes from Home Assistant.');
    expect(() => {
      assertConfig({
        entity: "sensor.a",
        ring: { value: { attribute: "x" }, max: { attribute: "y" } },
        blink: [{ state: "on" }],
      });
    }).not.toThrow();
    expect(() => {
      assertConfig({ entity: "sensor.a", ring: { value: 3 } });
    }).toThrow('"ring" is written in a way the visual editor cannot show yet');
    expect(() => {
      assertConfig({ entity: "sensor.a", background: { color: ["#FFF", "#000"] } });
    }).toThrow('"background" is written in a way');
  });

  it("accepts an entry the form shows half filled in: the preview names what is missing", () => {
    expect(() => {
      assertConfig({
        entity: "fan.a",
        icons: [
          { state: "on", icon: "mdi:fan" },
          { icon: "mdi:fan-off", entity: "fan.a" },
        ],
        active: [{ attribute: "mode" }],
        disabled_when: [{ entity: "switch.b" }],
        icon_spin: [{ state: "on" }, { state: "on", duration: "fast" }],
      });
    }).not.toThrow();
    // Not even the first entry hides a later one the form would damage.
    expect(() => {
      assertConfig({ entity: "fan.a", icons: [{ icon: "mdi:fan" }, "mdi:fan-off"] });
    }).toThrow('Entry 2 of "icons" is not a valid condition');
  });

  it("takes whatever the form sends while an entry is half filled in", () => {
    // What the form's fields send when they are emptied or not touched yet.
    const blank = { entity: "", attribute: "", state: [], state_not: [""] };
    const data = {
      entity: "fan.a",
      name: "",
      icon: "",
      label: "",
      variant: undefined,
      show_state: false,
      hold: "none",
      tap_action: { action: "perform-action" },
      double_tap_action: undefined,
      active: [blank],
      disabled_when: [blank, { ...blank, state: ["on"] }],
      icons: [{ ...blank, icon: "" }, { icon: "mdi:fan" }],
      icon_spin: [{ ...blank, duration: "" }, { duration: "2" }],
    };
    expect(() => {
      assertConfig(fromFormData(data) as unknown as Record<string, unknown>);
    }).not.toThrow();
  });
});

describe("configSchema", () => {
  it("has the card's options, grouped", () => {
    const schema = configSchema("en", "light.sofa");
    expect(names(schema)).toEqual([
      "entity",
      "name",
      "icon",
      "label_choice",
      "variant",
      "icon_position",
      "show_state",
      "background_choice",
      "ring_choice",
      "tap_action",
      "hold",
      "double_tap_action",
      "active",
      "disabled_when",
      "blink",
      "icons",
      "icon_spin",
      "debug",
      "blank",
    ]);
    expect(schema.filter((item) => item.type === "expandable").map((item) => item.title)).toEqual([
      "Display",
      "Background",
      "Ring",
      "Interactions",
      "When on, greyed out or blinking",
      "Icon by state",
    ]);
  });

  it("offers what the entity brings as its first background", () => {
    const first = (entity: string, context: FormContext = plain) => {
      const choice = flat(configSchema("en", entity, context)).find(
        (item) => item.name === "background_choice",
      );
      const select = choice?.selector?.select as { options: { value: string; label: string }[] };
      return select.options[0];
    };
    expect(first("media_player.tv")?.label).toBe("Its cover art, in grey while it does not play");
    expect(first("camera.porch")?.label).toBe("Its picture, in grey while it does not stream");
    expect(first(SPOOL.entity_id, formContext(SPOOL.entity_id, SPOOL))?.value).toBe("auto");
    for (const entity of ["light.a", "person.alex", "sensor.power", ""]) {
      expect(first(entity)?.value).toBe("none");
    }
  });

  it("offers the ring switch only for a timer", () => {
    expect(names(configSchema("en", "timer.pause"))).toContain("timer_ring");
    expect(names(configSchema("en", ""))).not.toContain("timer_ring");
    expect(names(configSchema("en", undefined))).not.toContain("timer_ring");
  });

  it("offers the hold choices, the slider only for a light that can be dimmed", () => {
    const options = (context: { dimmable: boolean; customHold?: boolean }) => {
      const hold = flat(configSchema("de", "light.a", context)).find(
        (item) => item.name === "hold",
      );
      return (hold?.selector?.select as { options: { value: string; label: string }[] }).options;
    };
    expect(options({ dimmable: true })).toEqual([
      { value: "dimmer", label: "Helligkeitsregler" },
      { value: "info", label: "Details der Entität" },
      { value: "custom", label: "Eigene Aktion" },
      { value: "none", label: "Nichts" },
    ]);
    expect(options({ dimmable: false }).map((option) => option.value)).toEqual([
      "info",
      "custom",
      "none",
    ]);
  });

  it("shows Home Assistant's action field for the hold only for a custom action", () => {
    const custom = names(configSchema("en", "switch.a", { dimmable: false, customHold: true }));
    expect(custom.slice(custom.indexOf("tap_action"), custom.indexOf("double_tap_action"))).toEqual(
      ["tap_action", "hold", "hold_action"],
    );
    expect(names(configSchema("en", "switch.a"))).not.toContain("hold_action");
  });

  describe("the label's choices", () => {
    const options = (entity: string | undefined, context: FormContext = plain) => {
      const choice = flat(configSchema("de", entity, context)).find(
        (item) => item.name === "label_choice",
      );
      return (choice?.selector?.select as { options: { value: string; label: string }[] }).options;
    };

    it("a light: its brightness, the lights on, a text, nothing", () => {
      expect(options("light.a")).toEqual([
        { value: "auto", label: "Helligkeit, wie Home Assistant sie meldet" },
        { value: "count", label: "Eingeschaltete Lichter, etwa 3 von 12 (Lichtgruppen)" },
        { value: "text", label: "Eigener Text" },
        { value: "none", label: "Nichts" },
      ]);
    });

    it("a sensor its state, a spool its kind, a person the name", () => {
      for (const entity of ["sensor.garden", "binary_sensor.door"]) {
        expect(options(entity)[0]).toEqual({ value: "auto", label: "Sein Zustand, etwa 15,6 °C" });
      }
      const spool = formContext(SPOOL.entity_id, SPOOL);
      expect(options(SPOOL.entity_id, spool)[0]?.label).toBe("Die Art des Filaments");
      expect(options("person.alex").map((option) => option.label)).toEqual([
        "Der Name",
        "Eigener Text",
        "Nichts",
      ]);
    });

    it("anything else: nothing, or a text", () => {
      for (const entity of ["switch.a", "timer.pause", undefined]) {
        expect(options(entity).map((option) => option.value)).toEqual(["none", "text"]);
      }
    });

    it("the text field shows only for a text of one's own", () => {
      expect(names(configSchema("en", "light.a"))).not.toContain("label");
      const text = names(configSchema("en", "light.a", { ...plain, customLabel: true }));
      expect(text.slice(text.indexOf("label_choice"), text.indexOf("variant"))).toEqual([
        "label_choice",
        "label",
      ]);
    });
  });

  it("names the styles in the user's language", () => {
    const variant = flat(configSchema("de", "light.a")).find((item) => item.name === "variant");
    const select = variant?.selector?.select as { options: { value: string; label: string }[] };
    expect(select.options).toEqual([
      { value: "default", label: "Invertiert, wenn an" },
      { value: "alarm", label: "Rot, wenn an" },
      { value: "neutral", label: "Nie invertiert" },
      { value: "icon", label: "Aktives Symbol, wenn an" },
    ]);
  });

  it("offers the icon's corner, in the user's language", () => {
    const field = flat(configSchema("de", "light.a")).find((item) => item.name === "icon_position");
    const select = field?.selector?.select as { options: { value: string; label: string }[] };
    expect(select.options).toEqual([
      { value: "left", label: "Oben links" },
      { value: "right", label: "Oben rechts" },
    ]);
    expect(computeLabel("en", { name: "icon_position" })).toBe("Icon position");
    expect(toFormData(card({ icon_position: "right" }))).toMatchObject({ icon_position: "right" });
    expect(fromFormData({ icon_position: "right" })).toEqual({ icon_position: "right" });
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

describe("a blank card", () => {
  it("has nothing to set but the switch that makes it blank", () => {
    expect(configSchema("en", "light.sofa", { dimmable: true }, true)).toEqual([
      { name: "blank", selector: { boolean: {} } },
    ]);
  });

  it("is not written out when off; when on, the other options stay for switching back", () => {
    expect(fromFormData({ entity: "light.a", blank: false })).toEqual({ entity: "light.a" });
    expect(fromFormData({ entity: "light.a", name: "Sofa", blank: true })).toEqual({
      entity: "light.a",
      name: "Sofa",
      blank: true,
    });
  });

  it("names its switch in the user's language", () => {
    expect(computeLabel("de", { name: "blank" })).toBe("Leerer Platz");
    expect(computeHelper("en", { name: "blank" })).toMatch(/^Takes the room of a card/);
  });
});

describe("labels and helpers", () => {
  it("are the card's own for its own options, and Home Assistant's otherwise", () => {
    expect(computeLabel("en", { name: "variant" })).toBe("Style");
    expect(computeLabel("de", { name: "disabled_when" })).toBe(
      "Ausgegraut, wenn alle diese zutreffen",
    );
    expect(computeLabel("en", { name: "entity" })).toBeUndefined();
    expect(computeLabel("en", { name: "hold" })).toBe("On hold");
    expect(computeHelper("en", { name: "hold" })).toBe(
      "What a press and hold does. Unless you choose otherwise: the brightness slider for a light that can be dimmed, the details of a media player, nothing for anything else.",
    );
    expect(computeLabel("de", { name: "background_choice" })).toBe("Was die Karte füllt");
    expect(computeHelper("en", { name: "ring_max" })).toBe("Empty: 100.");
    expect(computeLabel("de", { name: "blink" })).toBe("Blinken, solange alle diese zutreffen");
    expect(computeHelper("en", { name: "hold_action" })).toBeUndefined();
    expect(computeHelper("en", { name: "name" })).toBeUndefined();
  });
});
