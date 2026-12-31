// The visual editor's form: a schema for Home Assistant's ha-form, and the
// conversion between the card's config and the form's data. Pure.
//
// The lists (active, disabled_when, blink, icons, icon_spin) use Home Assistant's
// object selector with fields, so each entry is a small form of its own. In
// the form, `state` and `state_not` are always lists of texts; in the config a
// single value stays a single value, so hand-written YAML is kept as it was.

import { defaultAction, POPUP_ACTION } from "./actions";
import { configProblem, ICON_POSITIONS, VARIANTS } from "./config";
import {
  backgroundData,
  backgroundFromData,
  backgroundSchema,
  PANEL_KEYS,
  panelCannotShow,
  ringData,
  ringFromData,
  ringSchema,
  type AutoBackground,
  type BackdropChoice,
  type BackgroundChoice,
} from "./editor-panels";
import { domainOf, hasBrightness, PRESENCE_DOMAINS, READING_DOMAINS } from "./domain";
import { isFilament } from "./filament";
import { localize, pageLanguage, type StringKey } from "./localize";
import type { ActionConfig, HassEntity, SquareButtonCardConfig, Value } from "./types";

export interface FormSchema {
  name: string;
  type?: string;
  title?: string;
  required?: boolean;
  selector?: Record<string, unknown>;
  context?: Record<string, string>;
  schema?: FormSchema[];
  flatten?: boolean;
  column_min_width?: string;
}

export const LIST_OPTIONS = ["active", "disabled_when", "blink", "icons", "icon_spin"] as const;
type ListOption = (typeof LIST_OPTIONS)[number];

/** The options whose label and helper text come from the card's own strings. */
const OWN_LABELS = new Set([
  "label_choice",
  "label",
  "variant",
  "icon_position",
  "show_state",
  "timer_ring",
  "hold",
  "debug",
  "blank",
  ...LIST_OPTIONS,
  ...PANEL_KEYS,
]);

/**
 * What the form shows for an option the config does not set. Such a value is
 * not written back, unless the config had it.
 */
const FORM_DEFAULTS: Record<string, unknown> = {
  variant: "default",
  icon_position: "left",
  timer_ring: true,
  blank: false,
};

/** Options the form offers for some domains only. */
const ONLY_FOR: Record<string, readonly string[]> = {
  timer_ring: ["timer"],
};

/** Options the panels write, from fields of their own. */
const PANEL_OPTIONS = new Set(["background", "show_picture", "ring"]);

/**
 * What the label, the line above the name, shows, as the form offers it. In
 * the config this is `label` and `info`. "auto" is what the card shows by
 * itself: a light's brightness, a sensor's state, a spool's kind of filament,
 * a person's name. "text" shows a field for a text of one's own.
 */
export const LABEL_CHOICES = ["auto", "count", "text", "none"] as const;
export type LabelChoice = (typeof LABEL_CHOICES)[number];

/** What "auto" shows for a domain; undefined where the label is empty by itself. */
function autoLabel(
  domain: string,
  context: FormContext,
): "brightness" | "kind" | "state" | "name" | undefined {
  if (domain === "light") return "brightness";
  if (context.filament) return "kind";
  if (READING_DOMAINS.has(domain)) return "state";
  return PRESENCE_DOMAINS.has(domain) ? "name" : undefined;
}

/** The label choices for a domain, the one the card makes by itself first. */
function labelChoicesFor(domain: string, context: FormContext): readonly LabelChoice[] {
  if (domain === "light") return LABEL_CHOICES;
  return autoLabel(domain, context) === undefined ? ["none", "text"] : ["auto", "text", "none"];
}

/** The label choice the form shows for a config. */
export function labelChoice(
  config: Pick<SquareButtonCardConfig, "label" | "info">,
  domain: string,
  context: FormContext,
): LabelChoice {
  if (context.customLabel) return "text";
  if (typeof config.label === "string") return config.label === "" ? "none" : "text";
  if (config.info === "none") return "none";
  if (config.info === "count" && domain === "light") return "count";
  return labelChoicesFor(domain, context)[0] ?? "none";
}

/**
 * The label and info for the form's choice. A choice left as it was keeps
 * what the config had, so hand-written YAML stays; a choice the domain does
 * not offer, left in the form after picking another entity, is its default.
 */
