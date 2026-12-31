// The editor's panels for the background and the ring: a choice, the fields
// under it, and the conversion to and from the config. Pure.
//
// A value from Home Assistant is an entity and an attribute in the form. An
// empty entity is the card's own, as in the config; the attribute picker
// lists the attributes of the entity that applies, which the form data carries
// in a key of its own (`background_of`, `ring_of`).

import { AUTO } from "./backdrop";
import { parseColor } from "./color";
import { RING_TEXTS } from "./config";
import type {
  BackdropConfig,
  BackgroundConfig,
  ColorSource,
  RingConfig,
  RingText,
  SquareButtonCardConfig,
  TextSource,
  ValueSource,
} from "./types";

/** A schema entry of Home Assistant's form. */
export interface PanelField {
  name: string;
  required?: boolean;
  selector: Record<string, unknown>;
  context?: Record<string, string>;
}

type Translate = (key: string) => string;

const isSource = (value: unknown): value is ValueSource =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const text = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;

/**
 * A source from the form's entity and attribute. An empty entity is the
 * card's, and so is the card's own entity: it is left out when an attribute
 * names what to read, so the source follows the card to another entity, and
 * written out when the state is meant. Without any entity, nothing is read.
 */
function sourceOf(
  entity: unknown,
  attribute: unknown,
  cardEntity: string | undefined,
): ValueSource | undefined {
  const id = text(entity) === cardEntity ? undefined : text(entity);
  const name = text(attribute);
  if (id !== undefined)
    return name === undefined ? { entity: id } : { entity: id, attribute: name };
  if (cardEntity === undefined) return undefined;
  return name === undefined ? { entity: cardEntity } : { attribute: name };
}

/** The entity field shows the card's own entity as empty, as its helper says. */
const shownEntity = (source: ValueSource | undefined, cardEntity: string | undefined) =>
  source?.entity === cardEntity ? undefined : source?.entity;

// ----- Background -----

/**
 * - auto: what the entity brings (cover art, a camera's picture, a spool's colour)
 * - none: nothing
 * - entity_picture: the picture of an entity, or one in an attribute
 * - url: a picture from an address
 * - camera, color: a camera's picture, a colour
 * - color_source: a colour from Home Assistant
 */
export const BACKGROUND_CHOICES = [
  "auto",
  "none",
  "entity_picture",
  "url",
  "camera",
  "color",
  "color_source",
] as const;
export type BackgroundChoice = (typeof BACKGROUND_CHOICES)[number];

/** What "auto" brings, by the card's entity; undefined when it brings nothing. */
export type AutoBackground = "art" | "camera" | "filament" | undefined;

const backgroundChoicesFor = (auto: AutoBackground): readonly BackgroundChoice[] =>
  auto === undefined ? BACKGROUND_CHOICES.slice(1) : BACKGROUND_CHOICES;

function ownBackgroundChoice(
  config: Pick<SquareButtonCardConfig, "background" | "show_picture">,
  auto: AutoBackground,
): BackgroundChoice {
  const { background } = config;
  if (background === undefined) {
    return auto !== undefined && config.show_picture !== false ? "auto" : "none";
  }
  if (typeof background !== "object") return "none";
  if ("camera" in background) return "camera";
  if ("picture" in background) return isSource(background.picture) ? "entity_picture" : "url";
  return isSource(background.color) ? "color_source" : "color";
}

/**
 * The background choice the form shows. A choice made in the form whose
 * fields are still empty stays, though the config has no background yet.
 */
export function backgroundChoice(
  config: Pick<SquareButtonCardConfig, "background" | "show_picture">,
  auto: AutoBackground,
  chosen?: BackgroundChoice,
): BackgroundChoice {
  const own = ownBackgroundChoice(config, auto);
  const open = config.background === undefined && backgroundChoicesFor(auto)[0] === own;
  return chosen !== undefined && open && backgroundChoicesFor(auto).includes(chosen) ? chosen : own;
}

/** What lies behind a picture: nothing of one's own, what the card picks, or a colour. */
export const BACKDROP_CHOICES = ["none", "auto", "color"] as const;
export type BackdropChoice = (typeof BACKDROP_CHOICES)[number];

/** The backdrop of a background; undefined for none. */
const backdropIn = (config: Pick<SquareButtonCardConfig, "background">) => {
  const { background } = config;
  return typeof background === "object" && "picture" in background
    ? background.backdrop
    : undefined;
};

/**
 * The backdrop choice the form shows. One made in the form stays while there is
 * no picture yet to have it, and "a colour" while none is picked.
 */
