// What fills the card: a picture (cover art, a camera, a picture of one's
// own) or a colour. Left out, the entity brings its own; `background:` says
// where it comes from instead. Pure.

import { AUTO, type Backdrop } from "./backdrop";
import { paintOf, type Paint, type ThemeColor } from "./color";
import { cameraCover, coverOf, type Cover } from "./cover";
import { domainOf, TOGGLE_DOMAINS } from "./domain";
import type { Filament } from "./filament";
import type { BackdropConfig, HassEntity, HomeAssistant, SquareButtonCardConfig } from "./types";
import { rawOf } from "./values";

export interface Background {
  /** A picture over the whole card. */
  cover?: Cover;
  /** A colour that fills the card, and the ink that reads on it. */
  paint?: Paint;
}

/** The card counts as on or off by `active`, or by the entity's state. */
const hasConditions = (config: SquareButtonCardConfig): boolean =>
  config.active !== undefined && config.active.length > 0;

/** Entities whose picture shows whether they are on: in colour when on, grey when off. */
const SWITCHED = new Set([...TOGGLE_DOMAINS, "media_player"]);

/**
 * Conditions under `active` decide whether the card is on, and so whether its
 * picture is in colour or in grey. Without them, the entity's own state does.
 */
function withActive(cover: Cover | undefined, config: SquareButtonCardConfig, active: boolean) {
  return cover && hasConditions(config) ? { ...cover, grey: !active } : cover;
}

/** Home Assistant's address of an image entity's picture. */
const IMAGE_PATH = "/api/image_proxy/";

/**
 * The address of an image entity's picture with the entity's state, which is
 * the time the picture last changed: the address alone stays the same for up to
 * five minutes, and the browser would keep the old picture. Any other address
 * is taken as it is.
 */
function withChange(src: string, stateObj: HassEntity | undefined): string {
  if (!stateObj || domainOf(stateObj.entity_id) !== "image" || !src.startsWith(IMAGE_PATH)) {
    return src;
  }
  const separator = src.includes("?") ? "&" : "?";
  return `${src}${separator}state=${encodeURIComponent(stateObj.state)}`;
}

/** `backdrop: auto`, or its colour; undefined while there is no colour to read. */
function backdropOf(
  hass: HomeAssistant,
  backdrop: BackdropConfig | undefined,
  entityId: string | undefined,
  theme: ThemeColor | undefined,
): Backdrop | undefined {
  if (backdrop === undefined || backdrop === AUTO) return backdrop;
  return paintOf(rawOf(hass, backdrop, entityId), theme);
}

/** What the entity brings by itself: cover art, a camera's picture, a spool's colour. */
function automatic(
  config: SquareButtonCardConfig,
  stateObj: HassEntity | undefined,
  active: boolean,
  filament: Filament | undefined,
  nowMs: number,
): Background {
  if (filament) return { paint: filament.paint };
  return { cover: withActive(coverOf(config, stateObj, nowMs), config, active) };
}

/**
 * The card's background. Nothing while the card's entity is unavailable: the
 * card shows that instead. A picture of one's own is grey while a card that
 * switches something is off; a camera's still image while the camera does not
 * stream. `active` decides for both when it is set.
 */
export function backgroundOf(
  hass: HomeAssistant,
  config: SquareButtonCardConfig,
  stateObj: HassEntity | undefined,
  active: boolean,
  filament: Filament | undefined,
  nowMs: number,
  theme?: ThemeColor,
): Background {
  const { background } = config;
  if (background === undefined) return automatic(config, stateObj, active, filament, nowMs);
  // `none` is the only text the config check lets through.
  if (typeof background !== "object" || stateObj?.state === "unavailable") return {};
  const entityId = config.entity || undefined;
  if ("color" in background) {
    return { paint: paintOf(rawOf(hass, background.color, entityId), theme) };
  }
  if ("camera" in background) {
    const camera = hass.states[background.camera];
    if (!camera || camera.state === "unavailable") return {};
    return { cover: withActive(cameraCover(camera, nowMs), config, active) };
  }
  const { picture } = background;
  const address = rawOf(hass, picture, entityId, "entity_picture");
  if (typeof address !== "string" || address === "") return {};
  const pictureId = typeof picture === "object" ? (picture.entity ?? entityId) : undefined;
  const src = withChange(address, pictureId === undefined ? undefined : hass.states[pictureId]);
  const switched = hasConditions(config) || SWITCHED.has(domainOf(entityId));
  const backdrop = backdropOf(hass, background.backdrop, entityId, theme);
  return {
    cover: { kind: "picture", src, grey: switched && !active, ...(backdrop && { backdrop }) },
  };
}