function labelOf(
  data: Record<string, unknown>,
  before: Record<string, unknown>,
  domain: string,
  context: FormContext,
): Pick<SquareButtonCardConfig, "label" | "info"> {
  const offered = labelChoicesFor(domain, context);
  const picked = data.label_choice as LabelChoice;
  const choice = offered.includes(picked) ? picked : offered[0];
  const previous = labelChoice(before, domain, { ...context, customLabel: false });
  const keep = (value: unknown) => (typeof value === "string" ? value : undefined);
  const info = keep(before.info) as SquareButtonCardConfig["info"];
  switch (choice) {
    case "text": {
      const text = keep(data.label);
      return text ? { label: text } : {};
    }
    case "count":
      return { info: "count" };
    case "none":
      if (previous !== "none") return offered[0] === "none" ? {} : { label: "" };
      break;
    default:
      if (previous !== choice) return {};
  }
  const label = keep(before.label);
  return { ...(label === undefined ? {} : { label }), ...(info ? { info } : {}) };
}

/**
 * What a hold does, as the form offers it. Each choice but "custom" is one
 * hold action; "custom" shows Home Assistant's action field for any other.
 */
export const HOLD_CHOICES = ["dimmer", "info", "custom", "none"] as const;
export type HoldChoice = (typeof HOLD_CHOICES)[number];

const HOLD_ACTIONS: Record<Exclude<HoldChoice, "custom">, string> = {
  dimmer: POPUP_ACTION,
  info: "more-info",
  none: "none",
};

/** What the form needs to know beyond the config. */
export interface FormContext {
  /** The card's entity is a light that can be dimmed. */
  dimmable: boolean;
  /**
   * What a hold does without a hold action. Without it: the slider for a light
   * that can be dimmed, else nothing.
   */
  defaultHold?: HoldChoice;
  /** "Custom action" was chosen, perhaps before an action was set. */
  customHold?: boolean;
  /** The entity is a spool of filament, whose colour fills the card as a picture does. */
  filament?: boolean;
  /** "Your own text" was chosen for the label, perhaps before a text was typed. */
  customLabel?: boolean;
  /** The background chosen in the form, perhaps before its fields are filled in. */
  backgroundChoice?: BackgroundChoice;
  /** The backdrop chosen in the form, perhaps before its colour is picked. */
  backdropChoice?: BackdropChoice;
  /** "A ring of your own" was chosen, perhaps before its value was set. */
  customRing?: boolean;
}

/** What fills the card by itself: cover art, a camera's picture, a filament's colour. */
export function autoBackground(domain: string, context: FormContext): AutoBackground {
  if (domain === "media_player") return "art";
  if (domain === "camera") return "camera";
  return context.filament ? "filament" : undefined;
}

/** The choice that stands for the entity's own hold action. */
const defaultHoldOf = (context: FormContext): HoldChoice =>
  context.defaultHold ?? (context.dimmable ? "dimmer" : "none");

/** The hold choice the form shows for a hold action. */
export function holdChoice(action: ActionConfig | undefined, context: FormContext): HoldChoice {
  if (context.customHold) return "custom";
  if (action === undefined) return defaultHoldOf(context);
  switch (action.action) {
    case POPUP_ACTION:
      return "dimmer";
    case "more-info":
      return "info";
    case "none":
      return "none";
    default:
      return "custom";
  }
}

/**
 * The hold action for a choice. The default of the entity is not written out,
 * unless the config had a hold action; "custom" keeps the action field's.
 */
function holdActionOf(
  choice: HoldChoice,
  fieldAction: unknown,
  previous: unknown,
  context: FormContext,
): unknown {
  if (choice === "custom") return fieldAction;
  if (choice === defaultHoldOf(context) && previous === undefined) return undefined;
  return { action: HOLD_ACTIONS[choice] };
}

