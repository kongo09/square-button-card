# Implementation plan: square-button-card

Status: 2026-12-20, phases 1 to 8 done (see [section 7](#7-progress)); waiting for the
owner's checkpoint after phase 4 and for the go-ahead on phase 9. Nothing is committed,
pushed or published.
The product spec ("spec" below, with its section numbers) is not public, because it
describes the owner's own dashboards. What it asks of the card is in the
[README](README.md) and in this plan.
Repository (assumed): `kongo09/square-button-card`, element `custom:square-button-card`.

Sources:

- Frontend docs: <https://contributors.home-assistant.io/frontend/> (custom cards)
- Card editor and picker: <https://contributors.home-assistant.io/frontend/custom-ui/card-editor/>
- Marketplace packaging: <https://contributors.home-assistant.io/marketplace/guides/dashboard/>
- Catalog and releases: <https://contributors.home-assistant.io/marketplace/guides/catalog/>,
  <https://contributors.home-assistant.io/marketplace/guides/releases/>
- Quality scale: <https://www.home-assistant.io/docs/quality_scale/> and the rule list at
  <https://contributors.home-assistant.io/core/quality-scale/rules/>
- The plans of the two sibling cards, `../nuki-card/PLAN.md` (nuki-ring-card) and
  `../philips-airpurifier-card/PLAN.md`, and the icon pack in `../hass-kongo09-icons`.

The Home Assistant pages were read again in phase 1; what they changed is in section 7.

## 1. Decisions taken with the owner (2026-12-20)

| Question                    | Decision                                                              |
| --------------------------- | --------------------------------------------------------------------- |
| Hold popup, content         | Brightness only: one vertical slider, the name and the %. Colour and colour temperature stay in Home Assistant's dialog (`hold_action: more-info`). |
| Hold popup, slider          | The card's own slider, always. Home Assistant's internal `ha-control-slider` is not used, so there is one look and one code path. This replaces "preferred" in spec 3.4. |
| Icon colour                 | By what the button is, not by the icon. A toggle (an entity that is on or off) gets the state colours of spec 3.3: accent when on, `--state-inactive-color` when off, the unavailable colour when unavailable. A button that only triggers something (button, scene, script, no entity, `variant: neutral`) keeps `--primary-text-color`. A one-colour icon on a toggle therefore turns grey when off, like the two-tone ones. This settles the difference between spec 2.1 and the table in 3.3. |
| Presence text               | Home Assistant's own state text (`hass.formatEntityState`): at home, away, or the zone's name. No strings of the card's own. |

Assumed, because the spec proposes it and nothing was said against it. Say so if one is
wrong:

- The name stays `square-button-card`; the icon names are the ones in spec 3.3.
- No Browser Mod anywhere (spec open question 2).
- The repository is built ready for the Marketplace from the start, but nothing is
  published, pushed or submitted until the owner asks (spec open question 5).

## 2. What "Gold" means for a card

A card cannot formally earn Gold: the quality scale grades Python integrations in core.
Gold is a self-imposed bar, as for the sibling cards. The table goes into the README.

| Quality scale theme          | Card equivalent                                                      |
| ---------------------------- | -------------------------------------------------------------------- |
| UI setup, reconfigure        | The visual editor covers every option, including the conditions and icon rules; YAML is never required |
| Discovery                    | Defaults from the entity's domain and features (action, label, popup, timer ring, presence layout); card suggested for the domains it knows |
| Translations                 | `en` and `de` locale files with a lint; state, brightness and names from Home Assistant; open for community languages |
| Unavailable, no log spam     | Clean rendering of off, unavailable, unknown and missing; one console warning at most, not one per update |
| Repairs, stale devices       | Error card for a removed or renamed entity, also for one named only in a condition; config migration if an option is ever renamed |
| Diagnostics                  | `debug` option with a copyable block: versions, the resolved look, each condition and its result; version banner in the console |
| Test coverage                | 95 % gate on statements, branches, functions and lines               |
| Docs for non-technical users | README: every option, an example per kind of button, limits, troubleshooting, install, removal |
| Owner                        | CODEOWNERS, issue forms, changelog, security policy                  |
| Accessibility (own addition) | One button with keyboard, focus ring and `aria-pressed`; the popup slider works with arrow keys; reduced motion respected |
| Not applicable               | Config entries, polling, reauthentication, firmware updates, entity creation, brands repository |

## 3. Known facts taken over from the sibling cards

Not repeated here: section 3 of `../philips-airpurifier-card/PLAN.md` ("Known facts and
rules for the build") holds for this card word for word: editor (`getConfigForm` versus an
own thin editor element), switches and defaults, language without `hass`, card picker,
updates through `shouldUpdate`, late state texts, sizing, no reach into Home Assistant's
internals, caching, live demo, Marketplace and release rules, development setup.

What is new for this card:

- **Icons.** `ha-icon` draws `path` in `--icon-primary-color` and `secondaryPath` on top in
  `--icon-secondary-color` at `--icon-secondary-opacity`. Home Assistant up to 2026.12 reads
  the opacity only under the misspelled `--icon-secondary-opactity`; set both. The card
  ships no SVG and does not need the icon pack: without it, a `kongo09:` icon is simply
  empty, and the README says so.
- **Running actions.** Home Assistant runs a standard action object for a card that fires
  the `hass-action` event, including confirmation and navigation. Defaults per domain can
  be written as such objects, so the card needs no service calls of its own, except for
  the popup's slider.

## 4. Changes and additions to the spec

1. **Conditions are the card's own small form**, not literally "the same syntax as card
   visibility" (spec 3.2). One entry is `{entity?, attribute?, state | state_not}`; `entity`
   defaults to the card's entity, `state` and `state_not` take one value or a list, and a
   `condition: state` key is accepted and ignored, so a condition copied from a visibility
   block works. Reason: the spec's own examples use `attribute` and leave `condition` out.
   To check in phase 1: whether Home Assistant's `state` condition has `attribute` by now.
   Only `state` conditions, ANDed; nothing numeric, no `or`, because no dashboard needs it.
2. **`state_not` exists** in `active`, `disabled`, `icons` (spec 3.2 leaves it open for the
   purifier "Modus" button).
3. **The popup is the card's own modal**, built on the browser's `<dialog>` element. A card
   has no documented way to put content of its own into a Home Assistant dialog. `<dialog>`
   brings the top layer, the backdrop, Escape and the focus trap; the card adds closing by a
   tap outside and by a swipe down, and themes it with Home Assistant's variables. The
   slider shows the % while it moves and sends `light.turn_on` with `brightness_pct` on
   release; 0 sends `light.turn_off`.
4. **The popup is the default hold action of a light that supports brightness.** Any
   `hold_action` replaces it, `action: none` included. How the editor shows "default" is
   decided in phase 5.
5. **Timer ring and the clocks.** `finishes_at` is the server's time and the ring is
   computed with the browser's clock, so a wrong clock on the device shifts the ring. The
   minutes in the middle are updated by one timer per minute boundary, not per second.
6. **`disabled` and unavailable.** A disabled or unavailable card sends nothing on tap;
   `more-info` is still allowed, so a dead entity can be looked at.
7. **Missing entity.** An entity is optional (scenes, scripts, app launchers). An entity
   that is named but does not exist gives an error card. A missing entity inside a
   condition counts as "not met" and is reported once in the console and in `debug`.
8. **State and brightness texts come from Home Assistant** (`formatEntityState`,
   `formatEntityAttributeValue`), as does the person's text (decision above).
9. **A `debug` option** as in the sibling cards.
10. **Size.** Default in a sections view: 3 columns, `rows: auto`, the card square through
    `aspect-ratio`. The sibling card's lesson applies: with `rows: auto` the grid gives no
    height, so the square comes from the width. Masonry and grid cards: full width, square.

## 5. Phases

Each phase ends with a check that must pass before the next one starts.

### Phase 1: Scaffold and test setup

- Read the source pages again; note what changed since the sibling plans.
- Same layout and tooling as the siblings: TypeScript, Lit (the only runtime dependency),
  Vite, Vitest with happy-dom, ESLint strict type-checked, Prettier, strict `tsc`,
  `scripts/guard.mjs`, polling `npm run dev`, `AGENTS.md`.
- Dev container with two containers: `dev` (Node) and `homeassistant` on 127.0.0.1.
- Fixture entities with invented names, from Home Assistant's own means: helpers
  (`input_boolean`, `timer`, `input_button`), template lights with and without brightness,
  template fan with presets, template switch, scenes, scripts, two persons, and the `demo`
  platform for media players with sources, a climate and a vacuum (to check that `demo`
  still offers these). The kongo09 icon pack is downloaded at a pinned release into a
  Docker volume by `npm run ha:onboard`, never copied into the repository.
- A YAML dashboard in a sections view with columns 3 and 4.

Done when: an empty card builds and loads on that dashboard.

### Phase 2: Core logic, no UI

Pure modules with table-driven tests:

- `config.ts`: validation with translated errors, defaults per domain (spec 3.1).
- `conditions.ts`: the condition form of section 4, used by `active`, `disabled`, `icons`.
- `look.ts`: from config and states to what is drawn: kind (toggle, trigger, presence,
  timer), active, disabled, unavailable, variant, the four colour sets of spec 3.3, name,
  label, state text.
- `icon.ts`: `icons` (first match wins, then `icon`, then the entity's icon), `icon_spin`.
- `timer.ts`: fraction left, animation delay, minutes text, for active, paused, idle.
- `actions.ts`: the default action per domain and the resolved action per gesture, as
  standard action objects.
- `watch.ts`: the list of entities a card depends on, for `shouldUpdate`.

Done when: every row of the inventory in spec 2.4 that is in scope is a test case that
resolves to the look and the action the spec names.

### Phase 3: Card

- Layout of spec 2.1 (rows 4fr / 1fr / 1fr, paddings, bold name cut at 80 %), inherited
  font size, inverted card when active, `alarm` and `neutral` variants, disabled look.
- Icon colours through the variables of spec 3.3; presence layout with the round picture;
  timer ring as one SVG circle with one CSS animation and a negative delay; spinning icon;
  both still under `prefers-reduced-motion`.
- Error card, unavailable and unknown, `getGridOptions()`, `getCardSize()`.
- Local preview page (`npm run demo`) with every kind and state, light and dark.

Done when: every state on the preview page and the fixture dashboard matches spec 2.1 to
2.3 by screenshot, at columns 3 and 4, phone and desktop width, light and dark.

### Phase 4: Actions and popup

- `gestures.ts` taken over from nuki-ring-card (tap, double tap, hold 500 ms, 10 px
  scroll tolerance, Enter and Space), haptic "medium" on every tap, ripple.
- Actions handed to Home Assistant with `hass-action`; `more-info` with another `entity`.
- The brightness popup of section 4, about 130 x 360 px, corners 1.7 em, slider in
  `--mmp-accent-color, --accent-color`; pointer, touch and keyboard.

Done when: with real mouse input on the fixture dashboard, each default of spec 3.1 sends
the right action, the popup sets a brightness, a disabled card sends nothing, and the
alarm flag's tap opens the dialog of the other entity with its logbook (the check spec 3.2
asks for).

**Checkpoint with the owner** (spec 5, step 1): the built file goes onto the real Home
Assistant as a resource next to the old cards on the lights dashboard. The look is agreed, or
changed, before the editor is built. The owner installs it; nothing here touches the real
instance.

### Phase 5: Editor and picker

- Every option in the form: entity, name, icon, variant, label, `show_state`,
  `timer_ring`, the three actions, and the lists `active`, `disabled`, `icons`,
  `icon_spin`, `debug`.
- Open design point, settled at the start of this phase by trying it in the test Home
  Assistant: whether Home Assistant's form can edit a list of small objects (conditions,
  icon rules) on the oldest supported version. If yes, `getConfigForm` or a thin editor
  element with `ha-form`. If not, the editor element gets a small list editor of its own
  for these four options. Falling back to a YAML field inside the form is not Gold and is
  the last resort only.
- `getStubConfig` (a light, else any toggle, else an empty card that renders cleanly),
  `window.customCards` entry with `preview`, `documentationURL` and `getEntitySuggestion`
  for the domains of spec 3.1.
- The `debug` block.

Done when: each kind of button in spec 2.4 can be created, changed and saved in the test
Home Assistant's edit dialog without YAML.

### Phase 6: Translations

`en.json` and `de.json`, the lint from the sibling cards, German checked against
`theme/de.md` of the user guide and Home Assistant's own German. The card has few strings
of its own: editor labels and helpers, config errors, the popup's accessible names, "<1".

Done when: card and editor show no hard-coded string in either language.

### Phase 7: Tests to Gold

Component tests for card, popup, gestures and editor; the spec's list (on, off,
unavailable, two-tone colours, active conditions, popup sets brightness) is the minimum.
Coverage gate at 95 % in `npm run check`; CI workflow that runs it.

