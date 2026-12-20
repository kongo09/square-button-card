// The public demo: the real card on Home Assistant's embed elements, which
// bring ha-card, the icons, the state texts and a simulated home. Taps change
// the simulated home only. The cases are those of the preview page (demo/).

import { DEMO_CASES, demoEntities } from "../demo/cases";

const EMBED = "https://demo.home-assistant.io/embed.js";
const ICONS =
  "https://cdn.jsdelivr.net/gh/kongo09/hass-kongo09-icons@v2.0.0/dist/hass-kongo09-icons.js";

const json = (value: unknown) => {
  const script = document.createElement("script");
  script.type = "application/json";
  script.textContent = JSON.stringify(value);
  return script;
};

const dark = matchMedia("(prefers-color-scheme: dark)");
const provider = document.createElement("ha-embed-provider");
provider.id = "home";
provider.append(json(demoEntities()));
const setScheme = (scheme: "light" | "dark") => {
  provider.setAttribute("color-scheme", scheme);
  document.documentElement.dataset.scheme = scheme;
};
setScheme(dark.matches ? "dark" : "light");

const grid = document.querySelector("#cards");
// The last case shows the error card; it says nothing a visitor can try.
for (const item of DEMO_CASES.filter((demo) => demo.config.entity !== "light.gone")) {
  const figure = document.createElement("figure");
  const embed = document.createElement("ha-embed-card");
  embed.setAttribute("provider", provider.id);
  embed.append(json(item.config));
  const caption = document.createElement("figcaption");
  caption.textContent = item.caption;
  figure.append(embed, caption);
  grid?.append(figure);
}
grid?.before(provider);

for (const button of document.querySelectorAll<HTMLButtonElement>("[data-scheme-choice]")) {
  button.addEventListener("click", () => {
    setScheme(button.dataset.schemeChoice === "dark" ? "dark" : "light");
  });
}

// The embed first, then the icons and the card, which use what it defines.
await import(/* @vite-ignore */ EMBED);
await import(/* @vite-ignore */ ICONS);
await import("../src/square-button-card");