export function backdropChoice(
  config: Pick<SquareButtonCardConfig, "background">,
  chosen: BackdropChoice = "none",
): BackdropChoice {
  const backdrop = backdropIn(config);
  if (backdrop !== undefined) return backdrop === AUTO ? "auto" : "color";
  const { background } = config;
  const picture = typeof background === "object" && "picture" in background;
  return picture && chosen === "auto" ? "none" : chosen;
}

/** The background's fields as the form shows them. */
export function backgroundData(
  config: SquareButtonCardConfig,
  auto: AutoBackground,
  chosen?: BackgroundChoice,
  chosenBackdrop?: BackdropChoice,
): Record<string, unknown> {
  const cardEntity = config.entity || undefined;
  const background = typeof config.background === "object" ? config.background : undefined;
  const data: Record<string, unknown> = {
    background_choice: backgroundChoice(config, auto, chosen),
    backdrop_choice: backdropChoice(config, chosenBackdrop),
  };
  const backdrop = backdropIn(config);
  if (backdrop !== undefined && backdrop !== AUTO) data.bg_backdrop = ownColor(backdrop);
  let source: ValueSource | undefined;
  if (background && "picture" in background) {
    if (isSource(background.picture)) {
      source = background.picture;
      data.bg_picture_entity = shownEntity(source, cardEntity);
      data.bg_picture_attribute = source.attribute;
    } else {
      data.bg_url = background.picture;
    }
  } else if (background && "camera" in background) {
    data.bg_camera = background.camera;
  } else if (background && "color" in background) {
    if (isSource(background.color)) {
      source = background.color;
      data.bg_color_entity = shownEntity(source, cardEntity);
      data.bg_color_attribute = source.attribute;
    } else {
      data.bg_color = ownColor(background.color);
    }
  }
  data.background_of = source?.entity ?? cardEntity;
  return data;
}

/**
 * A colour as the dropdown of named colours shows it: a text as it is
 * written, such as "cyan", "magenta" or "#4af"; `[r, g, b]` as "#RRGGBB".
 * The dropdown lists a colour that is not one of its names as one's own.
 */
function ownColor(value: unknown): string | undefined {
  if (typeof value === "string") return value.trim() || undefined;
  return parseColor(value)?.hex;
}

/**
 * The colour picked or typed in, as it was written, or undefined for none. Text
 * that is no colour leaves the colour as it was, and so does one the dropdown
 * only shows another way, such as [30, 136, 229].
 */
function colorFromData(field: unknown, before: ColorSource | undefined): ColorSource | undefined {
  const picked = ownColor(field);
  if (picked === undefined) return undefined;
  const old = isSource(before) ? undefined : before;
  return parseColor(picked) === undefined || ownColor(old) === picked ? old : picked;
}

/** The picture with the backdrop the form's fields choose. */
function withBackdrop(
  picture: TextSource,
  data: Record<string, unknown>,
  before: SquareButtonCardConfig,
): BackgroundConfig {
  const old = backdropIn(before);
  let backdrop: BackdropConfig | undefined;
  if (data.backdrop_choice === "auto") backdrop = AUTO;
  else if (data.backdrop_choice === "color") {
    backdrop = colorFromData(data.bg_backdrop, old === AUTO ? undefined : old);
  }
  return backdrop === undefined ? { picture } : { picture, backdrop };
}

/**
 * The background and `show_picture` for the form's choice. A choice left as
 * it was, "auto" or "none", keeps what the config had, `show_picture` too.
 */
