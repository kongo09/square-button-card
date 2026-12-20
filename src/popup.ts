// The popup with the big brightness slider (spec 3.4). The browser's own
// <dialog> brings the top layer, the backdrop, Escape and the focus trap; this
// adds closing by a tap outside and by a swipe down. On a phone it fills the
// screen and shows a close button. The slider is the card's own, so it looks
// the same on every Home Assistant version.

import { LitElement, css, html, nothing, type PropertyValues } from "lit";
import { property, query, state } from "lit/decorators.js";
import { brightnessPercent } from "./domain";
import { formatPercent } from "./format";
import { localize } from "./localize";
import type { HomeAssistant } from "./types";

export const POPUP_TAG = "square-button-card-popup";

/** A swipe down this far closes the popup. */
export const SWIPE_CLOSE_PX = 80;

/** Keys commit after this pause, so holding an arrow key sends one action. */
export const KEY_COMMIT_MS = 400;

/** Brightness in percent from a pointer position on the slider. */
export function percentAt(clientY: number, rect: { top: number; height: number }): number {
  if (rect.height <= 0) return 0;
  const fraction = 1 - (clientY - rect.top) / rect.height;
  return Math.round(Math.min(1, Math.max(0, fraction)) * 100);
}

/** The value a key gives, or undefined for a key the slider does not use. */
export function percentForKey(key: string, value: number): number | undefined {
  const steps: Record<string, number> = {
    ArrowUp: 1,
    ArrowRight: 1,
    ArrowDown: -1,
    ArrowLeft: -1,
    PageUp: 10,
    PageDown: -10,
  };
  if (key === "Home") return 0;
  if (key === "End") return 100;
  const step = steps[key];
  return step === undefined ? undefined : Math.min(100, Math.max(0, value + step));
}

export class SquareButtonCardPopup extends LitElement {
  @property({ attribute: false }) public hass?: HomeAssistant;
  @property({ attribute: false }) public entityId?: string;
  @property({ attribute: false }) public name = "";
  @property({ type: Boolean }) public open = false;

  /** The value while the slider is moved; undefined follows the light. */
  @state() private _moving?: number;

  @query("dialog") private _dialog?: HTMLDialogElement;

  private _dragging = false;
  private _swipeStart?: number;
  private _backdropPressed = false;
  private _keyTimer?: ReturnType<typeof setTimeout>;

  static override styles = css`
    dialog {
      padding: 0;
      border: none;
      background: transparent;
      overflow: visible;
      color: var(--primary-text-color);
    }
    dialog::backdrop {
      background: rgba(0, 0, 0, 0.55);
    }
    .panel {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      padding: 20px 24px 24px;
      border-radius: var(--ha-dialog-border-radius, 28px);
      background: var(--ha-card-background, var(--card-background-color, #fff));
      touch-action: none;
      font-family: var(--ha-font-family-body, inherit);
    }
    .name {
      font-weight: bold;
      font-size: 1.1em;
      max-width: 200px;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
    .value {
      font-size: 2em;
      font-weight: bold;
      color: var(--mmp-accent-color, var(--accent-color));
      line-height: 1;
    }
    .slider {
      position: relative;
      width: 130px;
      height: min(360px, 60vh);
      border-radius: 1.7em;
      overflow: hidden;
      background: var(--secondary-background-color, #e5e5e5);
      cursor: pointer;
      touch-action: none;
    }
    .slider:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: 3px;
    }
    .fill {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      background: var(--mmp-accent-color, var(--accent-color));
    }
    .close {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    .close:focus-visible {
      position: static;
      width: auto;
      height: auto;
      clip-path: none;
    }

    /*
     * On a phone the popup fills the screen, as Home Assistant's own dialogs
     * do (same breakpoint). There is no outside left to tap: the close button
     * shows.
     */
    @media all and (max-width: 450px), all and (max-height: 500px) {
      dialog {
        width: 100vw;
        height: 100vh;
        height: 100dvh;
        max-width: none;
        max-height: none;
        margin: 0;
      }
      .panel {
        box-sizing: border-box;
        position: relative;
        width: 100%;
        height: 100%;
        justify-content: center;
        border-radius: 0;
        padding: 24px 24px calc(72px + env(safe-area-inset-bottom, 0px));
      }
      .close,
      .close:focus-visible {
        position: absolute;
        right: 16px;
        bottom: calc(16px + env(safe-area-inset-bottom, 0px));
        width: auto;
        height: auto;
        overflow: visible;
        clip-path: none;
        padding: 10px 16px;
        border: none;
        border-radius: 20px;
        background: none;
        color: var(--primary-color);
        font: inherit;
        font-weight: 500;
        cursor: pointer;
      }
    }

    /*
     * A phone on its side: name and value go left of the slider, so the
     * slider keeps its direction and gets nearly the full height.
     */
    @media all and (max-height: 500px) and (orientation: landscape) {
      .panel {
        display: grid;
        grid-template-columns: auto auto;
        grid-template-rows: 1fr auto auto 1fr;
        grid-template-areas: ". slider" "name slider" "value slider" ". slider";
        align-content: center;
        justify-content: center;
        align-items: center;
        gap: 12px 32px;
        padding: 24px max(24px, env(safe-area-inset-right, 0px)) 24px
          max(24px, env(safe-area-inset-left, 0px));
      }
      .name {
        grid-area: name;
        justify-self: end;
      }
      .value {
        grid-area: value;
        justify-self: end;
      }
      .slider {
        grid-area: slider;
        height: min(360px, calc(100vh - 48px));
        height: min(360px, calc(100dvh - 48px));
      }
    }
  `;

