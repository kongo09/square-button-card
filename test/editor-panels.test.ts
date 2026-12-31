// The editor's panels for the background and the ring.

import { describe, expect, it } from "vitest";
import {
  backdropChoice,
  backgroundChoice,
  backgroundData,
  backgroundFromData,
  backgroundSchema,
  panelCannotShow,
  ringChoice,
  ringData,
  ringFromData,
  ringSchema,
  type AutoBackground,
} from "../src/editor-panels";
import type { SquareButtonCardConfig } from "../src/types";
import { card } from "./fixtures";

const t = (key: string) => key;
const names = (fields: { name: string }[]) => fields.map((field) => field.name);

/** The config's background through the form and back, with some fields changed. */
function viaForm(
  config: Partial<SquareButtonCardConfig>,
  auto: AutoBackground,
  change: Record<string, unknown> = {},
) {
  const before = card(config);
  const data = { entity: before.entity, ...backgroundData(before, auto), ...change };
  return backgroundFromData(data, before, auto);
}

describe("the background choice", () => {
  it("what the config says", () => {
    expect(backgroundChoice({}, "art")).toBe("auto");
    expect(backgroundChoice({}, undefined)).toBe("none");
    expect(backgroundChoice({ show_picture: false }, "camera")).toBe("none");
    expect(backgroundChoice({ background: "none" }, "art")).toBe("none");
    expect(backgroundChoice({ background: { picture: "/a.jpg" } }, undefined)).toBe("url");
    expect(backgroundChoice({ background: { picture: { entity: "image.a" } } }, undefined)).toBe(
      "entity_picture",
    );
    expect(backgroundChoice({ background: { camera: "camera.a" } }, undefined)).toBe("camera");
    expect(backgroundChoice({ background: { color: "#FFF" } }, undefined)).toBe("color");
    expect(backgroundChoice({ background: { color: { attribute: "x" } } }, undefined)).toBe(
      "color_source",
    );
  });

  it("a choice made in the form stays while its fields are empty", () => {
    expect(backgroundChoice({}, undefined, "camera")).toBe("camera");
    expect(backgroundChoice({}, "art", "url")).toBe("url");
    // Not over a background the config has, nor a choice the entity does not offer.
    expect(backgroundChoice({ background: { color: "#FFF" } }, undefined, "camera")).toBe("color");
    expect(backgroundChoice({}, undefined, "auto")).toBe("none");
  });
});

