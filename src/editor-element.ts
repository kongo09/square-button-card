// The visual editor's element. It shows the form of editor.ts with Home
// Assistant's own form element, turns the config into the form's data and
// back, and builds the form anew when the entity's domain changes (a timer
// gets the ring switch). A form from getConfigForm could do neither.

import { LitElement, html, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import { domainOf } from "./domain";
import {
  assertConfig,
  computeHelper,
  computeLabel,
  configSchema,
  formContext,
  fromFormData,
  holdChoice,
  toFormData,
  type FormContext,
  type FormSchema,
} from "./editor";
import type { HomeAssistant, SquareButtonCardConfig } from "./types";

export const EDITOR_TAG = "square-button-card-editor";

type WithEditor = CustomElementConstructor & { getConfigElement?: () => unknown };

interface CardHelpers {
  createCardElement?: (config: { type: string }) => unknown;
}

/**
 * Home Assistant loads its form element with its own editors, not with the
 * dashboard. The button card's editor is one of them, and the button card is
 * always there. Should this fail, the form appears as soon as anything else
 * has loaded the element.
 */
export async function loadForm(): Promise<void> {
  if (customElements.get("ha-form")) return;
  try {
    const load = (window as unknown as { loadCardHelpers?: () => Promise<CardHelpers> })
      .loadCardHelpers;
    if (!customElements.get("hui-button-card")) {
      const helpers = await load?.();
      helpers?.createCardElement?.({ type: "button" });
    }
    const button: WithEditor | undefined = customElements.get("hui-button-card");
    await button?.getConfigElement?.();
  } catch {
    // Nothing to do about it here.
  }
}

export class SquareButtonCardEditor extends LitElement {
  @property({ attribute: false }) public hass?: HomeAssistant;

  @state() private _config?: SquareButtonCardConfig;

  /** "Custom action" is chosen for the hold, perhaps before an action is set. */
  @state() private _customHold = false;

  private _form?: { key: string; schema: FormSchema[] };

  /** Throws for a config the form would damage: Home Assistant then shows YAML. */
  public setConfig(config: SquareButtonCardConfig): void {
    assertConfig(config as unknown as Record<string, unknown>);
    this._config = config;
  }

  /**
   * Whether the card's light can be dimmed, what a hold does by default, and
   * whether a custom hold is chosen.
   */
  private _context(): FormContext {
    const entity = this._config?.entity || undefined;
    const stateObj = entity === undefined ? undefined : this.hass?.states[entity];
    return formContext(entity, stateObj, this._customHold);
  }

  /**
   * The same schema object until the language, the entity's domain, whether it
   * can be dimmed, or whether the hold's action field shows changes.
   */
  private _schema(language: string | undefined, entity: string | undefined): FormSchema[] {
    const context = this._context();
    const custom = holdChoice(this._config?.hold_action, context) === "custom";
    const blank = this._config?.blank === true;
    const key = `${language ?? ""}|${domainOf(entity || undefined)}|${String(context.dimmable)}|${String(context.filament)}|${String(custom)}|${String(blank)}`;
    if (this._form?.key !== key) {
      this._form = {
        key,
        schema: configSchema(language, entity, { ...context, customHold: custom }, blank),
      };
    }
    return this._form.schema;
  }

  private readonly _changed = (event: CustomEvent<{ value: Record<string, unknown> }>): void => {
    event.stopPropagation();
    this._customHold = event.detail.value.hold === "custom";
    const config = fromFormData(event.detail.value, this._config, this._context());
    this.dispatchEvent(
      new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }),
    );
  };

  /** The card's word for its own options, else Home Assistant's. */
  private readonly _label = (schema: FormSchema): string | undefined =>
    computeLabel(this.hass?.language, schema) ??
    this.hass?.localize?.(`ui.panel.lovelace.editor.card.generic.${schema.name}`);

  private readonly _helper = (schema: FormSchema): string | undefined =>
    computeHelper(this.hass?.language, schema);

  protected override render() {
    if (!this.hass || !this._config) return nothing;
    return html`
      <ha-form
        .hass=${this.hass}
        .data=${toFormData(this._config, this._context())}
        .schema=${this._schema(this.hass.language, this._config.entity)}
        .computeLabel=${this._label}
        .computeHelper=${this._helper}
        @value-changed=${this._changed}
      ></ha-form>
    `;
  }
}

if (!customElements.get(EDITOR_TAG)) {
  customElements.define(EDITOR_TAG, SquareButtonCardEditor);
}

declare global {
  interface HTMLElementTagNameMap {
    "square-button-card-editor": SquareButtonCardEditor;
  }
}
