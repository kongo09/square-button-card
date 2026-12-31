// What fills the card: what the entity brings, or what `background:` says.

import { describe, expect, it } from "vitest";
import { backgroundOf } from "../src/background";
import { filamentOf } from "../src/filament";
import type { SquareButtonCardConfig } from "../src/types";
import { card, entity, makeHass, PORCH_CAM, SOFA_ON, SPOOL, WALKMAN } from "./fixtures";

const NOW = Date.parse("2026-12-20T12:00:03Z");
const COLOR_LAMP = entity("light.desk", "on", { rgb_color: [255, 128, 0] });
const DOORBELL = entity("image.doorbell", "2026-12-20T11:00:00+00:00", {
  entity_picture: "/api/image_proxy/image.doorbell?token=t",
});
const DOORBELL_SRC =
  "/api/image_proxy/image.doorbell?token=t&state=2026-12-20T11%3A00%3A00%2B00%3A00";
const STILL_CAM = entity("camera.garden", "idle", {
  entity_picture: "/api/camera_proxy/camera.garden?token=t",
});
const hass = makeHass([
  SOFA_ON,
  COLOR_LAMP,
  DOORBELL,
  PORCH_CAM,
  STILL_CAM,
  WALKMAN,
  SPOOL,
  entity("sensor.garden", "15.6"),
  entity("input_text.color", "#1E88E5"),
  entity("switch.gone", "unavailable", { rgb_color: [1, 2, 3] }),
  entity("camera.broken", "unavailable"),
]);

const background = (config: Partial<SquareButtonCardConfig>, active = false, h = hass) => {
  const full = card(config);
  const stateObj = full.entity ? h.states[full.entity] : undefined;
  return backgroundOf(h, full, stateObj, active, filamentOf(full, stateObj), NOW);
};

describe("left out: what the entity brings", () => {
  it("a media player's cover art, a camera's picture, a spool's colour", () => {
    expect(background({ entity: "media_player.walkman" }).cover?.kind).toBe("art");
    expect(background({ entity: "camera.porch" }).cover?.kind).toBe("live");
    expect(background({ entity: SPOOL.entity_id }).paint?.background).toBe("#042F56");
    expect(background({ entity: "light.sofa" })).toEqual({ cover: undefined });
  });

  it("the conditions of active decide its grey", () => {
    const active = [{ entity: "light.sofa", state: "on" }];
    expect(background({ entity: "media_player.walkman", active }, false).cover?.grey).toBe(true);
    expect(background({ entity: "camera.garden", active }, true).cover?.grey).toBe(false);
  });

  it("show_picture: false is nothing, as before", () => {
    expect(background({ entity: "media_player.walkman", show_picture: false })).toEqual({
      cover: undefined,
    });
  });
});

describe("none", () => {
  it("nothing, not even what the entity brings", () => {
    for (const entity of ["media_player.walkman", "camera.porch", SPOOL.entity_id]) {
      expect(background({ entity, background: "none" })).toEqual({});
    }
  });
});

describe("a colour", () => {
  it("one of Home Assistant's names, as the theme has it", () => {
    const full = card({ background: { color: "primary" } });
    const paint = backgroundOf(hass, full, undefined, false, undefined, NOW, () => "#1A237E");
    expect(paint.paint).toEqual({
      background: "var(--primary-color, #009AC7)",
      ink: "light",
      halo: false,
    });
  });

  it("fixed, from an attribute, from another entity's state", () => {
    // Black reads better on this blue than white: 5.6 to 3.7.
    expect(background({ background: { color: "#1E88E5" } }).paint).toEqual({
      background: "#1E88E5",
      ink: "dark",
      halo: false,
    });
    expect(
      background({ entity: "light.desk", background: { color: { attribute: "rgb_color" } } }).paint
        ?.background,
    ).toBe("#FF8000");
    expect(
      background({ entity: "light.sofa", background: { color: { entity: "input_text.color" } } })
        .paint?.background,
    ).toBe("#1E88E5");
  });

  it("nothing while there is no colour to read, as a light's while it is off", () => {
    const config = { entity: "light.sofa", background: { color: { attribute: "rgb_color" } } };
    expect(background(config).paint).toBeUndefined();
  });

  it("takes the place of a spool's colour, which keeps its ring", () => {
    const config = card({ entity: SPOOL.entity_id, background: { color: "#FFFFFF" } });
    expect(background(config).paint?.background).toBe("#FFFFFF");
    expect(filamentOf(config, SPOOL)?.remain).toBe(68);
  });
});

