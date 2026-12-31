import { LitElement, html, nothing, svg, type PropertyValues } from "lit";
import { property, state } from "lit/decorators.js";
import { keyed } from "lit/directives/keyed.js";
import { actionFor, hasAction, mayRun, POPUP_ACTION } from "./actions";
import { AUTO, backdropFor, readPixels } from "./backdrop";
import type { Paint } from "./color";
import { configProblem, GESTURES } from "./config";
import { msToNextStill, type Cover } from "./cover";
import { debugText } from "./debug";
import { EDITOR_TAG, loadForm } from "./editor-element";
import { Gestures } from "./gestures";
import { GRID_OPTIONS, hasFixedRows } from "./grid";
import { localize, pageLanguage } from "./localize";
import { computeLook, type Look } from "./look";
import { entitySuggestion, stubConfig } from "./picker";
import "./popup";
import { BUMP, cardStyles } from "./styles";
import { fractionLeft, minutesText, msToNextMinute, type TimerView } from "./timer";
import type { RingView } from "./values";
import type {
  ActionConfig,
  Gesture,
  GridOptions,
  HomeAssistant,
  SquareButtonCardConfig,
} from "./types";
import { countedMembers, missingEntities, watchedEntities } from "./watch";

export const CARD_TAG = "square-button-card";
export const CARD_VERSION = __VERSION__;

export class SquareButtonCard extends LitElement {
  @property({ attribute: false }) public hass?: HomeAssistant;

  /** Set by Home Assistant while the card is shown in the editor. */
  @property({ type: Boolean }) public preview = false;

  @state() private _config?: SquareButtonCardConfig;

  @state() private _popupOpen = false;

  @state() private _copied = false;

  /**
   * On the page. A picture that covers the card is loaded only then: a camera's
   * stream would otherwise keep running for a view that is not shown.
   */
  @state() private _attached = false;

  /** The address of a cover that did not load; the card shows its icon instead. */
  @state() private _brokenCover?: string;

  /** The picture that loaded last, and its address at that moment. */
  private _loadedCover?: { img: HTMLImageElement; src: string };

  /**
   * What `backdrop: auto` picked for the picture at an address; nothing where
   * it could not. It stays while the next picture loads.
   */
  private _autoBackdrop?: { src: string; paint?: Paint };

  /** The console was told that a picture cannot be read. */
  private _unreadable = false;

  private _watched: string[] = [];

  /** Redraws the minutes of a running timer, and fetches a camera's still image anew. */
  private _refreshTimer?: ReturnType<typeof setTimeout>;

  /** The ring animation's start, fixed per run of the timer. */
  private _ring?: { key: string; delayS: number };

  /** The missing entities last reported in the console. */
  private _warned = "";

  private readonly _gestures = new Gestures({
    hasHold: () => hasAction(this._actionFor("hold")),
    hasDoubleTap: () => hasAction(this._actionFor("double_tap")),
    onGesture: (gesture) => {
      this._run(gesture);
    },
  });

  static override styles = cardStyles;

  /** The visual editor. */
  public static async getConfigElement(): Promise<HTMLElement> {
    await loadForm();
    return document.createElement(EDITOR_TAG);
  }

  /** The config a new card starts with in the card picker. */
  public static getStubConfig(
    hass: HomeAssistant,
    entities?: string[],
    entitiesFallback?: string[],
  ): { entity: string } {
    return stubConfig(hass, entities, entitiesFallback);
  }

  public setConfig(config: SquareButtonCardConfig): void {
    const problem = configProblem(config);
    if (problem) throw new Error(localize(problem.key, pageLanguage(), problem.values));
    // Home Assistant hides any card with a `disabled` key. The card never
    // shows, so its own error could not either: say it in the console.
    if (Array.isArray((config as unknown as Record<string, unknown>).disabled)) {
      console.warn(
        "square-button-card: Home Assistant hides a card with a `disabled` key. " +
          "For conditions that grey the card out, use `disabled_when`.",
      );
    }
    this._config = config;
    this._watched = watchedEntities(config);
    this._ring = undefined;
    // Read by the styles: a number of rows is filled, otherwise the card is square.
    this.toggleAttribute("fixed-rows", hasFixedRows(config));
  }

  public getCardSize(): number {
    return 3;
  }

  public getGridOptions(): GridOptions {
    return { ...GRID_OPTIONS };
  }

  public override connectedCallback(): void {
    super.connectedCallback();
    this._attached = true;
  }