Done when: the check fails below the gate and passes locally. CI itself can only be seen
passing after a first push, which waits for the owner.

### Phase 8: Documentation

README for non-technical readers: what it is, install, adding a card, every option by its
form name and YAML name, one example per kind of button from spec 2.3, the icon pack as an
optional companion, colours and theme variables, limits, troubleshooting, removal, the
Gold table. Screenshots from the real card. Live demo page on Home Assistant's embed
elements, with the note that dialogs do nothing there (the popup is the card's own, to
check that it works in the embed). `CHANGELOG.md`, `SECURITY.md`, `AGENTS.md`.

Done when: the README alone is enough to install, configure and remove the card.

### Phase 9: Release and listing (only on the owner's word)

Prepared in the repository: `hacs.json`, the validate, release and pages workflows,
CODEOWNERS, issue forms, MIT licence. Then, each step when the owner asks: create the
GitHub repository and push, first release, minimum Home Assistant version tested on a
temporary old instance (done: 2025.8, see section 7), install test through the
Marketplace link, catalog submission by the owner.

Done when: the card installs from a link on a clean Home Assistant.

### Phase 10: Migration of the dashboards

Spec section 5, steps 2 and 3, done by the owner on the real instance with help on
request: the lights first, then the other dashboards, one at a time; then the templates and
resources no longer used are removed.
Everything found in use becomes a dated entry here, as in the sibling plans.