describe("a picture", () => {
  it("an address, an attribute, another entity's picture", () => {
    expect(background({ background: { picture: "/local/hall.jpg" } }).cover).toEqual({
      kind: "picture",
      src: "/local/hall.jpg",
      grey: false,
    });
    expect(
      background({ entity: "light.sofa", background: { picture: { entity: "image.doorbell" } } })
        .cover?.src,
    ).toBe(DOORBELL_SRC);
    expect(
      background({
        entity: "image.doorbell",
        background: { picture: { attribute: "entity_picture" } },
      }).cover?.src,
    ).toBe(DOORBELL_SRC);
  });

  it("an image entity's address changes with its picture, any other stays as it is", () => {
    const src = (state: string, entity_picture: string, id = "image.print") =>
      background(
        { background: { picture: { entity: id } } },
        false,
        makeHass([entity(id, state, { entity_picture })]),
      ).cover?.src;
    const proxy = "/api/image_proxy/image.print";
    expect(src("2026-12-20T11:00:00+00:00", `${proxy}?token=t`)).toBe(
      `${proxy}?token=t&state=2026-12-20T11%3A00%3A00%2B00%3A00`,
    );
    expect(src("x", proxy)).toBe(`${proxy}?state=x`);
    expect(src("x", "https://example.com/a.png")).toBe("https://example.com/a.png");
    expect(src("x", "/local/a.png")).toBe("/local/a.png");
    expect(src("home", "/api/image/serve/a", "person.alex")).toBe("/api/image/serve/a");
    // Written into the address itself, it is one's own.
    expect(background({ background: { picture: `${proxy}?token=t` } }).cover?.src).toBe(
      `${proxy}?token=t`,
    );
  });

  it("in grey while a card that switches is off; in colour on a sensor", () => {
    const picture = { picture: "/local/hall.jpg" };
    expect(background({ entity: "light.sofa", background: picture }, true).cover?.grey).toBe(false);
    expect(background({ entity: "light.sofa", background: picture }, false).cover?.grey).toBe(true);
    expect(background({ entity: "sensor.garden", background: picture }).cover?.grey).toBe(false);
    const active = [{ entity: "light.sofa", state: "on" }];
    expect(background({ entity: "sensor.garden", background: picture, active }).cover?.grey).toBe(
      true,
    );
  });

  it("a backdrop: a colour in every form, or one the card picks", () => {
    const backdrop = (value: unknown, entity = "light.sofa") =>
      background({
        entity,
        background: { picture: "/a.png", backdrop: value } as SquareButtonCardConfig["background"],
      }).cover?.backdrop;
    expect(backdrop("auto")).toBe("auto");
    expect(backdrop("white")).toEqual({
      background: "var(--white-color, #FFFFFF)",
      ink: "dark",
      halo: false,
    });
    expect(backdrop([30, 136, 229])).toMatchObject({ background: "#1E88E5" });
    expect(backdrop({ attribute: "rgb_color" }, "light.desk")).toMatchObject({
      background: "#FF8000",
    });
    expect(backdrop({ entity: "input_text.color" })).toMatchObject({ background: "#1E88E5" });
  });

  it("a backdrop leaves the picture's grey as it is", () => {
    const own = { picture: "/a.png", backdrop: "white" };
    expect(background({ entity: "light.sofa", background: own }, false).cover?.grey).toBe(true);
    expect(background({ entity: "light.sofa", background: own }, true).cover?.grey).toBe(false);
  });

  it("no backdrop without one, or while its colour cannot be read", () => {
    const plain = background({ background: { picture: "/a.png" } }).cover;
    expect(plain).not.toHaveProperty("backdrop");
    const unread = { picture: "/a.png", backdrop: { entity: "sensor.garden" } };
    expect(background({ background: unread }).cover).not.toHaveProperty("backdrop");
  });

  it("nothing without an address", () => {
    expect(
      background({ entity: "light.sofa", background: { picture: { entity: "sensor.x" } } }),
    ).toEqual({});
    expect(background({ background: { picture: "" } })).toEqual({});
  });
});

describe("a camera", () => {
  it("its stream while it streams, else its still image in grey, on any card", () => {
    expect(
      background({ entity: "light.sofa", background: { camera: "camera.porch" } }).cover,
    ).toEqual({
      kind: "live",
      src: "/api/camera_proxy_stream/camera.porch?token=t1",
      grey: false,
    });
    const still = background({ background: { camera: "camera.garden" } }).cover;
    expect(still).toMatchObject({ kind: "still", grey: true });
  });

  it("the conditions of active decide its grey", () => {
    const config = {
      entity: "light.sofa",
      background: { camera: "camera.garden" },
      active: [{ state: "on" }],
    };
    expect(background(config, true).cover?.grey).toBe(false);
  });

  it("nothing for a camera Home Assistant lacks or that is unavailable", () => {
    expect(background({ background: { camera: "camera.nowhere" } })).toEqual({});
    expect(background({ background: { camera: "camera.broken" } })).toEqual({});
  });
});

describe("an entity that is unavailable", () => {
  it("shows that, not a background", () => {
    expect(
      background({ entity: "switch.gone", background: { color: { attribute: "rgb_color" } } }),
    ).toEqual({});
  });

  it("a button that was never pressed is no such entity", () => {
    const chime = makeHass([entity("button.chime", "unknown")]);
    expect(
      background({ entity: "button.chime", background: { color: "#000" } }, false, chime).paint,
    ).toBeDefined();
  });
});