  /** The brightness the slider shows. */
  public get value(): number {
    if (this._moving !== undefined) return this._moving;
    const stateObj = this.entityId ? this.hass?.states[this.entityId] : undefined;
    return brightnessPercent(stateObj) ?? 0;
  }

  public override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this._keyTimer);
  }

  protected override updated(changed: PropertyValues<this>): void {
    if (!changed.has("open")) return;
    const dialog = this._dialog;
    if (!dialog) return;
    if (this.open && !dialog.open) {
      this._moving = undefined;
      this._backdropPressed = false;
      dialog.showModal();
      dialog.querySelector<HTMLElement>(".slider")?.focus();
    } else if (!this.open && dialog.open) {
      dialog.close();
    }
  }

  private _close(): void {
    clearTimeout(this._keyTimer);
    this.dispatchEvent(new CustomEvent("closed"));
  }

  private _commit(percent: number): void {
    const hass = this.hass;
    const entityId = this.entityId;
    if (!hass || !entityId) return;
    const done = () => {
      this._moving = undefined;
    };
    const call =
      percent === 0
        ? hass.callService("light", "turn_off", {}, { entity_id: entityId })
        : hass.callService(
            "light",
            "turn_on",
            { brightness_pct: percent },
            { entity_id: entityId },
          );
    // Keep showing the chosen value until the light reports it.
    void call.then(done, done);
  }

  private readonly _sliderDown = (event: PointerEvent): void => {
    event.stopPropagation();
    const slider = event.currentTarget as HTMLElement;
    slider.setPointerCapture(event.pointerId);
    this._dragging = true;
    this._moving = percentAt(event.clientY, slider.getBoundingClientRect());
  };

  private readonly _sliderMove = (event: PointerEvent): void => {
    if (!this._dragging) return;
    const slider = event.currentTarget as HTMLElement;
    this._moving = percentAt(event.clientY, slider.getBoundingClientRect());
  };

  private readonly _sliderUp = (event: PointerEvent): void => {
    event.stopPropagation();
    if (!this._dragging) return;
    this._dragging = false;
    this._commit(this._moving ?? this.value);
  };

  private readonly _sliderKey = (event: KeyboardEvent): void => {
    const next = percentForKey(event.key, this.value);
    if (next === undefined) return;
    event.preventDefault();
    this._moving = next;
    clearTimeout(this._keyTimer);
    this._keyTimer = setTimeout(() => {
      this._commit(next);
    }, KEY_COMMIT_MS);
  };

  /** Where the last press began: on the backdrop, the dialog itself outside its panel. */
  private readonly _dialogDown = (event: PointerEvent): void => {
    this._backdropPressed = event.target === this._dialog;
  };

  /**
   * A tap on the backdrop closes. Only one that began there: on a touch screen
   * the finger that held the card lifts over the backdrop, and the browser
   * clicks there.
   */
  private readonly _dialogClick = (event: MouseEvent): void => {
    const pressed = this._backdropPressed;
    this._backdropPressed = false;
    if (pressed && event.target === this._dialog) this._close();
  };

  private readonly _panelDown = (event: PointerEvent): void => {
    this._swipeStart = event.clientY;
    // The finger leaves the panel while it swipes: keep its release here.
    // Not on the close button, whose click would then miss it.
    if (!(event.target instanceof HTMLButtonElement)) {
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    }
  };

  private readonly _panelUp = (event: PointerEvent): void => {
    const start = this._swipeStart;
    this._swipeStart = undefined;
    if (start !== undefined && event.clientY - start > SWIPE_CLOSE_PX) this._close();
  };

  private readonly _cancel = (event: Event): void => {
    // Escape: the card decides, so its state stays in step.
    event.preventDefault();
    this._close();
  };

  protected override render() {
    const language = this.hass?.language;
    const value = this.value;
    const label = localize("popup.brightness", language, { name: this.name });
    const text = formatPercent(value, language);
    return html`
      <dialog
        aria-label=${label}
        @pointerdown=${this._dialogDown}
        @click=${this._dialogClick}
        @cancel=${this._cancel}
      >
        ${
          this.open
            ? html`
                <div
                  class="panel"
                  @pointerdown=${this._panelDown}
                  @pointerup=${this._panelUp}
                  @pointercancel=${() => {
                    this._swipeStart = undefined;
                  }}
                >
                  <div class="name">${this.name}</div>
                  <div class="value" aria-hidden="true">${text}</div>
                  <div
                    class="slider"
                    role="slider"
                    tabindex="0"
                    aria-label=${label}
                    aria-valuemin="0"
                    aria-valuemax="100"
                    aria-valuenow=${value}
                    aria-valuetext=${text}
                    aria-orientation="vertical"
                    @pointerdown=${this._sliderDown}
                    @pointermove=${this._sliderMove}
                    @pointerup=${this._sliderUp}
                    @pointercancel=${this._sliderUp}
                    @keydown=${this._sliderKey}
                  >
                    <div class="fill" style="height: ${value}%"></div>
                  </div>
                  <button
                    class="close"
                    type="button"
                    @click=${() => {
                      this._close();
                    }}
                  >
                    ${localize("popup.close", language)}
                  </button>
                </div>
              `
            : nothing
        }
      </dialog>
    `;
  }
}

if (!customElements.get(POPUP_TAG)) {
  customElements.define(POPUP_TAG, SquareButtonCardPopup);
}

declare global {
  interface HTMLElementTagNameMap {
    "square-button-card-popup": SquareButtonCardPopup;
  }
}