/** The form's context for the card's entity, as Home Assistant has it now. */
export function formContext(
  entity: string | undefined,
  stateObj: HassEntity | undefined,
  chosen: Pick<
    FormContext,
    "customHold" | "customLabel" | "backgroundChoice" | "backdropChoice" | "customRing"
  > = {},
): FormContext {
  const dimmable = hasBrightness(stateObj);
  const defaultHold = holdChoice(defaultAction("hold", entity, stateObj), { dimmable });
  return {
    dimmable,
    defaultHold,
    customHold: chosen.customHold ?? false,
    customLabel: chosen.customLabel ?? false,
    ...(chosen.backgroundChoice ? { backgroundChoice: chosen.backgroundChoice } : {}),
    ...(chosen.backdropChoice ? { backdropChoice: chosen.backdropChoice } : {}),
    customRing: chosen.customRing ?? false,
    filament: isFilament(stateObj),
  };
}

const toList = (value: Value | Value[] | undefined): string[] | undefined =>
  value === undefined ? undefined : (Array.isArray(value) ? value : [value]).map(String);

/** One text stays one text; an empty list goes away. */
function fromList(value: unknown): Value | Value[] | undefined {
  if (!Array.isArray(value)) return value as Value | undefined;
  const items = (value as unknown[]).filter(
    (item): item is Value => item !== "" && item !== null && item !== undefined,
  );
  if (items.length === 0) return undefined;
  return items.length === 1 ? items[0] : items;
}

function mapList(
  list: unknown,
  convert: (key: "state" | "state_not", value: unknown) => unknown,
): unknown {
  if (!Array.isArray(list)) return list;
  return (list as unknown[]).map((item) => {
    if (typeof item !== "object" || item === null) return item;
    const { state, state_not, ...entry } = item as Record<string, unknown>;
    const wanted = convert("state", state);
    const unwanted = convert("state_not", state_not);
    if (wanted !== undefined) entry.state = wanted;
    if (unwanted !== undefined) entry.state_not = unwanted;
    return entry;
  });
}

/** The config as the form shows it. */
export function toFormData(
  config: SquareButtonCardConfig,
  context: FormContext = { dimmable: false },
): Record<string, unknown> {
  // The form would show an option never set as off or empty.
  const domain = domainOf(config.entity || undefined);
  const data: Record<string, unknown> = {
    ...config,
    label_choice: labelChoice(config, domain, context),
    hold: holdChoice(config.hold_action, context),
    ...backgroundData(
      config,
      autoBackground(domain, context),
      context.backgroundChoice,
      context.backdropChoice,
    ),
    ...ringData(config, context.filament === true, context.customRing),
  };
  // After the config's own options: one chosen in the form goes to the end of the YAML.
  for (const [option, value] of Object.entries(FORM_DEFAULTS)) {
    if (data[option] === undefined) data[option] = value;
  }
  for (const option of LIST_OPTIONS) {
    if (data[option] === undefined) continue;
    data[option] = mapList(data[option], (_key, value) =>
      value === undefined ? undefined : toList(value as Value | Value[]),
    );
  }
  return data;
}

/**
 * The form's data as a config: empty texts, empty lists and defaults left out.
 * A default the previous config wrote out stays. An option of another domain
 * keeps the value the config had. The hold choice becomes the hold action, the
 * label choice the label and info, the panels' fields the background and ring.
 */
export function fromFormData(
  data: Record<string, unknown>,
  previous?: SquareButtonCardConfig,
  context: FormContext = { dimmable: false },
): SquareButtonCardConfig {
  const before: Record<string, unknown> = { ...previous };
  const domain = domainOf((data.entity as string | undefined) || undefined);
  const config: Record<string, unknown> = {};
  const hold =
    data.hold === undefined
      ? data.hold_action
      : holdActionOf(data.hold as HoldChoice, data.hold_action, before.hold_action, context);
  if (hold !== undefined) config.hold_action = hold;
  const label =
    data.label_choice === undefined ? undefined : labelOf(data, before, domain, context);
  const panels = data.background_choice !== undefined;
  for (const [key, value] of Object.entries(data)) {
    if (key === "hold" || key === "hold_action" || key === "label_choice") continue;
    if (PANEL_KEYS.has(key) || (panels && PANEL_OPTIONS.has(key))) continue;
    if (label && (key === "label" || key === "info")) {
      // Where the label stood, so the YAML keeps its order.
      if (key === "label") Object.assign(config, label);
      continue;
    }
    if (key in ONLY_FOR && !ONLY_FOR[key]?.includes(domain)) {
      if (before[key] !== undefined) config[key] = before[key];
      continue;
    }
    if (value === undefined || value === "") continue;
    if (key in FORM_DEFAULTS && value === FORM_DEFAULTS[key] && before[key] !== value) continue;
    if ((LIST_OPTIONS as readonly string[]).includes(key)) {
      if (!Array.isArray(value) || value.length === 0) continue;
      config[key] = mapList(value, (_name, item) => fromList(item));
      continue;
    }
    config[key] = value;
  }
  if (label && !("label" in data)) Object.assign(config, label);
  if (panels) {
    const old = (previous ?? {}) as SquareButtonCardConfig;
    Object.assign(config, backgroundFromData(data, old, autoBackground(domain, context)));
    const ring = ringFromData(data, old, context.filament === true);
    if (ring) config.ring = ring;
  }
  return config as unknown as SquareButtonCardConfig;
}