export function backgroundFromData(
  data: Record<string, unknown>,
  before: SquareButtonCardConfig,
  auto: AutoBackground,
): Pick<SquareButtonCardConfig, "background" | "show_picture"> {
  const offered = backgroundChoicesFor(auto);
  const picked = data.background_choice as BackgroundChoice;
  const choice = offered.includes(picked) ? picked : offered[0];
  const cardEntity = (data.entity as string | undefined) || undefined;
  const set = (background: BackgroundConfig | undefined) =>
    background === undefined ? {} : { background };
  const previous = ownBackgroundChoice(before, auto);
  if ((choice === "auto" || choice === "none") && previous === choice) {
    const kept: Pick<SquareButtonCardConfig, "background" | "show_picture"> = {};
    if (before.background !== undefined) kept.background = before.background;
    if (before.show_picture !== undefined) kept.show_picture = before.show_picture;
    return kept;
  }
  switch (choice) {
    case "auto":
      return {};
    case "none":
      return auto === undefined ? {} : { background: "none" };
    case "url": {
      const picture = text(data.bg_url);
      return set(picture === undefined ? undefined : withBackdrop(picture, data, before));
    }
    case "entity_picture": {
      // Without an attribute, the card reads the entity's `entity_picture`.
      const picture = sourceOf(data.bg_picture_entity, data.bg_picture_attribute, cardEntity);
      return set(picture === undefined ? undefined : withBackdrop(picture, data, before));
    }
    case "camera": {
      const camera = text(data.bg_camera);
      return set(camera?.startsWith("camera.") ? { camera } : undefined);
    }
    case "color": {
      const old = typeof before.background === "object" ? before.background : undefined;
      const color = colorFromData(data.bg_color, old && "color" in old ? old.color : undefined);
      return set(color === undefined ? undefined : { color });
    }
    default: {
      const color = sourceOf(data.bg_color_entity, data.bg_color_attribute, cardEntity);
      return set(color === undefined ? undefined : { color });
    }
  }
}

/** What lies behind a picture: the choice, and the colour where one is chosen. */
function backdropFields(t: Translate, choice: BackdropChoice): PanelField[] {
  const options = BACKDROP_CHOICES.map((value) => ({
    value,
    label: t(`editor.backdrop_choice.${value}`),
  }));
  const fields: PanelField[] = [
    {
      name: "backdrop_choice",
      required: true,
      selector: { select: { mode: "dropdown", options } },
    },
  ];
  if (choice === "color") fields.push({ name: "bg_backdrop", selector: { ui_color: {} } });
  return fields;
}

/** The background panel: the choice, and the fields of what is chosen. */
export function backgroundSchema(
  t: Translate,
  auto: AutoBackground,
  choice: BackgroundChoice,
  backdrop: BackdropChoice = "none",
): PanelField[] {
  const options = backgroundChoicesFor(auto).map((value) => ({
    value,
    label: t(`editor.background_choice.${value === "auto" ? `auto_${String(auto)}` : value}`),
  }));
  const fields: PanelField[] = [
    {
      name: "background_choice",
      required: true,
      selector: { select: { mode: "dropdown", options } },
    },
  ];
  const attribute = (name: string): PanelField => ({
    name,
    selector: { attribute: {} },
    context: { filter_entity: "background_of" },
  });
  switch (choice) {
    case "entity_picture":
      fields.push(
        { name: "bg_picture_entity", selector: { entity: {} } },
        attribute("bg_picture_attribute"),
        ...backdropFields(t, backdrop),
      );
      break;
    case "url":
      fields.push({ name: "bg_url", selector: { text: {} } }, ...backdropFields(t, backdrop));
      break;
    case "camera":
      fields.push({ name: "bg_camera", selector: { entity: { filter: { domain: "camera" } } } });
      break;
    case "color":
      // Home Assistant's named colours, as the tile card offers them.
      fields.push({ name: "bg_color", selector: { ui_color: {} } });
      break;
    case "color_source":
      fields.push(
        { name: "bg_color_entity", selector: { entity: {} } },
        attribute("bg_color_attribute"),
      );
      break;
    default:
  }
  return fields;
}

// ----- Ring -----

/** auto: what is left of a spool; none: no ring; ring: a ring of one's own. */
export const RING_CHOICES = ["auto", "none", "ring"] as const;
export type RingChoice = (typeof RING_CHOICES)[number];

const ringChoicesFor = (filament: boolean): readonly RingChoice[] =>
  filament ? ["auto", "ring"] : ["none", "ring"];

/** The ring choice the form shows; "ring" chosen in the form stays, though not set yet. */
export function ringChoice(
  config: Pick<SquareButtonCardConfig, "ring">,
  filament: boolean,
  custom = false,
): RingChoice {
  if (config.ring !== undefined || custom) return "ring";
  return filament ? "auto" : "none";
}

/** The ring's fields as the form shows them. */
export function ringData(
  config: SquareButtonCardConfig,
  filament: boolean,
  custom = false,
): Record<string, unknown> {
  const { ring } = config;
  const value = isSource(ring?.value) ? ring.value : undefined;
  const max = ring?.max;
  return {
    ring_choice: ringChoice(config, filament, custom),
    ring_entity: shownEntity(value, config.entity || undefined),
    ring_attribute: value?.attribute,
    ring_max: typeof max === "number" ? max : undefined,
    ring_max_attribute: isSource(max) ? max.attribute : undefined,
    ring_text: ring?.text ?? "value",
    ring_color: isSource(ring?.color) ? undefined : ownColor(ring?.color),
    ring_of: value?.entity ?? (config.entity || undefined),
  };
}

