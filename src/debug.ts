// The `debug` option: a block of text on the card to copy into a bug report.
// It holds entity IDs, states and the card's conclusions, never tokens,
// addresses or user names.

import { actionFor } from "./actions";
import { matches, valueOf } from "./conditions";
import { GESTURES } from "./config";
import type { Look } from "./look";
import type { Condition, HomeAssistant, SquareButtonCardConfig } from "./types";
import { missingEntities } from "./watch";

function conditionLines(
  hass: HomeAssistant,
  name: string,
  conditions: readonly Condition[] | undefined,
  entityId: string | undefined,
): string[] {
  return (conditions ?? []).map((condition, index) => {
    const id = condition.entity ?? entityId ?? "(none)";
    const where = condition.attribute ? `${id}[${condition.attribute}]` : id;
    const value = valueOf(hass, condition, entityId) ?? "(no value)";
    const wanted =
      condition.state !== undefined
        ? `state ${JSON.stringify(condition.state)}`
        : `state_not ${JSON.stringify(condition.state_not)}`;
    const result = matches(hass, condition, entityId) ? "yes" : "no";
    return `${name}[${String(index + 1)}]: ${where} = ${value}, ${wanted}: ${result}`;
  });
}

export function debugText(
  version: string,
  hass: HomeAssistant,
  config: SquareButtonCardConfig,
  look: Look,
): string {
  const missing = missingEntities(hass, config);
  const lines = [
    `square-button-card ${version}`,
    `Home Assistant ${hass.config?.version ?? "?"}, language ${hass.language ?? "?"}`,
    `entity: ${look.entityId ?? "(none)"} = ${look.stateObj?.state ?? "(no state)"}`,
    `kind: ${look.kind}, variant: ${config.variant ?? "default"}`,
    `active: ${String(look.active)}, disabled: ${String(look.disabled)}, unavailable: ${String(look.unavailable)}`,
    `appearance: ${look.appearance}, icon colours: ${look.colors}`,
    `icon: ${look.icon ?? "(entity's own)"}${look.picture ? ", picture" : ""}${
      look.spinS === undefined ? "" : `, spin ${String(look.spinS)}s`
    }${look.cover ? `, ${look.icon === undefined ? "covered by" : "over"} ${look.cover.kind}${look.cover.grey ? " in grey" : ""}` : ""}`,
    ...(missing.length > 0 ? [`not found: ${missing.join(", ")}`] : []),
    ...conditionLines(hass, "active", config.active, look.entityId),
    ...conditionLines(hass, "disabled_when", config.disabled_when, look.entityId),
    ...conditionLines(hass, "icons", config.icons, look.entityId),
    ...conditionLines(hass, "icon_spin", config.icon_spin, look.entityId),
    ...conditionLines(hass, "blink", config.blink, look.entityId),
  ];
  if (look.timer) {
    lines.push(
      `timer: ${look.timer.mode}, ${look.timer.remainingS.toFixed(0)} of ${String(look.timer.durationS)} s left`,
    );
  }
  if (look.ring) {
    const { fraction, text } = look.ring;
    lines.push(
      `ring: ${(fraction * 100).toFixed(0)} % full, text ${text === undefined ? "none" : JSON.stringify(text)}${look.blink ? ", blinking" : ""}`,
    );
  } else if (config.ring) {
    lines.push("ring: no number in value or max, icon shown");
  }
  if (look.paint) {
    const { background, ink, halo } = look.paint;
    lines.push(`colour: ${background}, ${ink} ink${halo ? ", outlined" : ""}`);
  }
  if (config.background !== undefined && config.background !== "none") {
    const shown = look.cover ?? look.paint;
    lines.push(
      `background: ${JSON.stringify(config.background)}${shown ? "" : ", nothing to show"}`,
    );
  }
  if (look.filament) {
    const { remain } = look.filament;
    lines.push(
      `filament: ${remain === undefined ? "left unknown" : `${String(remain)} % left`}${look.filament.inUse ? ", in use" : ""}`,
    );
  }
  for (const gesture of GESTURES) {
    lines.push(`${gesture}_action: ${JSON.stringify(actionFor(config, gesture, look.stateObj))}`);
  }
  return lines.join("\n");
}