describe("the background through the form", () => {
  it("each kind comes back as it was", () => {
    for (const background of [
      { picture: "/local/hall.jpg" },
      { picture: { entity: "image.doorbell" } },
      { picture: { attribute: "entity_picture" } },
      { picture: { entity: "person.alex", attribute: "picture" } },
      { camera: "camera.porch" },
      { color: "#1E88E5" },
      { color: "cyan" },
      { color: "#4af" },
      { color: [30, 136, 229] },
      { color: { attribute: "rgb_color" } },
      { color: { entity: "input_text.colour" } },
      { picture: "/local/print.png", backdrop: "auto" },
      { picture: { entity: "image.print" }, backdrop: "white" },
      { picture: { entity: "image.print" }, backdrop: [30, 136, 229] },
    ] satisfies SquareButtonCardConfig["background"][]) {
      expect(viaForm({ entity: "light.a", background }, undefined)).toEqual({ background });
    }
  });

  it("auto and none keep show_picture as it was", () => {
    expect(viaForm({ entity: "media_player.a" }, "art")).toEqual({});
    expect(viaForm({ entity: "media_player.a", show_picture: true }, "art")).toEqual({
      show_picture: true,
    });
    expect(viaForm({ entity: "media_player.a", show_picture: false }, "art")).toEqual({
      show_picture: false,
    });
    expect(viaForm({ entity: "media_player.a", background: "none" }, "art")).toEqual({
      background: "none",
    });
  });

  it("a new choice writes the background", () => {
    const art = { entity: "media_player.a" };
    expect(viaForm(art, "art", { background_choice: "none" })).toEqual({ background: "none" });
    expect(viaForm({ ...art, background: "none" }, "art", { background_choice: "auto" })).toEqual(
      {},
    );
    // Where nothing fills the card by itself, nothing is nothing to write.
    expect(
      viaForm({ entity: "light.a", background: { color: "#FFF" } }, undefined, {
        background_choice: "none",
      }),
    ).toEqual({});
    const light = { entity: "light.a" };
    expect(
      viaForm(light, undefined, { background_choice: "color", bg_color: "deep-orange" }),
    ).toEqual({ background: { color: "deep-orange" } });
    // A colour typed into the dropdown is written as it was typed.
    expect(viaForm(light, undefined, { background_choice: "color", bg_color: "#ff0000" })).toEqual({
      background: { color: "#ff0000" },
    });
    expect(
      viaForm(light, undefined, { background_choice: "color", bg_color: " magenta " }),
    ).toEqual({ background: { color: "magenta" } });
    // Typed in, but no colour: the colour stays; without one, there is none.
    const blue = { ...light, background: { color: "#1E88E5" } };
    expect(viaForm(blue, undefined, { bg_color: "bluish" })).toEqual({
      background: { color: "#1E88E5" },
    });
    expect(viaForm(light, undefined, { background_choice: "color", bg_color: "bluish" })).toEqual(
      {},
    );
    expect(
      viaForm({ ...light, background: { color: { attribute: "rgb_color" } } }, undefined, {
        background_choice: "color",
        bg_color: "bluish",
      }),
    ).toEqual({});
    expect(
      viaForm({ ...light, background: { color: "#1E88E5" } }, undefined, { bg_color: "teal" }),
    ).toEqual({ background: { color: "teal" } });
    expect(
      viaForm(light, undefined, {
        background_choice: "color_source",
        bg_color_attribute: "rgb_color",
      }),
    ).toEqual({ background: { color: { attribute: "rgb_color" } } });
    expect(viaForm(light, undefined, { background_choice: "color_source" })).toEqual({
      background: { color: { entity: "light.a" } },
    });
    // The card's own entity, as the form shows it after that, is left out with an attribute.
    expect(
      viaForm(light, undefined, {
        background_choice: "color_source",
        bg_color_entity: "light.a",
        bg_color_attribute: "rgb_color",
      }),
    ).toEqual({ background: { color: { attribute: "rgb_color" } } });
    expect(
      viaForm(light, undefined, {
        background_choice: "entity_picture",
        bg_picture_entity: "image.door",
      }),
    ).toEqual({ background: { picture: { entity: "image.door" } } });
    expect(viaForm(light, undefined, { background_choice: "url", bg_url: " /a.jpg " })).toEqual({
      background: { picture: "/a.jpg" },
    });
  });

  it("a backdrop goes with a picture", () => {
    const print = { entity: "sensor.print", background: { picture: { entity: "image.print" } } };
    const { picture } = print.background;
    expect(viaForm(print, undefined, { backdrop_choice: "auto" })).toEqual({
      background: { picture, backdrop: "auto" },
    });
    expect(
      viaForm(print, undefined, { backdrop_choice: "color", bg_backdrop: " magenta " }),
    ).toEqual({ background: { picture, backdrop: "magenta" } });
    // "A colour" is chosen, and none is picked yet, or what was typed is none.
    expect(viaForm(print, undefined, { backdrop_choice: "color" })).toEqual({
      background: { picture },
    });
    const auto = { ...print, background: { picture, backdrop: "auto" } };
    expect(viaForm(auto, undefined, { backdrop_choice: "color", bg_backdrop: "bluish" })).toEqual({
      background: { picture },
    });
    const white = { ...print, background: { picture, backdrop: "white" } };
    expect(viaForm(white, undefined, { bg_backdrop: "bluish" })).toEqual({
      background: { picture, backdrop: "white" },
    });
    expect(viaForm(white, undefined, { backdrop_choice: "none" })).toEqual({
      background: { picture },
    });
    // It stays when the picture comes from elsewhere, and goes with the picture.
    expect(viaForm(auto, undefined, { background_choice: "url", bg_url: "/a.png" })).toEqual({
      background: { picture: "/a.png", backdrop: "auto" },
    });
    expect(
      viaForm(auto, undefined, { background_choice: "camera", bg_camera: "camera.a" }),
    ).toEqual({ background: { camera: "camera.a" } });
  });

  it("the backdrop choice: what the config says, or one made in the form", () => {
    const picture = { background: { picture: "/a.png" } };
    expect(backdropChoice({})).toBe("none");
    expect(backdropChoice(picture)).toBe("none");
    expect(backdropChoice({ background: { ...picture.background, backdrop: "auto" } })).toBe(
      "auto",
    );
    expect(
      backdropChoice({ background: { ...picture.background, backdrop: "teal" } }, "auto"),
    ).toBe("color");
    // No colour picked yet; no picture yet to go behind.
    expect(backdropChoice(picture, "color")).toBe("color");
    expect(backdropChoice({}, "auto")).toBe("auto");
    // Taken out of the YAML.
    expect(backdropChoice(picture, "auto")).toBe("none");
  });

  it("nothing while the fields are empty or wrong", () => {
    const light = { entity: "light.a" };
    expect(viaForm(light, undefined, { background_choice: "url" })).toEqual({});
    expect(viaForm(light, undefined, { background_choice: "camera" })).toEqual({});
    expect(
      viaForm(light, undefined, { background_choice: "camera", bg_camera: "light.b" }),
    ).toEqual({});
    expect(viaForm(light, undefined, { background_choice: "color" })).toEqual({});
    // Without an entity, there is nothing to read.
    expect(viaForm({}, undefined, { background_choice: "color_source" })).toEqual({});
  });

  it("a choice the entity does not offer is its first", () => {
    expect(viaForm({ entity: "light.a" }, undefined, { background_choice: "auto" })).toEqual({});
  });

  it("shows the card's own entity as an empty field", () => {
    const own = card({ entity: "light.a", background: { color: { entity: "light.a" } } });
    expect(backgroundData(own, undefined)).toMatchObject({
      bg_color_entity: undefined,
      background_of: "light.a",
    });
    const ring = card({ entity: "sensor.a", ring: { value: { entity: "sensor.a" } } });
    expect(ringData(ring, false)).toMatchObject({ ring_entity: undefined, ring_of: "sensor.a" });
  });

  it("the attribute picker lists the attributes of the entity that applies", () => {
    expect(backgroundData(card({ entity: "light.a" }), undefined).background_of).toBe("light.a");
    expect(
      backgroundData(
        card({ entity: "light.a", background: { color: { entity: "light.b", attribute: "x" } } }),
        undefined,
      ).background_of,
    ).toBe("light.b");
  });
});

