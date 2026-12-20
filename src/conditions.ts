// Conditions on states and attributes, used by `active`, `disabled_when`, `icons`
// and `icon_spin`. Pure.

import type { Condition, HomeAssistant, Value } from "./types";

const asList = (value: Value | Value[] | undefined): string[] | undefined =>
  value === undefined ? undefined : (Array.isArray(value) ? value : [value]).map(String);

/** The value a condition looks at, or undefined when there is none. */
export function valueOf(
  hass: HomeAssistant,
  condition: Pick<Condition, "entity" | "attribute">,
  cardEntity: string | undefined,
): string | undefined {
  const entityId = condition.entity ?? cardEntity;
  if (entityId === undefined) return undefined;
  const stateObj = hass.states[entityId];
  if (!stateObj) return undefined;
  if (condition.attribute === undefined) return stateObj.state;
  const value = stateObj.attributes[condition.attribute];
  if (value === undefined || value === null) return undefined;
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

/** True when the entity the condition names exists. */
export function entityExists(
  hass: HomeAssistant,
  condition: Pick<Condition, "entity">,
  cardEntity: string | undefined,
): boolean {
  const entityId = condition.entity ?? cardEntity;
  return entityId !== undefined && hass.states[entityId] !== undefined;
}

/**
 * Whether one condition holds. A missing entity never holds. A missing
 * attribute equals no value: `state` fails, `state_not` holds.
 */
export function matches(
  hass: HomeAssistant,
  condition: Condition,
  cardEntity: string | undefined,
): boolean {
  if (!entityExists(hass, condition, cardEntity)) return false;
  const value = valueOf(hass, condition, cardEntity);
  const wanted = asList(condition.state);
  const unwanted = asList(condition.state_not);
  if (wanted !== undefined && (value === undefined || !wanted.includes(value))) return false;
  if (unwanted !== undefined && value !== undefined && unwanted.includes(value)) return false;
  return true;
}

/** Whether every condition holds. An empty list holds. */
export function allMatch(
  hass: HomeAssistant,
  conditions: readonly Condition[],
  cardEntity: string | undefined,
): boolean {
  return conditions.every((condition) => matches(hass, condition, cardEntity));
}

/** The entities a list of conditions reads. */
export function entitiesOf(
  conditions: readonly Condition[] | undefined,
  cardEntity: string | undefined,
): string[] {
  return (conditions ?? [])
    .map((condition) => condition.entity ?? cardEntity)
    .filter((id): id is string => id !== undefined && id !== "");
}