/**
 * Throws for a config the form would damage: Home Assistant then shows YAML.
 * An entry that only lacks a state, an icon or a duration is not one of them:
 * the form shows it for completing, and the preview names what is missing.
 */
export function assertConfig(config: Record<string, unknown>): void {
  const problem = configProblem(config, false);
  if (problem) throw new Error(localize(problem.key, pageLanguage(), problem.values));
  // The form's text fields would turn a text from Home Assistant into "[object Object]".
  for (const option of ["name", "label"]) {
    if (typeof config[option] === "object" && config[option] !== null) {
      throw new Error(localize("error.yaml_only", pageLanguage(), { option }));
    }
  }
  const option = panelCannotShow(config as unknown as SquareButtonCardConfig);
  if (option) throw new Error(localize("error.yaml_shape", pageLanguage(), { option }));
}

const text = (label: string) => ({ label, selector: { text: {} } });

function conditionFields(t: (key: StringKey) => string, withEntity = true) {
  return {
    ...(withEntity
      ? { entity: { label: t("editor.field.entity"), selector: { entity: {} } } }
      : {}),
    attribute: text(t("editor.field.attribute")),
    state: { label: t("editor.field.state"), selector: { text: { multiple: true } } },
    state_not: { label: t("editor.field.state_not"), selector: { text: { multiple: true } } },
  };
}

function listField(
  name: ListOption,
  fields: Record<string, unknown>,
  labelField: string,
  descriptionField?: string,
): FormSchema {
  return {
    name,
    selector: {
      object: {
        multiple: true,
        label_field: labelField,
        ...(descriptionField ? { description_field: descriptionField } : {}),
        fields,
      },
    },
  };
}

/**
 * The form for a card whose entity has this domain. The brightness slider is
 * a hold choice for a light that can be dimmed; Home Assistant's action field
 * for the hold shows when "custom" is chosen. A blank card has nothing to set
 * but that it is blank; its other options stay in the config for when it is
 * switched back.
 */
