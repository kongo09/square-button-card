# Notes for coding agents

This file is for AI coding agents, and the people who run them, working on a contribution
to the Square Button Card. [README.md](README.md) explains the card to its users and is
the reference for its behaviour, and [PLAN.md](PLAN.md) records the setup and the
decisions taken, with dates.

## What this is

A custom dashboard card for Home Assistant (`custom:square-button-card`): a square button
for toggles, buttons, scenes, scripts, persons, timers, media players and cameras, with a
brightness slider on hold for dimmable lights. It is written in TypeScript with Lit and built by Vite into one file,
`dist/square-button-card.js`. That file is not in the repository; the release workflow
builds it and attaches it to the GitHub release.

## Where everything runs

Every npm script runs inside the dev container. `scripts/guard.mjs` stops a script that is
started on the host. `GUIDE_ALLOW_HOST=1` overrides this; it is meant for CI, which has no
container, so do not set it to get around the guard.

```sh
docker compose -f .devcontainer/docker-compose.yml up -d
# inside the "dev" container, in /workspace:
npm install
npm run check        # types, lint, tests with coverage, build
npm run ha:onboard   # once: prepares the test Home Assistant
```

The compose file starts two containers:

| Container       | What it is                                                                       |
| --------------- | -------------------------------------------------------------------------------- |
| `dev`           | Node 22, the project at `/workspace`. All npm scripts run here.                  |
| `homeassistant` | A test Home Assistant at `http://127.0.0.1:8125` that loads the built card.      |

`npm run ha:onboard` creates the test user (`dev` / `dev-dev-dev`), downloads the kongo09
icon pack at a pinned release into a Docker volume, and sets the two test persons. The
fixture entities come from `dev/ha/configuration.yaml`: Home Assistant's `demo` platform,
helpers, a template light without brightness, a scene, a script, a timer, and the demo's
media players and cameras. The YAML dashboard "Square buttons" (`/square-dev`) shows every
kind of card, with a view of 4-column cards next to Home Assistant's tile and button cards.

Other scripts:

| Script               | What it does                                                                |
| -------------------- | --------------------------------------------------------------------------- |
| `npm run dev`        | Rebuilds `dist/square-button-card.js` when a file in `src` changes.         |
| `npm run demo`       | Serves the preview page with every state at `http://127.0.0.1:5175/demo/`.  |
| `npm run build:site` | Builds the public demo page into `_site/`.                                  |
| `npm test`           | Runs the unit tests once; `npm run test:watch` keeps them running.          |
| `npm run format`     | Formats the code with Prettier.                                             |

After a rebuild, reload the Home Assistant page without the cache to get the new card.

## Layout

| Path                       | Content                                                                    |
| -------------------------- | -------------------------------------------------------------------------- |
| `src/square-button-card.ts` | The card element: configuration, rendering, running the actions.          |
| `src/look.ts`              | From config and states to what the card shows. Pure.                       |
| `src/conditions.ts`        | The conditions of `active`, `disabled_when`, `icons` and `icon_spin`.      |
| `src/actions.ts`           | The default action of each gesture per domain.                             |
| `src/domain.ts`            | Kinds of entity (toggle, trigger, presence, timer) and brightness.         |
| `src/config.ts`            | Checks a configuration and names the first problem.                        |
| `src/timer.ts`             | The countdown ring of a timer: time left, minutes text.                    |
| `src/cover.ts`             | The picture over the card: cover art, a camera's stream or still image.    |
| `src/background.ts`        | What fills the card: what the entity brings, or what `background` says.    |
| `src/backdrop.ts`          | The backdrop behind a transparent picture, and how `auto` picks it.        |
| `src/color.ts`             | A colour that fills the card, and the black or white ink that reads on it. |
| `src/filament.ts`          | A 3D printer's spool: its colour, the black or white ink, the part left.   |
| `src/values.ts`            | Texts and numbers from attributes or other entities; the ring they fill.   |
| `src/popup.ts`             | The brightness slider, on the browser's `<dialog>`.                        |
| `src/editor.ts`            | The form of the visual editor and the conversion to and from it. Pure.     |
| `src/editor-panels.ts`     | The editor's Background and Ring panels and their conversion. Pure.        |
| `src/editor-element.ts`    | The editor element: shows that form with Home Assistant's `ha-form`.       |
| `src/gestures.ts`          | Tap, double tap and hold from pointer and keyboard events.                 |
| `src/picker.ts`            | The card picker's start config and suggestions.                            |
| `src/watch.ts`             | The entities a card reads, for `shouldUpdate`, and the missing ones.       |
| `src/grid.ts`              | The size in a sections view.                                               |
| `src/debug.ts`             | The text of the diagnostics view.                                          |
| `src/format.ts`            | Percent in the user's language.                                            |
| `src/localize.ts`          | The card's own texts; `src/translations` holds one JSON file per language. |
| `src/styles.ts`            | Styles and the CSS variables for the colours.                              |
| `src/types.ts`             | The parts of Home Assistant's frontend API the card uses.                  |
| `test/`                    | Unit tests (Vitest with happy-dom); `fixtures.ts` builds the test states.  |
| `demo/`                    | The local preview page; `demo/cases.ts` is shared with the public demo.    |
| `site/`                    | The public demo page, deployed to GitHub Pages.                            |
| `dev/`                     | The test Home Assistant's configuration and dashboard.                     |
| `docs/images/`             | The screenshots in the README.                                             |