describe("the background panel", () => {
  it("offers what the entity brings first, and the fields of the choice", () => {
    const art = backgroundSchema(t, "art", "auto");
    const options = (art[0]?.selector.select as { options: { value: string; label: string }[] })
      .options;
    expect(options[0]).toEqual({ value: "auto", label: "editor.background_choice.auto_art" });
    expect(names(art)).toEqual(["background_choice"]);
    const choices = backgroundSchema(t, undefined, "none")[0]?.selector.select as {
      options: { value: string }[];
    };
    expect(choices.options.map((option) => option.value)).toEqual([
      "none",
      "entity_picture",
      "url",
      "camera",
      "color",
      "color_source",
    ]);
    expect(names(backgroundSchema(t, undefined, "entity_picture"))).toEqual([
      "background_choice",
      "bg_picture_entity",
      "bg_picture_attribute",
      "backdrop_choice",
    ]);
    expect(names(backgroundSchema(t, undefined, "url"))).toEqual([
      "background_choice",
      "bg_url",
      "backdrop_choice",
    ]);
    const backdrop = backgroundSchema(t, undefined, "url", "color");
    expect(backdrop.at(-1)).toEqual({ name: "bg_backdrop", selector: { ui_color: {} } });
    expect(backdrop.at(-2)?.selector).toEqual({
      select: {
        mode: "dropdown",
        options: ["none", "auto", "color"].map((value) => ({
          value,
          label: `editor.backdrop_choice.${value}`,
        })),
      },
    });
    expect(names(backgroundSchema(t, undefined, "camera")).at(-1)).toBe("bg_camera");
    expect(backgroundSchema(t, undefined, "color").at(-1)).toEqual({
      name: "bg_color",
      selector: { ui_color: {} },
    });
    const source = backgroundSchema(t, undefined, "color_source");
    expect(names(source).slice(1)).toEqual(["bg_color_entity", "bg_color_attribute"]);
    expect(source[2]?.context).toEqual({ filter_entity: "background_of" });
  });
});