Done when: the only button-cards left are the ones in spec 3.5.

## 6. Open points

| Point                                                                   | Decide by |
| ----------------------------------------------------------------------- | --------- |
| The name `disabled_when` (section 7, deviation 1)                        | Checkpoint (owner) |
| A running timer counts as on and inverts the card                        | Checkpoint (owner) |

Settled on 2026-12-20 by the owner: an "off" toggle has a grey icon, as on Home Assistant's
tile card, and the oldest supported Home Assistant is 2025.8 (section 7). Settled: Home Assistant's `state` condition has no `attribute` (2026.12), so the card's own
condition form stays. The `demo` platform provides the media players, climate, vacuum and
fan needed. The editor shows the default hold action as Home Assistant's "Default", with a
helper text; and the lists use Home Assistant's object selector (section 7, phase 5).

## 7. Progress

### Deviations from the spec, decided while building (2026-12-20)

1. **`disabled` is called `disabled_when`.** Home Assistant 2026.12 hides every card whose
   config has a truthy `disabled` key (`hui-card`: `if (this.config?.disabled)` hides the
   element). A card with the spec's `disabled: [...]` never shows, so it could not even show
   an error. The card prints a hint in the console when it finds a `disabled` list.
2. **`icon_spin` is a list of rules like `icons`**, each with a `duration` and conditions,
   instead of the spec's map `{attribute, durations: {value: time}}`. One form for all lists,
   one sub-form in the editor, and a rule can name another entity or use `state_not`.
