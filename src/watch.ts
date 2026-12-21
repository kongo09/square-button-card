// The entities a card reads: when none of them changed, it need not render.

import { entitiesOf } from "./conditions";
import { groupMembers } from "./domain";
import type { HomeAssistant, SquareButtonCardConfig } from "./types";
import { sourceEntities } from "./values";

export function watchedEntities(config: SquareButtonCardConfig): string[] {
  // A blank card shows nothing, whatever the states.
  if (config.blank) return [];
  const entity = config.entity || undefined;
  const ids = [
    ...(entity === undefined ? [] : [entity]),
    ...entitiesOf(config.active, entity),
    ...entitiesOf(config.disabled_when, entity),
    ...entitiesOf(config.icons, entity),
    ...entitiesOf(config.icon_spin, entity),
    ...entitiesOf(config.blink, entity),
    ...sourceEntities(config, entity),
  ];
  return [...new Set(ids)];
}

/**
 * The members of the group whose lights on the card counts. A member can switch
 * without the group's own state changing, so they are watched too.
 */
export function countedMembers(hass: HomeAssistant, config: SquareButtonCardConfig): string[] {
  const entity = config.entity || undefined;
  if (config.info !== "count" || entity === undefined) return [];
  return groupMembers(hass.states[entity]) ?? [];
}

/** The entities the card names, in its own entity or a condition, that Home Assistant lacks. */
export function missingEntities(hass: HomeAssistant, config: SquareButtonCardConfig): string[] {
  return watchedEntities(config).filter((id) => hass.states[id] === undefined);
}