  public override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._gestures.dispose();
    clearTimeout(this._refreshTimer);
    this._refreshTimer = undefined;
    this._popupOpen = false;
    this._attached = false;
  }

  private _stateObj() {
    const entity = this._config?.entity;
    return entity ? this.hass?.states[entity] : undefined;
  }

  /** A named colour as the theme has it, such as `--cyan-color`. */
  private readonly _themeColor = (name: string): string | undefined =>
    getComputedStyle(this).getPropertyValue(`--${name}-color`).trim() || undefined;

  private _actionFor(gesture: Gesture): ActionConfig {
    if (!this._config) return { action: "none" };
    return actionFor(this._config, gesture, this._stateObj());
  }

  private _look(): Look | undefined {
    if (!this.hass || !this._config) return undefined;
    return computeLook(this.hass, this._config, Date.now(), this._themeColor);
  }

  private _fire(type: string, detail: unknown): void {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }

  private _run(gesture: Gesture): void {
    const config = this._config;
    const look = this._look();
    if (!config || !look) return;
    const action = this._actionFor(gesture);
    if (!mayRun(action, look)) return;
    this._fire("haptic", "medium");
    if (action.action === POPUP_ACTION) {
      this._popupOpen = true;
      return;
    }
    // Home Assistant runs the action, with its confirmation and its dialogs.
    this._fire("hass-action", {
      config: { entity: look.entityId, [`${gesture}_action`]: action },
      action: gesture,
    });
    if (look.kind === "trigger") this._bump();
  }

  /** A button, scene or script shows that it ran: its icon bumps. */
  private _bump(): void {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    this.renderRoot.querySelector(".icon-cell")?.animate(BUMP.keyframes, BUMP.options);
  }

  // `hass` is replaced on every state change in the home. Render only when
  // something this card shows has changed.
  protected override shouldUpdate(changed: PropertyValues<this>): boolean {
    if (!changed.has("hass") || changed.size > 1) return true;
    const old = changed.get("hass");
    const hass = this.hass;
    if (!old || !hass) return true;
    if (
      old.language !== hass.language ||
      old.localize !== hass.localize ||
      // A named colour and the ink on it follow the theme.
      old.themes !== hass.themes ||
      // Home Assistant's state texts can arrive after the first render.
      old.formatEntityState !== hass.formatEntityState
    ) {
      return true;
    }
    const members = this._config ? countedMembers(hass, this._config) : [];
    return [...this._watched, ...members].some((id) => old.states[id] !== hass.states[id]);
  }

  protected override updated(): void {
    clearTimeout(this._refreshTimer);
    this._refreshTimer = undefined;
    if (!this._attached) return;
    const look = this._look();
    const delays: number[] = [];
    const timer = look?.timer;
    if (timer?.mode === "active" && timer.remainingS > 0) {
      delays.push(msToNextMinute(timer.remainingS));
    }
    if (look?.cover?.kind === "still") delays.push(msToNextStill(Date.now()));
    if (delays.length > 0) {
      this._refreshTimer = setTimeout(
        () => {
          this.requestUpdate();
        },
        Math.min(...delays),
      );
    }
  }

  /** A cover that does not load gives way to the icon, until its address changes. */
  private readonly _coverFailed = (event: Event): void => {
    this._brokenCover = (event.target as HTMLImageElement).getAttribute("src") ?? undefined;
  };

  /** A picture that has loaded can be read for `backdrop: auto`. */
  private readonly _coverLoaded = (event: Event): void => {
    const img = event.target as HTMLImageElement;
    this._loadedCover = { img, src: img.getAttribute("src") ?? "" };
    if (this._look()?.cover?.backdrop === AUTO) this.requestUpdate();
  };

  /** Picks the backdrop for `backdrop: auto`, once per address and only when it has loaded. */
  private _pickBackdrop(cover: Cover): void {
    const loaded = this._loadedCover;
    if (cover.backdrop !== AUTO || loaded?.src !== cover.src) return;
    if (this._autoBackdrop?.src === cover.src) return;
    this._autoBackdrop = { src: cover.src };
    try {
      this._autoBackdrop.paint = backdropFor(readPixels(loaded.img));
    } catch (error) {
      if (this._unreadable) return;
      this._unreadable = true;
      console.warn(
        "square-button-card: the browser does not let the card read the picture for " +
          "`backdrop: auto`, as for one from another site. The theme's card background is behind it.",
        error,
      );
    }
  }

  /** The cover to show, unless it failed to load. */
  private _coverOf(look: Look): Cover | undefined {
    return look.cover && look.cover.src !== this._brokenCover ? look.cover : undefined;
  }

  /**
   * The picture over the whole card. Off the page its address is taken away,
   * which ends a camera's stream; back on the page it loads again.
   */
  private _renderCover(cover: Cover, shade: boolean) {
    this._pickBackdrop(cover);
    const classes = ["cover", cover.grey ? "grey" : "", shade ? "shade" : ""].join(" ");
    const backdrop = cover.backdrop === AUTO ? this._autoBackdrop?.paint : cover.backdrop;
    const behind = backdrop?.background ?? (cover.backdrop && "var(--sbc-card)");
    return html`
      <div
        class=${classes}
        data-kind=${cover.kind}
        data-ink=${backdrop?.ink ?? nothing}
        style=${behind ? `--sbc-backdrop: ${behind}` : nothing}
      >
        <img
          src=${this._attached ? cover.src : nothing}
          alt=""
          @load=${this._coverLoaded}
          @error=${this._coverFailed}
        />
      </div>
    `;
  }

  /** The delay that starts the ring's animation where the timer is now. */
  private _ringDelay(look: Look, timer: TimerView): number {
    const key = `${look.entityId ?? ""}|${String(look.stateObj?.attributes.finishes_at)}`;
    if (this._ring?.key !== key) {
      this._ring = { key, delayS: timer.remainingS - timer.durationS };
    }
    return this._ring.delayS;
  }

  private _renderRing(look: Look, timer: TimerView) {
    const running = timer.mode === "active";
    const offset = 100 * (1 - fractionLeft(timer));
    const style = running
      ? `--sbc-duration: ${String(timer.durationS)}s; --sbc-delay: ${String(this._ringDelay(look, timer))}s`
      : `stroke-dashoffset: ${String(offset)}`;
    const ring = svg`
      <svg class="ring ${running ? "" : "paused"}" viewBox="0 0 100 100" aria-hidden="true">
        <circle class="track" cx="50" cy="50" r="44" />
        <circle class="left ${running ? "running" : ""}" cx="50" cy="50" r="44"
          pathLength="100" style=${style} />
      </svg>
    `;
    return html`
      ${running ? keyed(this._ring?.key, ring) : ring}
      <div class="minutes">${minutesText(timer.remainingS)}</div>
    `;
  }

  /** The part of a spool left: a ring like the timer's, with the percent in the middle. */
  private _renderLevel(ring: RingView, blink: boolean) {
    const offset = Number((100 * (1 - ring.fraction)).toFixed(2));
    const color = ring.color === undefined ? nothing : `--sbc-ring: ${ring.color}`;
    return html`
      <svg
        class="ring level ${blink ? "blink" : ""}"
        viewBox="0 0 100 100"
        aria-hidden="true"
        style=${color}
      >
        <circle class="track" cx="50" cy="50" r="44" />
        <circle
          class="left"
          cx="50"
          cy="50"
          r="44"
          pathLength="100"
          style=${`stroke-dashoffset: ${String(offset)}`}
        />
      </svg>
      ${
        ring.text === undefined
          ? nothing
          : html`<div class="level-text" aria-hidden="true" style=${color}>${ring.text}</div>`
      }
    `;
  }

  private _renderIcon(look: Look) {
    if (look.timer) return this._renderRing(look, look.timer);
    if (look.ring) return this._renderLevel(look.ring, look.blink);
    const spin = look.spinS === undefined ? "" : `--sbc-spin: ${String(look.spinS)}s`;
    let content;
    if (look.picture) {
      content = html`<img class="picture" src=${look.picture} alt="" />`;
    } else if (look.icon === undefined && look.stateObj) {
      content = html`<ha-state-icon .hass=${this.hass} .stateObj=${look.stateObj}></ha-state-icon>`;
    } else {
      content = html`<ha-icon .icon=${look.icon}></ha-icon>`;
    }
    return html`
      <div
        class="icon ${spin ? "spin" : ""} ${look.blink ? "blink" : ""}"
        data-colors=${look.colors}
        style=${spin}
      >
        ${content}
      </div>
    `;
  }

  private async _copyDebug(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      this._copied = true;
      setTimeout(() => {
        this._copied = false;
      }, 2000);
    } catch {
      // No clipboard (plain http): the text can still be selected by hand.
    }
  }

  private _renderDebug(look: Look) {
    const hass = this.hass;
    const config = this._config;
    if (!hass || !config?.debug) return nothing;
    const text = debugText(CARD_VERSION, hass, config, look);
    return html`
      <ha-card class="debug">
        <button type="button" @click=${() => void this._copyDebug(text)}>
          ${localize(this._copied ? "debug.copied" : "debug.copy", hass.language)}
        </button>
        <pre>${text}</pre>
      </ha-card>
    `;
  }

  /**
   * Says in the console which named entities Home Assistant lacks, the card's
   * own or one in a condition (that condition then does not hold). Once per
   * set of missing entities, not on every update.
   */
  private _warnMissing(hass: HomeAssistant, config: SquareButtonCardConfig): void {
    const missing = missingEntities(hass, config).join(", ");
    if (missing && missing !== this._warned) {
      console.warn(`square-button-card: entity not found: ${missing}`);
    }
    this._warned = missing;
  }

  private _renderMissing(look: Look) {
    const entity = look.entityId ?? "";
    return html`
      <ha-card class="warning" role="alert">
        ${localize("warning.missing", this.hass?.language, { entity })}
      </ha-card>
    `;
  }

  /**
   * A blank card: the room of a card and nothing in it, not even for a screen
   * reader. While the dashboard is edited, an outline shows where it is.
   */
  private _renderBlank() {
    return html`<div class="blank ${this.preview ? "preview" : ""}" aria-hidden="true"></div>`;
  }

  protected override render() {
    const hass = this.hass;
    const config = this._config;
    if (config?.blank) return this._renderBlank();
    if (!hass || !config) return nothing;
    const look = computeLook(hass, config, Date.now(), this._themeColor);
    this._warnMissing(hass, config);
    if (look.missing) return html`${this._renderMissing(look)}${this._renderDebug(look)}`;

    const gestures = this._gestures;
    const interactive = GESTURES.some((gesture) => mayRun(this._actionFor(gesture), look));
    // Off for assistive technology only while a tap, which is what they press, does nothing.
    const offForTap = look.blocked && !mayRun(this._actionFor("tap"), look);
    const cover = this._coverOf(look);
    const { filament, paint } = look;
    const classes = [
      look.appearance,
      config.icon_position === "right" ? "icon-right" : "",
      cover ? "covered" : "",
      paint ? "painted" : "",
      paint?.halo ? "halo" : "",
      look.disabled ? "disabled" : "",
      look.unavailable ? "unavailable" : "",
      interactive ? "" : "blocked",
    ].join(" ");
    const inUse = filament?.inUse ? localize("card.filament_in_use", this.hass?.language) : "";
    const ariaLabel = [look.label, look.name, look.ring?.spoken, inUse].filter(Boolean).join(", ");

    return html`
      <ha-card
        class=${classes}
        data-ink=${paint?.ink ?? nothing}
        style=${paint ? `--sbc-paint: ${paint.background}` : nothing}
        role=${interactive ? "button" : nothing}
        tabindex=${interactive ? "0" : nothing}
        aria-label=${ariaLabel || nothing}
        aria-pressed=${look.kind === "toggle" ? String(look.active) : nothing}
        aria-disabled=${offForTap ? "true" : nothing}
        @pointerdown=${gestures.pointerDown}
        @pointermove=${gestures.pointerMove}
        @pointerup=${gestures.pointerUp}
        @pointercancel=${gestures.cancel}
        @pointerleave=${gestures.cancel}
        @keydown=${gestures.keyDown}
        @contextmenu=${gestures.contextMenu}
      >
        ${cover ? this._renderCover(cover, look.shade) : nothing}
        ${interactive ? html`<ha-ripple></ha-ripple>` : nothing}
        <div class="content">
          <div class="icon-cell" data-colors=${look.colors}>
            ${cover && look.icon === undefined ? nothing : this._renderIcon(look)}
          </div>
          <div class="label" title=${look.label}>${look.label}</div>
          <div class="name" title=${look.name}>${look.name}</div>
        </div>
      </ha-card>
      ${this._renderDebug(look)}
      ${
        this._popupOpen
          ? html`<square-button-card-popup
              .hass=${this.hass}
              .entityId=${look.entityId}
              .name=${
                typeof this._config?.name === "string"
                  ? this._config.name
                  : (look.stateObj?.attributes.friendly_name ?? "")
              }
              open
              @closed=${() => {
                this._popupOpen = false;
              }}
            ></square-button-card-popup>`
          : nothing
      }
    `;
  }
}

if (!customElements.get(CARD_TAG)) {
  customElements.define(CARD_TAG, SquareButtonCard);
}

window.customCards ??= [];
if (!window.customCards.some((card) => card.type === CARD_TAG)) {
  window.customCards.push({
    type: CARD_TAG,
    name: "Square Button Card",
    // Read when the card picker opens, in the language of that moment.
    get description() {
      return localize("card.description", pageLanguage());
    },
    preview: true,
    documentationURL: "https://github.com/kongo09/square-button-card",
    getEntitySuggestion: (_hass, entityId) => entitySuggestion(entityId, `custom:${CARD_TAG}`),
  });
}

console.info(`%c SQUARE-BUTTON-CARD %c ${CARD_VERSION} `, "background:#222;color:#fff", "");

declare global {
  interface HTMLElementTagNameMap {
    "square-button-card": SquareButtonCard;
  }
}