/**
 * The ring for the form's fields, or undefined for none. A maximum from an
 * attribute reads the same entity as the value. The defaults, 100 and the
 * value in the middle, are left out unless the config had them.
 */
export function ringFromData(
  data: Record<string, unknown>,
  before: SquareButtonCardConfig,
  filament: boolean,
): RingConfig | undefined {
  const choice = data.ring_choice as RingChoice;
  if (choice !== "ring" || !ringChoicesFor(filament).includes(choice)) return undefined;
  const cardEntity = (data.entity as string | undefined) || undefined;
  const value = sourceOf(data.ring_entity, data.ring_attribute, cardEntity);
  if (value === undefined) return undefined;
  const ring: RingConfig = { value };
  const maxAttribute = text(data.ring_max_attribute);
  const max = data.ring_max;
  if (maxAttribute !== undefined) {
    ring.max =
      value.entity === undefined
        ? { attribute: maxAttribute }
        : { entity: value.entity, attribute: maxAttribute };
  } else if (typeof max === "number" && Number.isFinite(max) && max > 0) {
    if (max !== 100 || before.ring?.max === 100) ring.max = max;
  }
  const shown = data.ring_text as RingText | undefined;
  if (shown !== undefined && (shown !== "value" || before.ring?.text === "value")) {
    ring.text = shown;
  }
  const color = colorFromData(data.ring_color, before.ring?.color);
  if (color !== undefined) ring.color = color;
  return ring;
}

/** The ring panel: the choice, and the ring's fields when it is one's own. */
export function ringSchema(t: Translate, filament: boolean, choice: RingChoice): PanelField[] {
  const options = ringChoicesFor(filament).map((value) => ({
    value,
    label: t(`editor.ring_choice.${value}`),
  }));
  const fields: PanelField[] = [
    { name: "ring_choice", required: true, selector: { select: { mode: "dropdown", options } } },
  ];
  if (choice !== "ring") return fields;
  const texts = RING_TEXTS.map((value) => ({ value, label: t(`editor.ring_text.${value}`) }));
  const of = { filter_entity: "ring_of" };
  fields.push(
    { name: "ring_entity", selector: { entity: {} } },
    { name: "ring_attribute", selector: { attribute: {} }, context: of },
    { name: "ring_max", selector: { number: { min: 0, step: "any", mode: "box" } } },
    { name: "ring_max_attribute", selector: { attribute: {} }, context: of },
    {
      name: "ring_text",
      required: true,
      selector: { select: { mode: "dropdown", options: texts } },
    },
    { name: "ring_color", selector: { ui_color: {} } },
  );
  return fields;
}

// ----- What the form cannot show -----

/**
 * The option the panels cannot show as it is written, or undefined: a ring
 * of a fixed number or in a colour from Home Assistant, a maximum from another
 * entity than the value's, several colours side by side, or a backdrop from
 * Home Assistant.
 */
export function panelCannotShow(config: SquareButtonCardConfig): string | undefined {
  const { ring, background } = config;
  if (ring !== undefined) {
    if (!isSource(ring.value)) return "ring";
    const { max } = ring;
    if (isSource(max)) {
      const cardEntity = config.entity || undefined;
      const same = (max.entity ?? cardEntity) === (ring.value.entity ?? cardEntity);
      if (max.attribute === undefined || !same) return "ring";
    }
    if (isSource(ring.color)) return "ring";
  }
  if (typeof background === "object" && "color" in background) {
    const { color } = background;
    if (!isSource(color) && parseColor(color) === undefined) return "background";
  }
  const backdrop = backdropIn(config);
  if (backdrop !== undefined && backdrop !== AUTO && parseColor(backdrop) === undefined) {
    return "background";
  }
  return undefined;
}

/** The keys the panels put into the form data, which are not options of the card. */
export const PANEL_KEYS: ReadonlySet<string> = new Set([
  "background_choice",
  "background_of",
  "bg_picture_entity",
  "bg_picture_attribute",
  "bg_url",
  "bg_camera",
  "bg_color",
  "bg_color_entity",
  "bg_color_attribute",
  "backdrop_choice",
  "bg_backdrop",
  "ring_choice",
  "ring_entity",
  "ring_attribute",
  "ring_max",
  "ring_max_attribute",
  "ring_text",
  "ring_color",
  "ring_of",
]);
