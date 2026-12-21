// The card picker: the config a new card starts with, and the suggestion for
// an entity. Pure.

import { PICTURE_DOMAINS } from "./cover";
import { domainOf, PRESENCE_DOMAINS, TOGGLE_DOMAINS, TRIGGER_DOMAINS } from "./domain";
import type { HomeAssistant } from "./types";

const SUGGESTED = new Set([
  ...TOGGLE_DOMAINS,
  ...TRIGGER_DOMAINS,
  ...PRESENCE_DOMAINS,
  ...PICTURE_DOMAINS,
  "timer",
]);

/**
 * The first light not yet on the dashboard, else one that is, else any entity
 * the card knows, else an empty card that still renders.
 */
export function stubConfig(
  hass: HomeAssistant,
  entities: string[] = [],
  entitiesFallback: string[] = [],
): { entity: string } {
  const candidates = [...entities, ...entitiesFallback, ...Object.keys(hass.states)];
  const entity =
    candidates.find((id) => domainOf(id) === "light") ??
    candidates.find((id) => SUGGESTED.has(domainOf(id))) ??
    "";
  return { entity };
}

/** The card for an entity picked first in the card picker, for the domains it knows. */
export function entitySuggestion(
  entityId: string,
  type: string,
): { config: { type: string; entity: string } } | null {
  return SUGGESTED.has(domainOf(entityId)) ? { config: { type, entity: entityId } } : null;
}
