// The visual editor's form: a schema for Home Assistant's ha-form, and the
// conversion between the card's config and the form's data. Pure.
//
// The lists (active, disabled_when, icons, icon_spin) use Home Assistant's
// object selector with fields, so each entry is a small form of its own. In
// the form, `state` and `state_not` are always lists of texts; in the config a
// single value stays a single value, so hand-written YAML is kept as it was.

import { defaultAction, POPUP_ACTION } from "./actions";
import { configProblem, LIGHT_INFOS, VARIANTS } from "./config";
import { PICTURE_DOMAINS } from "./cover";
import { domainOf, hasBrightness } from "./domain";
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

export const LIST_OPTIONS = ["active", "disabled_when", "icons", "icon_spin"] as const;
type ListOption = (typeof LIST_OPTIONS)[number];

/** The options whose label and helper text come from the card's own strings. */
const OWN_LABELS = new Set([
  "label",
  "variant",
  "show_state",
  "timer_ring",
  "show_picture",
  "info",
  "hold",
  "debug",
  "blank",
  ...LIST_OPTIONS,
]);

/**
 * What the form shows for an option the config does not set. Such a value is
 * not written back, unless the config had it.
 */
const FORM_DEFAULTS: Record<string, unknown> = {
  variant: "default",
  timer_ring: true,
  show_picture: true,
  info: "brightness",
  blank: false,
};

/** Options the form offers for some domains only. */
const ONLY_FOR: Record<string, readonly string[]> = {
  timer_ring: ["timer"],
  info: ["light"],
  show_picture: PICTURE_DOMAINS,
};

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
}

/** Whether the card can show a picture: cover art, a camera's, a filament's colour. */
const hasPicture = (domain: string, context: FormContext): boolean =>
  PICTURE_DOMAINS.includes(domain) || context.filament === true;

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
  customHold = false,
): FormContext {
  const dimmable = hasBrightness(stateObj);
  const defaultHold = holdChoice(defaultAction("hold", entity, stateObj), { dimmable });
  return { dimmable, defaultHold, customHold, filament: isFilament(stateObj) };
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
  const data: Record<string, unknown> = {
    ...FORM_DEFAULTS,
    ...config,
    hold: holdChoice(config.hold_action, context),
  };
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
 * An empty label that the previous config had on purpose (it hides the
 * automatic label) stays, and so does a default it wrote out. An option of
 * another domain keeps the value the config had. The hold choice becomes the
 * hold action.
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
  for (const [key, value] of Object.entries(data)) {
    if (key === "hold" || key === "hold_action") continue;
    if (key === "label" && value === "" && before.label === "") {
      config[key] = "";
      continue;
    }
    const offered =
      key === "show_picture" ? hasPicture(domain, context) : ONLY_FOR[key]?.includes(domain);
    if (key in ONLY_FOR && !offered) {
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
  const infos = LIGHT_INFOS.map((value) => ({ value, label: t(`editor.info.${value}`) }));
  const display: FormSchema[] = [
    { name: "label", selector: { text: {} } },
    ...(domain === "light"
      ? [{ name: "info", selector: { select: { mode: "dropdown", options: infos } } }]
      : []),
    { name: "variant", selector: { select: { mode: "dropdown", options: variants } } },
    { name: "show_state", selector: { boolean: {} } },
  ];
  if (domain === "timer") display.push({ name: "timer_ring", selector: { boolean: {} } });
  if (hasPicture(domain, context)) {
    display.push({ name: "show_picture", selector: { boolean: {} } });
  }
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
  "editor.label.helper",
  "editor.variant.helper",
  "editor.timer_ring.helper",
  "editor.show_picture.helper",
  "editor.info.helper",
  "editor.hold.helper",
  "editor.active.helper",
  "editor.disabled_when.helper",
  "editor.icons.helper",
  "editor.icon_spin.helper",
  "editor.debug.helper",
  "editor.blank.helper",
]);