export function configSchema(
  language: string | undefined,
  entity: string | undefined,
  context: FormContext = { dimmable: false },
  blank = false,
): FormSchema[] {
  const blankSwitch: FormSchema = { name: "blank", selector: { boolean: {} } };
  if (blank) return [blankSwitch];
  const t = (key: StringKey) => localize(key, language);
  const domain = domainOf(entity || undefined);
  const variants = VARIANTS.map((value) => ({
    value,
    label: t(`editor.variant.${value}`),
  }));
  const positions = ICON_POSITIONS.map((value) => ({
    value,
    label: t(`editor.icon_position.${value}`),
  }));
  const auto = autoLabel(domain, context) ?? "none";
  const labels = labelChoicesFor(domain, context).map((value) => ({
    value,
    label: t(`editor.label_choice.${value === "auto" ? auto : value}`),
  }));
  const display: FormSchema[] = [
    // Required: there is always a choice, so no clear button.
    {
      name: "label_choice",
      required: true,
      selector: { select: { mode: "dropdown", options: labels } },
    },
    ...(labelChoice({}, domain, context) === "text"
      ? [{ name: "label", selector: { text: {} } }]
      : []),
    { name: "variant", selector: { select: { mode: "dropdown", options: variants } } },
    { name: "icon_position", selector: { select: { mode: "dropdown", options: positions } } },
    { name: "show_state", selector: { boolean: {} } },
  ];
  if (domain === "timer") display.push({ name: "timer_ring", selector: { boolean: {} } });
  const own = (key: string) => localize(key as StringKey, language);
  const fills = autoBackground(domain, context);
  const background = backgroundSchema(
    own,
    fills,
    context.backgroundChoice ?? (fills ? "auto" : "none"),
    context.backdropChoice,
  );
  const ring = ringSchema(own, context.filament === true, context.customRing ? "ring" : "none");
  const holds = HOLD_CHOICES.filter((value) => value !== "dimmer" || context.dimmable).map(
    (value) => ({ value, label: t(`editor.hold.${value}`) }),
  );
  const interactions: FormSchema[] = [
    { name: "tap_action", selector: { ui_action: {} } },
    // Required: there is always a choice, so no clear button.
    { name: "hold", required: true, selector: { select: { mode: "dropdown", options: holds } } },
  ];
  if (context.customHold) interactions.push({ name: "hold_action", selector: { ui_action: {} } });
  interactions.push({ name: "double_tap_action", selector: { ui_action: {} } });
  return [
    { name: "entity", selector: { entity: {} } },
    {
      name: "",
      type: "grid",
      schema: [
        { name: "name", selector: { text: {} } },
        { name: "icon", selector: { icon: {} }, context: { icon_entity: "entity" } },
      ],
    },
    { name: "", type: "expandable", title: t("editor.section.display"), schema: display },
    { name: "", type: "expandable", title: t("editor.section.background"), schema: background },
    { name: "", type: "expandable", title: t("editor.section.ring"), schema: ring },
    {
      name: "",
      type: "expandable",
      title: t("editor.section.interactions"),
      schema: interactions,
    },
    {
      name: "",
      type: "expandable",
      title: t("editor.section.conditions"),
      schema: [
        listField("active", conditionFields(t), "state", "entity"),
        listField("disabled_when", conditionFields(t), "state_not", "entity"),
        listField("blink", conditionFields(t), "state", "entity"),
      ],
    },
    {
      name: "",
      type: "expandable",
      title: t("editor.section.icons"),
      schema: [
        listField(
          "icons",
          {
            icon: { label: t("editor.field.icon"), required: true, selector: { icon: {} } },
            ...conditionFields(t),
          },
          "icon",
          "state",
        ),
        listField(
          "icon_spin",
          {
            duration: { label: t("editor.field.duration"), required: true, selector: { text: {} } },
            ...conditionFields(t),
          },
          "duration",
          "state",
        ),
      ],
    },
    { name: "debug", selector: { boolean: {} } },
    blankSwitch,
  ];
}

/** The card's label for one of its own options; undefined for Home Assistant's. */
export function computeLabel(language: string | undefined, schema: FormSchema): string | undefined {
  return OWN_LABELS.has(schema.name)
    ? localize(`editor.${schema.name}` as StringKey, language)
    : undefined;
}

/** The helper text below an option, where it needs one. */
export function computeHelper(
  language: string | undefined,
  schema: FormSchema,
): string | undefined {
  const key = `editor.${schema.name}.helper`;
  return HELPERS.has(key) ? localize(key as StringKey, language) : undefined;
}

const HELPERS = new Set([
  "editor.label_choice.helper",
  "editor.bg_color.helper",
  "editor.variant.helper",
  "editor.timer_ring.helper",
  "editor.background_choice.helper",
  "editor.bg_picture_entity.helper",
  "editor.bg_picture_attribute.helper",
  "editor.bg_url.helper",
  "editor.backdrop_choice.helper",
  "editor.bg_backdrop.helper",
  "editor.bg_color_entity.helper",
  "editor.bg_color_attribute.helper",
  "editor.ring_entity.helper",
  "editor.ring_attribute.helper",
  "editor.ring_max.helper",
  "editor.ring_max_attribute.helper",
  "editor.ring_color.helper",
  "editor.blink.helper",
  "editor.hold.helper",
  "editor.active.helper",
  "editor.disabled_when.helper",
  "editor.icons.helper",
  "editor.icon_spin.helper",
  "editor.debug.helper",
  "editor.blank.helper",
]);
