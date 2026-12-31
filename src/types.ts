// The parts of Home Assistant's frontend API the card uses. Typed here so the
// card has no dependency on the frontend's own (unpublished) types.

export interface HassEntity {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown> & {
    friendly_name?: string;
    icon?: string;
    entity_picture?: string;
  };
  last_changed?: string;
}

export interface HomeAssistant {
  states: Record<string, HassEntity | undefined>;
  formatEntityState(stateObj: HassEntity, state?: string): string;
  /** An attribute's value as Home Assistant shows it, in the user's language and units. */
  formatEntityAttributeValue?(stateObj: HassEntity, attribute: string, value?: unknown): string;
  config?: { version?: string };
  /** The user's language, e.g. "de". */
  language?: string;
  /** Home Assistant's own texts. Changes identity when translations load. */
  localize?: (key: string) => string;
  /** The theme and dark mode. Changes identity when either changes. */
  themes?: unknown;
  user?: { id: string };
  callService(
    domain: string,
    service: string,
    data?: Record<string, unknown>,
    target?: { entity_id: string },
  ): Promise<unknown>;
}

/** A Home Assistant action, as in `tap_action` of the built-in cards. */
export interface ActionConfig {
  action: string;
  [key: string]: unknown;
}

export type Gesture = "tap" | "hold" | "double_tap";

/** A value to compare a state or an attribute with. Compared as text. */
export type Value = string | number | boolean;

/**
 * One condition on the state or an attribute of an entity. `entity` defaults
 * to the card's entity. The form of the state condition of card visibility,
 * plus `attribute`; `condition: state` may be written and is ignored.
 */
export interface Condition {
  condition?: "state";
  entity?: string;
  attribute?: string;
  state?: Value | Value[];
  state_not?: Value | Value[];
}

/**
 * A value from Home Assistant: an attribute of the card's entity, or the state
 * or an attribute of another entity.
 */
export interface ValueSource {
  entity?: string;
  attribute?: string;
}

/** A fixed text, or one from Home Assistant. */
export type TextSource = string | ValueSource;

/** A fixed number, or one from Home Assistant. */
export type NumberSource = number | ValueSource;

/** What the middle of a ring shows: the value, its percent of the maximum, or nothing. */
export type RingText = "value" | "percent" | "none";

/** A ring in place of the icon, filled as far as `value` is of `max`. */
export interface RingConfig {
  value: NumberSource;
  /** Default 100. */
  max?: NumberSource;
  /** Default "value". */
  text?: RingText;
  /** The ring and the text in it: one colour. Default: the accent, or the ink on a coloured card. */
  color?: ColorSource;
}

/** A fixed colour ("#1E88E5", [30, 136, 229], or a list for a gradient), or one from Home Assistant. */
export type ColorSource = string | number[] | string[] | ValueSource;

/**
 * What shows through the transparent parts of a picture: a colour, or "auto"
 * for a light or dark one that stands out from the picture.
 */
export type BackdropConfig = ColorSource;

/**
 * What fills the card. Left out: what the entity brings by itself, such as a
 * media player's cover art. "none": nothing, only the icon.
 */
export type BackgroundConfig =
  | "none"
  /** A picture: an address, or one from Home Assistant; an entity's `entity_picture` by default. */
  | { picture: TextSource; backdrop?: BackdropConfig }
  /** A camera's stream while it streams, else its still image. */
  | { camera: string }
  | { color: ColorSource };

/** An icon to show while its condition holds. */
export interface IconRule extends Condition {
  icon: string;
}

/** Spin the icon, one turn per `duration`, while the condition holds. */
export interface SpinRule extends Condition {
  /** "12s", "500ms", or a number of seconds. */
  duration: string | number;
}

export type Variant = "default" | "alarm" | "neutral" | "icon";

/** Which top corner holds the icon, or the ring in its place. */
export type IconPosition = "left" | "right";

/**
 * The line above the name. For a light: the brightness Home Assistant reports
 * (for a group, the average of its dimmable lights that are on), or how many
 * lights of a group are on. For a sensor: its state. Or nothing.
 */
export type LightInfo = "brightness" | "count" | "state" | "none";

export interface SquareButtonCardConfig {
  type: string;
  entity?: string;
  name?: TextSource;
  icon?: string;
  /** Text for the label line; "" leaves it empty. */
  label?: TextSource;
  variant?: Variant;
  /** The icon, or the ring in its place, at the top left or the top right. Default left. */
  icon_position?: IconPosition;
  /** When the card counts as on. Without it, by the entity's state. */
  active?: Condition[];
  /** When the card is greyed out and does nothing on a tap. */
  disabled_when?: Condition[];
  icons?: IconRule[];
  icon_spin?: SpinRule[];
  /** The ring in place of the icon. */
  ring?: RingConfig;
  /** The icon, or the ring, blinks slowly while all of these hold. */
  blink?: Condition[];
  /** Show the state in the name line instead of the name. */
  show_state?: boolean;
  /** A timer's countdown ring in place of the icon. Default on. */
  timer_ring?: boolean;
  /** What fills the card. Default: what the entity brings, such as cover art. */
  background?: BackgroundConfig;
  /** Off is the same as `background: none`, which takes its place. Default on. */
  show_picture?: boolean;
  /** What the line above the name shows. Default: a light's brightness, a sensor's state. */
  info?: LightInfo;
  tap_action?: ActionConfig;
  hold_action?: ActionConfig;
  double_tap_action?: ActionConfig;
  /** Shows a block of text on the card to copy into a bug report. */
  debug?: boolean;
  /** Takes the room of a card and shows nothing: a gap in a grid. */
  blank?: boolean;
  /** Set by the sections view's layout tab. */
  grid_options?: GridOptions;
}

export interface GridOptions {
  columns?: number | "full";
  rows?: number | "auto";
  min_columns?: number;
  max_columns?: number;
  min_rows?: number;
  max_rows?: number;
}

export interface CustomCardEntry {
  type: string;
  name?: string;
  description?: string;
  preview?: boolean;
  documentationURL?: string;
  getEntitySuggestion?: (
    hass: HomeAssistant,
    entityId: string,
  ) => { label?: string; config: Record<string, unknown> } | null;
}

declare global {
  const __VERSION__: string;

  interface Window {
    customCards?: CustomCardEntry[];
  }
}