3. **A running timer (`active`) counts as on**, so its card is inverted while it runs, like
   any other card that is on.
4. **A missing entity in a condition** makes that condition fail; the console names the
   entity once (again only if the set of missing entities changes), and the diagnostics
   list it. Only the card's own entity gives the "Entity not found" card.
5. **Size**: 3 columns, `rows: auto`, `min_columns: 2`. With a number of rows the card
   fills its cell (host attribute `fixed-rows`) instead of staying square.
6. **Start config** in the card picker: the first light, else any entity of a known domain,
   else an empty card. Suggested for every domain the card has defaults for.
7. **Style default shown.** The form shows "Inverted when on" when `variant` is not set, and
   writes nothing back unless the user changes it.

### Phase 1: done 2026-12-20

Docs read again: card editor and picker, selectors, conditional and visibility, the
Marketplace dashboard guide, catalog and releases, custom cards, the `hass` object, the
live demo. New since the sibling plans: the object selector with `fields` and `multiple`
gives each list entry a small form; the Marketplace accepts a ZIP from 2026.12 (not used).
Dev container with `dev` (Node 22) and `homeassistant` (stable, 2026.12.2) on 127.0.0.1,
fixtures in `dev/ha/configuration.yaml`, YAML dashboard `square-dev` with columns 3 and 4.