## Rules for a change

- `npm run check` has to pass. CI runs the same command on every push and pull request.
- Coverage stays at 95 % or above for statements, branches, functions and lines. New
  behaviour comes with tests; a bug fix comes with a test that fails without the fix.
- Logic goes into the pure modules (`look.ts`, `conditions.ts`, `actions.ts`, `timer.ts`,
  `cover.ts`, `background.ts`, `config.ts`, `editor.ts`, `editor-panels.ts`), where it can
  be tested without a browser. The card element stays thin.
- Actions are standard Home Assistant action objects, run by Home Assistant through the
  `hass-action` event. The card calls a service itself only from the brightness slider.
- ESLint runs with the strict type-checked rules. Fix the cause instead of disabling a rule.
- The only runtime dependency is Lit. Do not add another one without discussing it in an
  issue first; the card is a single file that users download.
- The card has no dependency on Home Assistant's frontend types, and uses none of its
  internal elements except those every card may use (`ha-card`, `ha-icon`,
  `ha-state-icon`, `ha-ripple`, `ha-form`). What it needs is typed in `src/types.ts`.
- No option may be called `disabled`: Home Assistant hides every card with that key.
- The card ships no icons. Two-tone icons come from the kongo09 icon pack, which stays
  optional.
- The oldest supported Home Assistant is 2025.8 (`hacs.json`), the first whose object
  selector shows the editor's lists as forms. A newer frontend feature needs a fallback for
  that version.
- Unit tests do not show that the card works in Home Assistant. Try a change to rendering,
  gestures, the slider or the editor on the "Square buttons" dashboard, in a light and a
  dark theme, and say in the pull request what you tried.

## Texts and translations

- No user-visible text in the code. Texts are keys in `src/translations/en.json`, which is
  the reference; every other language file has the same keys and placeholders.
  `npm run lint` fails otherwise.
- A new language is one new file named after its language tag (`fr.json`, `pt-br.json`).
- States, names, zones and attribute values come from Home Assistant
  (`hass.formatEntityState`). Do not add translations for them.
- A new or changed option is described in the README's option tables and, if users will
  notice the change, in `CHANGELOG.md`.

## Test data and privacy

- Fixtures, the test Home Assistant and the demo use invented names only. Never put an
  entity list, a name or an address from somebody's home into the repository, an issue or
  a pull request.
- The test Home Assistant listens on 127.0.0.1 only and has a known password. Do not change
  the compose file to expose it.
- The icon pack is downloaded by `npm run ha:onboard` and is not part of this repository.
  Do not copy its code or icons here.

## Markdown

Prettier does not touch `*.md`. Wrap prose by hand at about 92 characters and keep tables
aligned.

## Commits, releases and security

- Commit and push only when the person you work for asks. A commit message says in one
  imperative sentence what the change does; details follow in the body.
- A release is the maintainer's job: the version in `package.json`, an entry in
  `CHANGELOG.md` and a GitHub release whose tag is `v` plus that version. The release
  workflow refuses a tag that does not match, then builds and attaches the card.
- If the code and the README disagree, raise it in the issue or pull request instead of
  quietly changing either.
- A security problem is reported privately, as [SECURITY.md](SECURITY.md) describes, not in
  a public issue.
