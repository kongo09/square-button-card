// The picture that covers the whole card: a media player's cover art, a
// camera's live stream or its still image, a picture of one's own. Pure.

import type { Backdrop } from "./backdrop";
import { domainOf } from "./domain";
import type { HassEntity, SquareButtonCardConfig } from "./types";

/**
 * - art: the cover art of a media player; in grey while it does not play.
 * - live: the camera's stream, as Motion JPEG, which an `<img>` shows as it
 *   comes. Home Assistant makes one for every camera.
 * - still: the camera's picture, fetched anew every STILL_REFRESH_MS; in grey
 *   while the camera neither streams nor records.
 * - picture: a picture from `background: picture`.
 */
export type CoverKind = "art" | "live" | "still" | "picture";

export interface Cover {
  kind: CoverKind;
  src: string;
  /**
   * Drawn in grey: the cover art of a media player that is paused or stopped,
   * the still image of a camera that does not stream.
   */
  grey: boolean;
  /** What shows through the transparent parts of a picture; it never turns grey. */
  backdrop?: Backdrop;
}

/** The domains that cover the card by themselves, and so have the option `show_picture`. */
export const PICTURE_DOMAINS: readonly string[] = ["media_player", "camera"];

/** How often a camera's still image is fetched again, as Home Assistant's own cards do. */
export const STILL_REFRESH_MS = 10_000;

/** Camera states in which the camera sends pictures of its own accord. */
const LIVE_STATES = new Set(["streaming", "recording"]);

/** Home Assistant's address of a camera's still image, and of its stream. */
const STILL_PATH = "/api/camera_proxy/";
const STREAM_PATH = "/api/camera_proxy_stream/";

const text = (value: unknown): string | undefined =>
  typeof value === "string" && value !== "" ? value : undefined;

/**
 * The address of a still image with the time of its refresh. Only Home
 * Assistant's own addresses get it; a picture from elsewhere, or one written
 * into the address itself, is taken as it is.
 */
function refreshed(src: string, nowMs: number): string {
  if (!src.startsWith("/")) return src;
  const separator = src.includes("?") ? "&" : "?";
  return `${src}${separator}time=${String(Math.floor(nowMs / STILL_REFRESH_MS))}`;
}

/**
 * Nothing covers the card by itself: `background: none`, or `show_picture:
 * false`, which said the same before `background` came.
 */
export const pictureOff = (config: SquareButtonCardConfig): boolean =>
  config.background === "none" ||
  (config.background === undefined && config.show_picture === false);

/** A camera's stream while it streams or records, else its still image in grey. */
export function cameraCover(stateObj: HassEntity, nowMs: number): Cover | undefined {
  const picture = text(stateObj.attributes.entity_picture);
  if (picture === undefined) return undefined;
  if (LIVE_STATES.has(stateObj.state) && picture.startsWith(STILL_PATH)) {
    return { kind: "live", src: STREAM_PATH + picture.slice(STILL_PATH.length), grey: false };
  }
  return {
    kind: "still",
    src: refreshed(picture, nowMs),
    grey: !LIVE_STATES.has(stateObj.state),
  };
}

/**
 * What covers the card, or undefined for the usual icon: nothing for an entity
 * that is unavailable, a media player without a picture, and nothing at all
 * with `show_picture: false`. A media player that is paused or stopped keeps
 * its cover art in grey, so the card still looks like the player it was; a
 * camera that does not stream shows its still image in grey.
 */
export function coverOf(
  config: SquareButtonCardConfig,
  stateObj: HassEntity | undefined,
  nowMs: number,
): Cover | undefined {
  if (!stateObj || pictureOff(config)) return undefined;
  if (stateObj.state === "unavailable" || stateObj.state === "unknown") return undefined;
  switch (domainOf(stateObj.entity_id)) {
    case "media_player": {
      // As Home Assistant's media control card: the copy it keeps itself first.
      const src =
        text(stateObj.attributes.entity_picture_local) ?? text(stateObj.attributes.entity_picture);
      return src === undefined
        ? undefined
        : { kind: "art", src, grey: stateObj.state !== "playing" };
    }
    case "camera":
      return cameraCover(stateObj, nowMs);
    default:
      return undefined;
  }
}

/** Milliseconds until a still image is due again. */
export const msToNextStill = (nowMs: number): number =>
  STILL_REFRESH_MS - (nowMs % STILL_REFRESH_MS) + 50;
