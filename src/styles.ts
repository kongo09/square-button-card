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

  /* A number of rows from the sections view: fill them, square or not. */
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

  ha-card.blocked {
    cursor: default;
  }

  /* On the cells: .content has no box of its own, so no opacity either. */
  ha-card.disabled .content > * {
    opacity: 0.38;
  }

  .content {
    display: contents;
  }

  /*
   * Size and place measured on the old card: the icon is 47 % of the card's
   * width, 7 % from its left edge, centred in the top part.
   */
  .icon-cell {
    align-self: center;
    justify-self: start;
    margin-left: 7cqi;
    width: 47cqi;
    height: 47cqi;
    /* A small card has less room above the text: the icon gives way. */
    max-height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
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

  /* The icon colours of spec 3.3. */
  [data-colors="on"] {
    --icon-primary-color: var(--sbc-accent);
    --icon-secondary-color: var(--card-background-color);
  }
  [data-colors="off"] {
    --icon-primary-color: var(--state-inactive-color);
    --icon-secondary-color: var(--state-inactive-color);
  }
  [data-colors="unavailable"] {
    --icon-primary-color: var(--state-unavailable-color, var(--disabled-text-color));
    --icon-secondary-color: var(--state-unavailable-color, var(--disabled-text-color));
  }
  [data-colors="plain"],
  [data-colors="alarm"] {
    --icon-primary-color: var(--primary-text-color);
    --icon-secondary-color: var(--primary-text-color);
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

  .ring .left {
    stroke: var(--sbc-accent);
    stroke-linecap: round;
    stroke-dasharray: 100;
  }

  .ring .left.running {
    animation: drain var(--sbc-duration) linear var(--sbc-delay) forwards;
  }

  .ring.paused {
    opacity: 0.5;
  }

  @keyframes drain {
    from {
      stroke-dashoffset: 0;
    }
    to {
      stroke-dashoffset: 100;
    }
  }

  .minutes {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--sbc-accent);
    font-weight: bold;
    font-size: 15cqi;
    line-height: 1;
  }

  ha-card.alarm .minutes {
    color: var(--primary-text-color);
  }

  .label,
  .name {
    justify-self: start;
    align-self: center;
    padding-left: 10px;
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

  @media (prefers-reduced-motion: reduce) {
    .icon.spin {
      animation: none;
    }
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