### Phase 2: done 2026-12-20

Pure modules `conditions`, `domain`, `config`, `timer`, `actions`, `look`, `format`,
`watch`, with table-driven tests for every in-scope row of spec 2.4.

### Phase 3: done 2026-12-20

Checked by screenshot on the fixture dashboard in light and dark, at columns 3 and 4 and at
phone width (390 px): toggles on and off, alarm red, unavailable, neutral, persons, running
timer ring with minutes counting down (9 to 8 after 62 s), paused and idle timers, vacuum
with state as name, fan spin and icon by preset, greyed-out card. Fixed on the way: label
and name overlapped (rows need a minimum height), the disabled dimming had no effect on a
`display: contents` element.

### Phase 4: done 2026-12-20, checkpoint with the owner open

21 checks with real mouse and keyboard input on the fixture dashboard, all passed: toggle,
button and input button press, scene, script, app launcher active on two conditions, timer
details, alarm flag opening another entity's details, person doing nothing, disabled card
sending nothing, an enabled one running its action, hold on climate (details), hold on a
dimmable light (popup), slider to 40 % gives brightness 102, slider to 0 turns the light
off, tap outside closes, hold on a light without brightness (details), Enter toggles,
navigate. The popup also closes by swipe (needed pointer capture on the panel) and Escape.

### Phase 5: done 2026-12-20

The lists use Home Assistant's object selector with `fields` and `multiple: true`; each
entry opens a small form. Tried in the real edit dialog of HA 2026.12: every selector
renders, an entry can be added, and Save stored the expected YAML. Home Assistant shows no
helper text for an object selector, so the rule of each list is in its label. The card
picker finds the card with a live preview; the German dialog is in German. Not yet tried:
the object selector on HA 2024.11, where it may fall back to a YAML field (phase 9).

### Phase 6: done 2026-12-20

49 keys in `en` and `de`; the lint passes. The German follows Home Assistant's German
("Schaltfläche", "Entität", "Symbol", "reinigt"). No user-visible string in the templates.
The editor's config errors now use the page's language, like the card's.

### Phase 7: done 2026-12-20

257 tests in 13 files; coverage 99.4 % statements, 97.5 % branches, 99.3 % functions,
100 % lines; `npm run check` passes (types, ESLint strict, Prettier, translation lint,
coverage gate, build). CI can only be seen passing after a first push.

### Phase 8: done 2026-12-20

README for users, `AGENTS.md`, `CHANGELOG.md`, `SECURITY.md`, issue forms; the release and
pages workflows for `square-button-card.js`. The public demo (`site/`) is built by
`npm run build:site` from the same cases as the preview page; checked in light and dark, at
desktop and phone width, and the slider works there. Screenshots in `docs/images` are taken
from that page and from the test Home Assistant's edit dialog.

### Minimum Home Assistant version: settled 2026-12-20

Tried on temporary instances next to the test Home Assistant, with the same dashboard and
real mouse and keyboard input.

