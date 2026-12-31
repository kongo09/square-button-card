// The visual editor's element. It shows the form of editor.ts with Home
// Assistant's own form element, turns the config into the form's data and
// back, and builds the form anew when the entity's domain changes (a timer
// gets the ring switch). A form from getConfigForm could do neither.

import { LitElement, html, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import { domainOf } from "./domain";
import {
  autoBackground,
  assertConfig,
  computeHelper,
  computeLabel,
  configSchema,
  formContext,
  fromFormData,
  holdChoice,
  labelChoice,
  toFormData,
  type FormContext,
  type FormSchema,
} from "./editor";
import {
  backdropChoice,
  backgroundChoice,
  ringChoice,
  type BackdropChoice,
  type BackgroundChoice,
} from "./editor-panels";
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

  /** "Your own text" is chosen for the label, perhaps before a text is typed. */
  @state() private _customLabel = false;

  /** The background chosen, perhaps before its fields are filled in. */
  @state() private _background?: BackgroundChoice;

  /** The backdrop chosen, perhaps before its colour is picked. */
  @state() private _backdrop?: BackdropChoice;

  /** "A ring of your own" is chosen, perhaps before its value is set. */
  @state() private _customRing = false;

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
    return formContext(entity, stateObj, {
      customHold: this._customHold,
      customLabel: this._customLabel,
      ...(this._background ? { backgroundChoice: this._background } : {}),
      ...(this._backdrop ? { backdropChoice: this._backdrop } : {}),
      customRing: this._customRing,
    });
  }

  /**
   * The same schema object until the language, the entity's domain, whether it
   * can be dimmed, or whether the hold's action field or the label's text field
   * shows changes.
   */
  private _schema(language: string | undefined, entity: string | undefined): FormSchema[] {
    const context = this._context();
    const domain = domainOf(entity || undefined);
    const custom = holdChoice(this._config?.hold_action, context) === "custom";
    const config = this._config ?? { type: "" };
    const text = labelChoice(config, domain, context) === "text";
    const fills = autoBackground(domain, context);
    const background = backgroundChoice(config, fills, context.backgroundChoice);
    const backdrop = backdropChoice(config, context.backdropChoice);
    const ring = ringChoice(config, context.filament === true, context.customRing) === "ring";
    const blank = config.blank === true;
    const key = [
      language ?? "",
      domain,
      context.dimmable,
      context.filament,
      custom,
      text,
      background,
      backdrop,
      ring,
      blank,
    ]
      .map(String)
      .join("|");
    if (this._form?.key !== key) {
      const own = {
        ...context,
        customHold: custom,
        customLabel: text,
        backgroundChoice: background,
        backdropChoice: backdrop,
        customRing: ring,
      };
      this._form = { key, schema: configSchema(language, entity, own, blank) };
    }
    return this._form.schema;
  }

  private readonly _changed = (event: CustomEvent<{ value: Record<string, unknown> }>): void => {
    event.stopPropagation();
    this._customHold = event.detail.value.hold === "custom";
    this._customLabel = event.detail.value.label_choice === "text";
    this._background = event.detail.value.background_choice as BackgroundChoice | undefined;
    this._backdrop = event.detail.value.backdrop_choice as BackdropChoice | undefined;
    this._customRing = event.detail.value.ring_choice === "ring";
    const config = fromFormData(event.detail.value, this._config, this._context());
    // The form shows the config, not what was typed: a colour that is none goes back.
    this._config = config;
    this.requestUpdate();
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
