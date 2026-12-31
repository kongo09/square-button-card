import { css } from "lit";

/**
 * The look of the old button-card templates (spec 2.1): square, icon at the
 * top left, then the label, then the name in bold. When on, the card inverts:
 * its background takes the text colour and the content turns to the accent
 * colour.
 */
export const cardStyles = css`
  :host {
    display: block;
    --sbc-accent: var(--mmp-accent-color, var(--accent-color));
    --sbc-alarm: var(--square-button-alarm-color, var(--error-color, red));
    /* Home Assistant's colour of entities without a state, such as a button. */
    --sbc-action: var(--square-button-action-color, var(--state-icon-color, #44739e));
    /* The theme's card background, read here, where no inverted card has changed it. */
    --sbc-card: var(--ha-card-background, var(--card-background-color, #fff));
  }

  ha-card {
    position: relative;
    box-sizing: border-box;
    aspect-ratio: 1 / 1;
    display: grid;
    grid-template-columns: 1fr;
    /*
     * The template's 4fr 1fr 1fr. The text rows are never lower than the font
     * size, so label and name cannot run into each other on a small card; the
     * line itself may reach beyond its row, as in the old card.
     */
    grid-template-rows: minmax(0, 4fr) minmax(1em, 1fr) minmax(1em, 1fr);
    --sbc-line: 1.25em;
    /* Where the text starts; the icon's drawing area starts there too. */
    --sbc-inset: 10px;
    padding: 4% 0 10px;
    overflow: hidden;
    color: var(--primary-text-color);
    font-size: inherit;
    cursor: pointer;
    container-type: inline-size;
    -webkit-tap-highlight-color: transparent;
    user-select: none;
    -webkit-user-select: none;
    --ha-ripple-color: black;
    --ha-ripple-pressed-opacity: 0.2;
  }

  /*
   * A number of rows from the sections view: fill them, square or not. The
   * host takes the height of its cell first; without it, 100 % below has
   * nothing to refer to and the card grows with its content.
   */
  :host([fixed-rows]) {
    height: 100%;
  }

  :host([fixed-rows]) ha-card {
    aspect-ratio: auto;
    height: 100%;
  }

  ha-card:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: 2px;
  }

  ha-card.inverted {
    --ha-card-background: var(--primary-text-color);
    background: var(--primary-text-color);
    color: var(--card-background-color);
  }

  ha-card.alarm {
    --ha-card-background: var(--sbc-alarm);
    background: var(--sbc-alarm);
  }

  /*
   * A colour fills the card, such as a spool's filament. Text, ring and icon
   * take the black or white with the higher contrast on that colour.
   */
  ha-card.painted {
    --ha-card-background: var(--sbc-paint);
    background: var(--sbc-paint);
    color: var(--sbc-ink);
  }
  ha-card.painted[data-ink="light"] {
    --sbc-ink: #fff;
    --ha-ripple-color: white;
  }
  ha-card.painted[data-ink="dark"] {
    --sbc-ink: #000;
    --sbc-halo: rgba(255, 255, 255, 0.8);
  }
  ha-card.painted[data-ink="light"] {
    --sbc-halo: rgba(0, 0, 0, 0.8);
  }
  /* A gradient on which no ink reads everywhere: an outline in the other colour. */
  ha-card.painted.halo .label,
  ha-card.painted.halo .name,
  ha-card.painted.halo .minutes,
  ha-card.painted.halo .level-text {
    text-shadow:
      0 0 2px var(--sbc-halo),
      0 0 4px var(--sbc-halo);
  }
  ha-card.painted.halo .icon-cell {
    filter: drop-shadow(0 0 2px var(--sbc-halo));
  }

  ha-card.blocked {
    cursor: default;
  }

  /*
   * Greyed out, or the entity is unavailable or missing: the card fades.
   * On the cells: .content has no box of its own, so no opacity either.
   */
  ha-card.disabled .content > *,
  ha-card.unavailable .content > * {
    opacity: 0.38;
  }

  .content {
    display: contents;
  }

  /*
   * The icon's square is 47 % of the card's width, as on the old card.
   * Material icons draw inside the middle 20 of their 24 units (the keyline).
   * That drawing area starts one unit, half its margin, further in than the
   * text starts: as far from the top as from the left, and an icon that
   * reaches beyond the keyline does not crowd the card's edge.
   * Pictures and the timer ring fill the whole square, margin included, like
   * an icon drawn to its edges.
   */
  .icon-cell {
    --sbc-icon: 47cqi;
    --sbc-keyline: calc(var(--sbc-icon) / 12);
    box-sizing: border-box;
    align-self: start;
    justify-self: start;
    margin-left: calc(var(--sbc-inset) - var(--sbc-keyline) / 2);
    /* The card's own top padding (4 %) is already above the row. */
    --sbc-top: calc(var(--sbc-inset) - var(--sbc-keyline) / 2 - 4cqi);
    margin-top: var(--sbc-top);
    height: var(--sbc-icon);
    aspect-ratio: 1;
    /*
     * A small card has less room above the text: the icon gives way, and stays
     * square and in its corner.
     */
    max-height: calc(100% - var(--sbc-top));
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
  }

  /* icon_position: right. The same distance from the right edge as from the top. */
  ha-card.icon-right .icon-cell {
    justify-self: end;
    margin-left: 0;
    margin-right: calc(var(--sbc-inset) - var(--sbc-keyline) / 2);
  }

  .icon {
    display: flex;
    width: 100%;
    height: 100%;
    align-items: center;
    justify-content: center;
    --mdc-icon-size: 100%;
    --ha-icon-display: flex;
    --icon-secondary-opacity: 1;
    /* Home Assistant up to 2026.12 reads only this spelling. */
    --icon-secondary-opactity: 1;
    color: var(--icon-primary-color);
  }

  .icon > * {
    width: 100%;
    height: 100%;
  }

  /*
   * The icon colours: the accent when on, blue for a button, scene or script,
   * else Home Assistant's grey for off, as on its tile card.
   */
  [data-colors="on"] {
    --icon-primary-color: var(--sbc-accent);
    --icon-secondary-color: var(--card-background-color);
  }
  /* On, on a card that is not inverted: the lamp of a two-tone icon in the text colour. */
  [data-colors="accent"] {
    --icon-primary-color: var(--sbc-accent);
    --icon-secondary-color: var(--primary-text-color);
  }
  [data-colors="alarm"] {
    --icon-primary-color: var(--primary-text-color);
    --icon-secondary-color: var(--primary-text-color);
  }
  [data-colors="action"] {
    --icon-primary-color: var(--sbc-action);
    --icon-secondary-color: var(--sbc-action);
  }
  [data-colors="plain"],
  [data-colors="status"] {
    --icon-primary-color: var(--state-inactive-color);
    --icon-secondary-color: var(--state-inactive-color);
  }
  [data-colors="ink"] {
    --icon-primary-color: var(--sbc-ink);
    --icon-secondary-color: var(--sbc-ink);
  }
  [data-colors="unavailable"] {
    --icon-primary-color: var(--state-unavailable-color, var(--disabled-text-color));
    --icon-secondary-color: var(--state-unavailable-color, var(--disabled-text-color));
  }

  .icon.spin {
    animation: spin var(--sbc-spin, 2s) linear infinite;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  .picture {
    width: 100%;
    height: 100%;
    border-radius: 50%;
    object-fit: cover;
  }

  .ring {
    width: 100%;
    height: 100%;
    transform: rotate(-90deg);
    overflow: visible;
  }

  .ring circle {
    fill: none;
    stroke-width: 8;
  }

  .ring .track {
    stroke: currentColor;
    opacity: 0.15;
  }

  /* --sbc-ring is a colour of one's own, ring.color; it comes first on every card. */
  .ring .left {
    stroke: var(--sbc-ring, var(--sbc-accent));
    stroke-linecap: round;
    stroke-dasharray: 100;
  }

  .ring .left.running {
    animation: drain var(--sbc-duration) linear var(--sbc-delay) forwards;
  }

  .ring.paused {
    opacity: 0.5;
  }

  /*
   * A level, such as what is left of a spool, is drawn as the timer's ring, still.
   * On a card filled with colour, every ring is in its ink, a spool's, one of
   * one's own or a timer's, with a stronger track to read on colour.
   */
  ha-card.painted .ring .track {
    opacity: 0.3;
  }
  ha-card.painted .ring .left {
    stroke: var(--sbc-ring, var(--sbc-ink));
  }

  @keyframes drain {
    from {
      stroke-dashoffset: 0;
    }
    to {
      stroke-dashoffset: 100;
    }
  }

  .minutes,
  .level-text {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--sbc-ring, var(--sbc-accent));
    font-weight: bold;
    font-size: 15cqi;
    line-height: 1;
  }

  ha-card.alarm .minutes,
  ha-card.alarm .level-text {
    color: var(--sbc-ring, var(--primary-text-color));
  }

  ha-card.painted .minutes,
  ha-card.painted .level-text {
    color: var(--sbc-ring, var(--sbc-ink));
  }

  .label,
  .name {
    justify-self: start;
    align-self: center;
    padding-left: var(--sbc-inset);
    max-width: 80%;
    line-height: var(--sbc-line);
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .name {
    font-weight: bold;
  }

  ha-card.inverted .label,
  ha-card.inverted .name {
    color: var(--sbc-accent);
  }

  ha-card.alarm .label,
  ha-card.alarm .name {
    color: var(--primary-text-color);
  }

  /*
   * A media player's cover art or a camera's picture fills the whole card,
   * corners included. A shade towards the bottom keeps the white text readable
   * on a light picture. The text is positioned, so it is drawn above the
   * picture. A backdrop of one's own shows through a picture's transparent parts.
   */
  .cover {
    position: absolute;
    inset: 0;
    background: var(--sbc-backdrop, #000);
  }

  .cover img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  /*
   * A media player that is paused or stopped: its cover art, greyed out. It fades into the
   * card's own background, as greyed-out things do in the theme, instead of into black.
   * A backdrop keeps its colour: only the picture is greyed out.
   */
  .cover.grey {
    background: var(--sbc-backdrop, var(--ha-card-background, var(--card-background-color, #fff)));
  }

  .cover.grey img {
    filter: grayscale(1);
    opacity: 0.3;
  }

  /* Under the name and label, so that white text can be read on any picture. */
  .cover.shade::after {
    content: "";
    position: absolute;
    inset: 0;
    background: linear-gradient(to bottom, transparent 45%, rgba(0, 0, 0, 0.7));
  }

  ha-card.covered .label,
  ha-card.covered .name {
    position: relative;
    color: #fff;
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.6);
  }

  ha-card.covered {
    --ha-ripple-color: white;
  }

  /* An icon of the card's own over the picture: white, like the text. */
  ha-card.covered .icon {
    --icon-primary-color: #fff;
    --icon-secondary-color: rgba(255, 255, 255, 0.6);
    filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.6));
  }

  /*
   * Over a picture in grey, which fades into the card's background, the icon is
   * drawn as on a plain card: in the text colour, without a shadow.
   */
  .cover.grey ~ .content .icon {
    --icon-primary-color: var(--primary-text-color);
    --icon-secondary-color: var(--secondary-text-color);
    filter: none;
  }

  /* On a backdrop, a picture in grey fades into that: black or white, whichever reads better. */
  .cover.grey[data-ink="light"] ~ .content .icon {
    --icon-primary-color: #fff;
    --icon-secondary-color: rgba(255, 255, 255, 0.6);
  }
  .cover.grey[data-ink="dark"] ~ .content .icon {
    --icon-primary-color: #000;
    --icon-secondary-color: rgba(0, 0, 0, 0.6);
  }

  ha-card.disabled .cover,
  ha-card.unavailable .cover {
    opacity: 0.38;
  }

  /* The blink option, or the spool the printer feeds from now: the ring or the icon blinks slowly. */
  .ring.blink,
  .icon.blink {
    animation: blink 2.4s ease-in-out infinite;
  }

  @keyframes blink {
    50% {
      opacity: 0.25;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .icon.spin,
    .ring.blink,
    .icon.blink {
      animation: none;
    }
  }

  /* A blank card: a square of room, outlined only while the dashboard is edited. */
  .blank {
    box-sizing: border-box;
    aspect-ratio: 1 / 1;
    border-radius: var(--ha-card-border-radius, 12px);
  }

  :host([fixed-rows]) .blank {
    aspect-ratio: auto;
    height: 100%;
  }

  .blank.preview {
    border: 2px dashed var(--divider-color);
  }

  /* An entity that is gone. */
  ha-card.warning {
    aspect-ratio: auto;
    display: block;
    padding: 12px;
    cursor: default;
    color: var(--primary-text-color);
    background: var(--ha-card-background, var(--card-background-color));
    border-left: 4px solid var(--warning-color, #ffa600);
    overflow-wrap: anywhere;
  }

  .debug {
    position: relative;
    padding: 8px;
    margin-top: 8px;
    font-size: 11px;
    user-select: text;
    -webkit-user-select: text;
  }

  .debug pre {
    margin: 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .debug button {
    float: right;
  }
`;

/**
 * The bump of the icon when a button, scene or script runs its action: it has
 * no state that could change, so the icon grows a little and settles back.
 */
export const BUMP: { keyframes: Keyframe[]; options: KeyframeAnimationOptions } = {
  keyframes: [
    { transform: "scale(1)" },
    { transform: "scale(1.15)", offset: 0.35 },
    { transform: "scale(1)" },
  ],
  options: { duration: 320, easing: "ease-out" },
};
