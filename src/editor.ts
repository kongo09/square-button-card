// The visual editor's form: a schema for Home Assistant's ha-form, and the
// conversion between the card's config and the form's data. Pure.
//
// The lists (active, disabled_when, icons, icon_spin) use Home Assistant's
// object selector with fields, so each entry is a small form of its own. In
// the form, `state` and `state_not` are always lists of texts; in the config a
// single value stays a single value, so hand-written YAML is kept as it was.

import { configProblem } from "./config";
import { domainOf } from "./domain";
import { localize, pageLanguage, type StringKey } from "./localize";
import type { SquareButtonCardConfig, Value } from "./types";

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
  "debug",
  ...LIST_OPTIONS,
]);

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
export function toFormData(config: SquareButtonCardConfig): Record<string, unknown> {
  // The form shows an option never set as off: this one is on by default.
  const data: Record<string, unknown> = {
    ...config,
    timer_ring: config.timer_ring ?? true,
    variant: config.variant ?? "default",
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
 * The form's data as a config: empty texts and lists left out. An empty label
 * that the previous config had on purpose (it hides the automatic label) stays.
 * The ring switch is left out for an entity that is not a timer.
 */
export function fromFormData(
  data: Record<string, unknown>,
  previous?: SquareButtonCardConfig,
): SquareButtonCardConfig {
  const config: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (key === "label" && value === "" && previous?.label === "") {
      config[key] = "";
      continue;
    }
    if (
      key === "timer_ring" &&
      domainOf((data.entity as string | undefined) || undefined) !== "timer"
    ) {
      if (previous?.timer_ring !== undefined) config[key] = previous.timer_ring;
      continue;
    }
    if (value === undefined || value === "") continue;
    // The default style is not written out, unless the config had it.
    if (key === "variant" && value === "default" && previous?.variant !== "default") continue;
    if ((LIST_OPTIONS as readonly string[]).includes(key)) {
      if (!Array.isArray(value) || value.length === 0) continue;
      config[key] = mapList(value, (_name, item) => fromList(item));
      continue;
    }
    config[key] = value;
  }
  return config as unknown as SquareButtonCardConfig;
}

/** Throws for a config the form would damage: Home Assistant then shows YAML. */
export function assertConfig(config: Record<string, unknown>): void {
  const problem = configProblem(config);
  if (problem) throw new Error(localize(problem.key, pageLanguage(), problem.values));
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

/** The form for a card whose entity has this domain. */
export function configSchema(
  language: string | undefined,
  entity: string | undefined,
): FormSchema[] {
  const t = (key: StringKey) => localize(key, language);
  const domain = domainOf(entity || undefined);
  const variants = (["default", "alarm", "neutral"] as const).map((value) => ({
    value,
    label: t(`editor.variant.${value}`),
  }));
  const display: FormSchema[] = [
    { name: "label", selector: { text: {} } },
    { name: "variant", selector: { select: { mode: "dropdown", options: variants } } },
    { name: "show_state", selector: { boolean: {} } },
  ];
  if (domain === "timer") display.push({ name: "timer_ring", selector: { boolean: {} } });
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
      schema: [
        { name: "tap_action", selector: { ui_action: {} } },
        { name: "hold_action", selector: { ui_action: {} } },
        { name: "double_tap_action", selector: { ui_action: {} } },
      ],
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
  "editor.hold_action.helper",
  "editor.active.helper",
  "editor.disabled_when.helper",
  "editor.icons.helper",
  "editor.icon_spin.helper",
  "editor.debug.helper",
]);