describe("the ring", () => {
  const spoolman = {
    value: { attribute: "remaining_weight" },
    max: { attribute: "initial_weight" },
    text: "percent" as const,
  };

  it("its choice: what the config says, or one's own chosen in the form", () => {
    expect(ringChoice({}, false)).toBe("none");
    expect(ringChoice({}, true)).toBe("auto");
    expect(ringChoice({}, false, true)).toBe("ring");
    expect(ringChoice({ ring: spoolman }, false)).toBe("ring");
  });

  it("comes back through the form as it was", () => {
    for (const ring of [
      spoolman,
      { value: { entity: "sensor.battery" } },
      {
        value: { entity: "sensor.tank", attribute: "level" },
        max: { entity: "sensor.tank", attribute: "size" },
      },
      { value: { attribute: "x" }, max: 100, text: "value" as const },
      { value: { attribute: "x" }, max: 50, text: "none" as const },
      { value: { attribute: "x" }, color: "grey" },
      { value: { attribute: "x" }, color: [30, 136, 229] },
    ]) {
      const before = card({ entity: "sensor.a", ring });
      expect(
        ringFromData({ entity: "sensor.a", ...ringData(before, false) }, before, false),
      ).toEqual(ring);
    }
  });

  it("a ring of one's own: the card's state, until a value is set", () => {
    const before = card({ entity: "sensor.a" });
    const data = { entity: "sensor.a", ...ringData(before, false), ring_choice: "ring" };
    expect(ringFromData(data, before, false)).toEqual({ value: { entity: "sensor.a" } });
    expect(
      ringFromData(
        { ...data, ring_entity: "sensor.b", ring_max_attribute: "max", ring_text: "percent" },
        before,
        false,
      ),
    ).toEqual({
      value: { entity: "sensor.b" },
      max: { entity: "sensor.b", attribute: "max" },
      text: "percent",
    });
    // A colour is written as it was typed; text that is none is not.
    expect(ringFromData({ ...data, ring_color: "grey" }, before, false)).toEqual({
      value: { entity: "sensor.a" },
      color: "grey",
    });
    expect(ringFromData({ ...data, ring_color: "greyish" }, before, false)).toEqual({
      value: { entity: "sensor.a" },
    });
    // 100 is the default, a maximum of 0 is none.
    expect(ringFromData({ ...data, ring_max: 100 }, before, false)).toEqual({
      value: { entity: "sensor.a" },
    });
    expect(ringFromData({ ...data, ring_max: 0 }, before, false)).toEqual({
      value: { entity: "sensor.a" },
    });
    // Without an entity, there is nothing to read.
    expect(ringFromData({ ring_choice: "ring" }, card({}), false)).toBeUndefined();
  });

  it("none, or what is left of a spool: no ring of one's own", () => {
    const before = card({ entity: "sensor.a", ring: spoolman });
    const data = { entity: "sensor.a", ...ringData(before, false) };
    expect(ringFromData({ ...data, ring_choice: "none" }, before, false)).toBeUndefined();
    expect(ringFromData({ ...data, ring_choice: "auto" }, before, true)).toBeUndefined();
    expect(ringFromData({ ...data, ring_choice: "auto" }, before, false)).toBeUndefined();
  });

  it("the panel: the choice, and the fields of one's own ring", () => {
    expect(names(ringSchema(t, false, "none"))).toEqual(["ring_choice"]);
    const spool = ringSchema(t, true, "auto")[0]?.selector.select as {
      options: { value: string }[];
    };
    expect(spool.options.map((option) => option.value)).toEqual(["auto", "ring"]);
    const own = ringSchema(t, false, "ring");
    expect(names(own)).toEqual([
      "ring_choice",
      "ring_entity",
      "ring_attribute",
      "ring_max",
      "ring_max_attribute",
      "ring_text",
      "ring_color",
    ]);
    expect(own[2]?.context).toEqual({ filter_entity: "ring_of" });
  });
});

describe("what the panels cannot show", () => {
  it("a fixed value, a maximum from another entity, several colours", () => {
    const ring = (value: unknown, max?: unknown) =>
      card({ entity: "sensor.a", ring: { value, max } as SquareButtonCardConfig["ring"] });
    expect(panelCannotShow(ring(3))).toBe("ring");
    expect(panelCannotShow(ring({ attribute: "x" }, { entity: "sensor.b", attribute: "y" }))).toBe(
      "ring",
    );
    expect(panelCannotShow(ring({ attribute: "x" }, { entity: "sensor.b" }))).toBe("ring");
    expect(panelCannotShow(ring({ attribute: "x" }, { attribute: "y" }))).toBeUndefined();
    const colored = (color: string | { attribute: string }) =>
      panelCannotShow(card({ entity: "sensor.a", ring: { value: { attribute: "x" }, color } }));
    expect(colored({ attribute: "y" })).toBe("ring");
    expect(colored("grey")).toBeUndefined();
    expect(
      panelCannotShow(ring({ entity: "sensor.a" }, { entity: "sensor.a", attribute: "y" })),
    ).toBeUndefined();
    expect(panelCannotShow(card({ background: { color: ["#FFF", "#000"] } }))).toBe("background");
    expect(panelCannotShow(card({ background: { color: "#FFF" } }))).toBeUndefined();
    expect(panelCannotShow(card({ background: "none" }))).toBeUndefined();
    const backed = (backdrop: string | string[] | { attribute: string }) =>
      panelCannotShow(card({ background: { picture: "/a.png", backdrop } }));
    expect(backed({ attribute: "rgb_color" })).toBe("background");
    expect(backed(["#FFF", "#000"])).toBe("background");
    expect(backed("auto")).toBeUndefined();
    expect(backed("white")).toBeUndefined();
  });
});
