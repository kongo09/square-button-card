// Local preview: every kind and state of the card side by side, in a light and
// a dark theme, on Home Assistant's embed elements (real ha-card, icons, state
// texts and a mocked backend). Needs internet access for the embed script and
// the icon pack. Run `npm run demo` in the dev container and open
// http://127.0.0.1:5175/demo/. Add ?cell=200 for larger cards.

import { DEMO_CASES, demoEntities } from "./cases";

const EMBED = "https://demo.home-assistant.io/embed.js";
const ICONS =
  "https://cdn.jsdelivr.net/gh/kongo09/hass-kongo09-icons@v2.0.0/dist/hass-kongo09-icons.js";

const cell = new URLSearchParams(location.search).get("cell");
if (cell) document.body.style.setProperty("--cell", `${cell}px`);

const json = (value: unknown) => {
  const script = document.createElement("script");
  script.type = "application/json";
  script.textContent = JSON.stringify(value);
  return script;
};

const entities = demoEntities();
for (const section of document.querySelectorAll<HTMLElement>(".theme")) {
  const scheme = section.dataset.scheme ?? "light";
  const provider = document.createElement("ha-embed-provider");
  provider.id = `provider-${scheme}`;
  provider.setAttribute("color-scheme", scheme);
  provider.append(json(entities));
  section.append(provider);

  const title = document.createElement("h1");
  title.textContent = `square-button-card, ${scheme} theme`;
  const hint = document.createElement("p");
  hint.textContent = "Tap toggles, hold a dimmable light for the brightness popup.";
  const grid = document.createElement("div");
  grid.className = "grid";
  for (const item of DEMO_CASES) {
    const figure = document.createElement("figure");
    const embed = document.createElement("ha-embed-card");
    embed.setAttribute("provider", provider.id);
    embed.append(json(item.config));
    const caption = document.createElement("figcaption");
    caption.textContent = item.caption;
    figure.append(embed, caption);
    grid.append(figure);
  }
  section.append(title, hint, grid);
}

// The embed first, then the icons and the card, which use what it defines.
await import(/* @vite-ignore */ EMBED);
await import(/* @vite-ignore */ ICONS);
await import("../src/square-button-card");