- 2024.11.3: every card renders in light and dark, tap, Enter, input button, hold, slider
  and sections sizing work. The editor shows the four lists as YAML fields; the first
  character typed makes an invalid entry, and Home Assistant swaps the whole form for YAML.
  Pasting a whole entry works. The fixture's template light needs the legacy format there.
- 2025.7.4: the object selector has `fields` and `multiple` (frontend #25843), but not the
  fix "object selector not displayed" (#26007) or the stability fixes (#26301, #26302). The
  card did not load through `extra_module_url` there; not followed up.
- 2025.8.0: all of the above pass, and the lists are forms. The repository's configuration
  works unchanged.

The owner raised the minimum to 2025.8 (`hacs.json`, README) instead of adding a fallback.

### Media players, cameras and the icon style: 2026-12-21

Asked by the owner: a media player shows its cover art while it plays, a tap plays or
pauses, a hold opens its details; a camera shows its stream while it plays, else its still
image, and a tap opens its details; a style "Active icon when on" that does not invert the
card. Decided while building, to be confirmed by the owner:

1. **A camera "plays"** while its state is `streaming` or `recording`. Many cameras stay
   `idle`; they show their still image, fetched again every 10 seconds, as Home Assistant's
   own picture cards do.
2. **The live picture is Motion JPEG**, from `/api/camera_proxy_stream/`, which Home
   Assistant offers for every camera and an `<img>` shows. Home Assistant's
   `ha-camera-stream` (HLS, WebRTC) is an internal element and would break the rule of
   section 3; an HLS library would be a second runtime dependency. The image loses its
   address when the card leaves the page, which ends the stream.
3. **A tap plays or pauses** only a media player that supports PAUSE or PLAY; any other
   opens the details, as before. A hold opens the details of every media player.
4. **`playing` counts as on**, so a player without cover art still shows that it plays.
5. **`show_picture`** (default on, media players and cameras only) keeps the icon, so an
   existing media player card can stay as it was.
6. **The style is `variant: icon`.** The icon takes the accent; the lamp of a two-tone icon
   takes the text colour, as the card behind it is not inverted.

Tried on the test Home Assistant with real mouse input, light and dark: cover art on two
players, the icon on a paused player and on one with `show_picture: false`, a player that
can neither play nor pause, a streaming camera with frames arriving, an idle camera's still
image, tap pausing and playing again, hold and camera tap opening the details, the icon
style on and off.

### Cover art when a player pauses or stops: 2026-12-21

The owner found a stopped Music Assistant player's card in 0.4.0 hard to recognise: without
its cover art it was one more grey media player icon. Decided with the owner: a media
player keeps its cover art in every state but unavailable and unknown, in grey (grayscale,
dimmed) while it does not play. A player without a picture still shows its icon. A camera's
still image stays in colour. Tried on the test Home Assistant, light and dark: the Walkman
paused through `media_pause`, and `idle` with its media attributes kept as Music Assistant
reports a stop; both grey, and in colour again after `media_play`.

### Blank space: 2026-12-21

Asked by the owner: a card without an entity that only takes the room of a square, for gaps
in a grid. Decided while building:

1. **An explicit option, `blank: true`**, not a card that becomes blank because nothing is
   set: a card without entity, name and icon stays what it was (the fallback icon). While it
   is blank, every other option is ignored and kept, and the form shows only its switch.
2. **Nothing is drawn**: no `ha-card`, no button, `aria-hidden`. While Home Assistant shows
   the card with `preview` (edit mode, the editor), a dashed outline in `--divider-color`
   marks it.
3. **A number of rows was not filled.** The host had no height, so the card's `height: 100%`
   had nothing to refer to, and a card with rows grew to its content: a blank one collapsed
   to nothing, a normal one at `rows: 1` reached into the next section. The host now takes
   its cell's height when `fixed-rows` is set.

Tried on the test Home Assistant, light and dark: blank cards between cards in a sections
grid at 3 columns, and one at 6 columns and 1 row, in view and edit mode (on the UI-managed
"UI test" dashboard, whose config was restored afterwards); every blank card the size of
its neighbours, outlined only in edit mode. "Two rows" at 4 columns is 120 px high, as Home
Assistant's button card next to it.
