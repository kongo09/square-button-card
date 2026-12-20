// The entities a card reads: when none of them changed, it need not render.

import { entitiesOf } from "./conditions";
import type { HomeAssistant, SquareButtonCardConfig } from "./types";

export function watchedEntities(config: SquareButtonCardConfig): string[] {
  const entity = config.entity || undefined;
  const ids = [
    ...(entity === undefined ? [] : [entity]),
    ...entitiesOf(config.active, entity),
    ...entitiesOf(config.disabled_when, entity),
    ...entitiesOf(config.icons, entity),
    ...entitiesOf(config.icon_spin, entity),
  ];
  return [...new Set(ids)];
}

/** The entities the card names, in its own entity or a condition, that Home Assistant lacks. */
export function missingEntities(hass: HomeAssistant, config: SquareButtonCardConfig): string[] {
  return watchedEntities(config).filter((id) => hass.states[id] === undefined);
}
