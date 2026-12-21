// The picture over the whole card: cover art, a camera's stream or still image.

import { describe, expect, it } from "vitest";
import { coverOf, msToNextStill, STILL_REFRESH_MS } from "../src/cover";
import { card, entity, PORCH_CAM, SOFA_ON, WALKMAN } from "./fixtures";

const NOW = Date.parse("2026-12-20T12:00:03Z");
const BUCKET = String(Math.floor(NOW / STILL_REFRESH_MS));

describe("a media player", () => {
  it("that plays: its cover art, in colour", () => {
    expect(coverOf(card({}), WALKMAN, NOW)).toEqual({
      kind: "art",
      src: "/api/media_player_proxy/media_player.walkman?token=t1&cache=c1",
      grey: false,
    });
  });

  it("prefers the copy Home Assistant keeps itself, as its media control card does", () => {
    const local = entity("media_player.a", "playing", {
      entity_picture: "https://example.invalid/art.jpg",
      entity_picture_local: "/api/media_player_proxy/media_player.a?token=t",
    });
    expect(coverOf(card({}), local, NOW)?.src).toBe(
      "/api/media_player_proxy/media_player.a?token=t",
    );
  });

  it.each(["paused", "idle", "on", "off", "buffering"])(
    "that is %s: its cover art, in grey",
    (state) => {
      const player = entity("media_player.walkman", state, WALKMAN.attributes);
      expect(coverOf(card({}), player, NOW)).toEqual({
        kind: "art",
        src: WALKMAN.attributes.entity_picture,
        grey: true,
      });
    },
  );

  it.each(["unavailable", "unknown"])("that is %s: no cover", (state) => {
    const player = entity("media_player.walkman", state, WALKMAN.attributes);
    expect(coverOf(card({}), player, NOW)).toBeUndefined();
  });

  it("that stopped and dropped its picture: no cover", () => {
    expect(coverOf(card({}), entity("media_player.walkman", "idle"), NOW)).toBeUndefined();
  });

  it("that plays without a picture: no cover", () => {
    expect(coverOf(card({}), entity("media_player.radio", "playing"), NOW)).toBeUndefined();
    const empty = entity("media_player.radio", "playing", { entity_picture: "" });
    expect(coverOf(card({}), empty, NOW)).toBeUndefined();
  });
});

describe("a camera", () => {
  it.each(["streaming", "recording"])("that is %s: the live stream", (state) => {
    const camera = entity("camera.porch", state, PORCH_CAM.attributes);
    expect(coverOf(card({}), camera, NOW)).toEqual({
      kind: "live",
      src: "/api/camera_proxy_stream/camera.porch?token=t1",
      grey: false,
    });
  });

  it("that is idle: its still image in grey, with the time of the refresh", () => {
    const camera = entity("camera.porch", "idle", PORCH_CAM.attributes);
    expect(coverOf(card({}), camera, NOW)).toEqual({
      kind: "still",
      src: `/api/camera_proxy/camera.porch?token=t1&time=${BUCKET}`,
      grey: true,
    });
    // The same address until the next refresh is due.
    expect(coverOf(card({}), camera, NOW + 1000)?.src).toBe(coverOf(card({}), camera, NOW)?.src);
    expect(coverOf(card({}), camera, NOW + STILL_REFRESH_MS)?.src).not.toBe(
      coverOf(card({}), camera, NOW)?.src,
    );
  });

  it("whose picture is not Home Assistant's: as it is, still", () => {
    const own = entity("camera.a", "streaming", { entity_picture: "data:image/png;base64,AA" });
    expect(coverOf(card({}), own, NOW)).toEqual({
      kind: "still",
      src: "data:image/png;base64,AA",
      grey: false,
    });
    const path = entity("camera.b", "idle", { entity_picture: "/local/b.jpg" });
    expect(coverOf(card({}), path, NOW)).toEqual({
      kind: "still",
      src: `/local/b.jpg?time=${BUCKET}`,
      grey: true,
    });
  });

  it.each(["unavailable", "unknown"])("that is %s: no cover", (state) => {
    const camera = entity("camera.porch", state, PORCH_CAM.attributes);
    expect(coverOf(card({}), camera, NOW)).toBeUndefined();
  });

  it("without a picture: no cover", () => {
    expect(coverOf(card({}), entity("camera.porch", "idle"), NOW)).toBeUndefined();
  });
});

describe("anything else", () => {
  it("no cover with show_picture: false, for anything else, and without an entity", () => {
    expect(coverOf(card({ show_picture: false }), WALKMAN, NOW)).toBeUndefined();
    expect(coverOf(card({ show_picture: false }), PORCH_CAM, NOW)).toBeUndefined();
    expect(coverOf(card({ show_picture: true }), PORCH_CAM, NOW)?.kind).toBe("live");
    expect(coverOf(card({}), SOFA_ON, NOW)).toBeUndefined();
    const person = entity("person.alex", "home", { entity_picture: "/a.png" });
    expect(coverOf(card({}), person, NOW)).toBeUndefined();
    expect(coverOf(card({}), undefined, NOW)).toBeUndefined();
  });
});

describe("msToNextStill", () => {
  it("waits until the next refresh, a little after it", () => {
    expect(msToNextStill(NOW)).toBe(STILL_REFRESH_MS - 3000 + 50);
    expect(msToNextStill(Math.floor(NOW / STILL_REFRESH_MS) * STILL_REFRESH_MS)).toBe(
      STILL_REFRESH_MS + 50,
    );
  });
});
