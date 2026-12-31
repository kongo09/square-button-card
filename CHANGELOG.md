# Changelog

What changed in each release, newest first. The same text is on the
[releases page](https://github.com/kongo09/square-button-card/releases), where Home
Assistant shows it when it offers an update.

## Unreleased

- Added: `backdrop`, next to `picture` under `background`, puts a colour behind a picture
  with transparent parts, such as the preview of a 3D print. It takes every colour that
  `background: color` takes, or `auto`: the card then looks at the picture and picks a
  light backdrop for a dark one and a dark backdrop for a light one. Only the picture turns
  grey while the card is off, the backdrop does not. In the editor: **Backdrop** in the
  Background panel. Without it, nothing changes.
- Fixed: a `picture` from an `image` entity, such as the preview of a 3D print, is there as
  soon as it changes. The card could show the old one for up to five minutes.
- Added: `ring: { value: ..., color: grey }` draws a ring of your own, and the text in it,
  in one colour instead of the accent colour. In the editor: **Colour of the ring**.

## 0.10.1

- Fixed: a colour typed into the editor's colour list, such as `magenta`, no longer
  disappears. The card takes every colour CSS knows: its names, hex codes with 3, 4, 6 or
  8 digits, `rgb()` and `hsl()`. Home Assistant's own names come first, as on the tile
  card. Text that is no colour leaves the colour as it was.
- Fixed: on a card filled with colour, a timer's countdown ring and its minutes are black
  or white, whichever reads better, like a spool's ring and a ring of your own.

## 0.10.0

- Added: `background: { color: cyan }` takes Home Assistant's named colours, the ones the
  tile card offers, such as `primary`, `teal` or `deep-orange`. The card fills with the
  colour as the theme has it, and text and icon are black or white on it, whichever reads
  better. Hex codes and `[r, g, b]` work as before.
- Changed: in the editor, **A colour** is a list of those named colours instead of a colour
  picker. A hex code goes in YAML, and the list shows it as a colour of your own.

## 0.9.0

- Added: `icon_position: right` puts the icon at the top right instead of the top left,
  and with it the ring that can take its place, such as a timer's or a spool's. Label and
  name stay on the left. In the editor: **Icon position** under Display.
- Fixed: an option chosen in the editor, such as the style, goes to the end of the card's
  YAML instead of the top, before `type`.

## 0.8.0

- Added: `background` says what fills the card: `none`, a `picture` (an address, or one
  from Home Assistant such as another entity's picture), a `camera`'s live picture or still
  image on any card, or a `color`, fixed or from Home Assistant, such as a light's
  `rgb_color`. Left out, the card works as before: cover art, a camera's picture, a spool's
  colour.
- Added: the card editor has a **Background** panel and a **Ring** panel, and **Blink
  while all of these hold** among the conditions. A value from Home Assistant is an entity,
  empty for the card's own, and an attribute, which you pick from a list.
- Changed: **Picture over the whole card** is gone from the editor: set **What fills the
  card** to **Nothing** instead. `background: none` takes the place of
  `show_picture: false`, which keeps working.

## 0.7.0

- Changed: a sensor or a binary sensor shows its state above the name, such as "15.6 °C"
  or "Open". Not when the card shows the state already, with **Show the state instead of
  the name** or a `ring`, and not on a spool of filament. To switch it off, set **Label**
  to **Nothing** (`label: ""`) or give the card a label of its own.
- Changed: in the card editor, **Label** is one choice: what the card shows by itself (a
  light's brightness, a sensor's state, a person's name), the lights on in a group, your
  own text, or nothing. The text field shows when you choose your own text. **Line above
  the name** is gone; `info` in YAML works as before.

## 0.6.0

- Added: `name` and `label` can take a value from Home Assistant, such as
  `{ attribute: filament_name }` of the card's entity or `{ entity: sensor.x }`.
- Added: `ring` draws a ring in place of the icon from a value and a maximum, each a number
  or a value from Home Assistant: a battery, a tank, a spool from another integration.
- Added: `blink` makes the icon or the ring blink slowly while its conditions hold.
- These three are YAML only for now. A card whose name or label comes from Home Assistant
  opens in YAML in the card editor.

## 0.5.2

- Changed: the editor's help for **Picture over the whole card** names the Bambu Lab
  custom integration, which the filament cards need. The demo page and the README show
  filament cards.

## 0.5.1

- Added: the ring of the spool the printer feeds from now blinks slowly.

## 0.5.0

- Added: a slot of a Bambu Lab AMS, or its external spool, fills the card with the
  filament's colour and shows what is left as a ring, with the kind of filament and the
  colour's name. Text and ring are black or white, whichever stands out more.

## 0.4.6

- Changed: a card whose entity is unavailable still runs an action that does not act on
  that entity: another view, a link, the voice assistant, a script, or an action aimed at
  another entity, such as a switch that turns an unavailable camera on again. A toggle and
  an action aimed at the entity itself still wait until it is back. A greyed-out card and a
  missing entity are unchanged.

## 0.4.5

- Changed: on a card with conditions under `active`, those decide whether the cover art or
  the camera picture is in colour or grey. It used to follow only whether the player played
  or the camera streamed.

## 0.4.4

- Changed: a camera that neither streams nor records shows its still image greyed out, as
  a paused media player shows its cover art.
- Changed: an icon over a greyed-out picture is drawn in the text colour, without a shadow,
  so that it stands out in a light theme too.

## 0.4.3

- Fixed: an icon set with `icon` or `icons` shows over the picture of a media player or a
  camera, in white. It was hidden under the picture.

## 0.4.2

- Changed: the cover art of a paused or stopped media player is greyed out more strongly. It
  fades into the card's background instead of darkening, so it looks off in a light theme
  too.
- Changed: a card covered by a picture and without a name or label, such as one named with a
  space, shows the picture alone, without the shade at its foot.

## 0.4.1

- Added: **Blank space** (`blank: true`): a card that takes the room of a card and shows
  nothing, to leave a gap in a grid. While you edit the dashboard, a dashed outline shows
  where it is.
- Fixed: a card given a number of rows under **Layout** fills exactly that height. It used to
  grow with its content and could reach into the cards below.
- Changed: a media player that is paused or stopped keeps its cover art on the card, greyed
  out. It used to show its icon, which made the card hard to recognise.

## 0.4.0

- Added: a media player shows its cover art over the whole card while it plays. A tap plays
  or pauses it, a hold opens its details with every control.
- Added: a camera shows its live picture over the whole card while it streams or records,
  else its still image, fetched again every 10 seconds. A tap opens its details.
- Added: the option **Picture over the whole card** (`show_picture`) keeps the icon on a
  media player or camera when switched off.
- Added: the style **Active icon when on** (`variant: icon`): the card is not inverted, only
  the icon turns the accent colour when on.
- Changed: a tap on a media player used to open its details; it now plays or pauses. To keep
  the details, set the tap action to "More info". A media player that plays counts as on.
- Changed: the card picker suggests the card for media players and cameras.

## 0.3.1

- Fixed: an entry in a list of the visual editor that still lacks its state, icon or
  duration no longer replaces the whole form with YAML. The form stays, and the preview
  says what the entry needs.

## 0.3.0

- Changed: the card needs Home Assistant 2025.8 or later. On older versions the visual
  editor showed its lists as YAML fields, and typing into one switched the whole editor to
  YAML.
- Changed: the icon of a card that is off is grey, as on Home Assistant's tile card, also
  when a tap switches something. It used to be drawn in the text colour.
- Removed: the card no longer reads `layout_options`, the sections view's setting before
  Home Assistant 2024.11. A card with a number of rows only in `layout_options` now stays
  square; set the rows in the card's Layout tab to have it fill them again.

## 0.2.3

- Changed: icons sit a little further right, half of Material's margin in from where the
  text starts, so they are as far from the left edge as from the top.

## 0.2.2

- Changed: icons sit a little higher again, halfway between 0.2.0 and 0.2.1.

## 0.2.1

- Changed: every icon sits lower by the small margin Material icons keep around their
  drawing, so the icon's whole square starts as far from the top as the text from the
  left. An icon that draws beyond that margin, such as `mdi:motion-sensor`, no longer
  touches the top. On a small card the icon gets smaller instead of running into the text.

## 0.2.0

- New: `info` sets the line above a light's name: the brightness as before, how many
  lights of a light group are on ("3 of 12"), or nothing. A group's brightness is the
  average of its lights that are on and can be dimmed, which says little about a large
  group.
- New: in the card's settings, **On hold** offers the brightness slider (for a light that
  can be dimmed), the entity's details, a custom action, or nothing.
- Changed: a hold does nothing unless you set it, apart from the brightness slider of a
  light that can be dimmed. It used to open the details of every other entity. Set **On
  hold** to "Entity details" (`hold_action: {action: more-info}`) for that.
- Changed: when off, the icon says what a tap does. It is in the text colour when the card
  changes something, such as a light or a toggle, and grey when it only shows a state: a
  tap does nothing, or opens the details, another view or a link. Buttons, scenes and
  scripts are blue, as in Home Assistant; `--square-button-action-color` changes that blue.
  Before, a card that was off was always grey, and buttons were in the text colour.
- New: when a button, a scene or a script runs, its icon grows a little and settles back.
  It stays still for people who ask their device for less motion.
- Changed: a card whose entity is unavailable or missing fades, as a greyed-out card does.
  Before, only its icon turned a grey close to that of a card that is off.
- Fixed: on a touch screen the brightness slider closed again as soon as the finger that
  held the card lifted.
- Changed: on a phone the brightness slider fills the screen, as the old browser_mod
  popup did, with a Close button. On larger screens it stays a panel over the dashboard.
- Changed: the icon now starts where the text starts, and is as far from the top as from
  the left. Pictures of persons and the timer ring fill the same square as an icon,
  including the small margin around its drawing, so they keep their size.

## 0.1.1

- Changed: the card now looks like the button-card templates it replaces. The icon is
  larger, sits closer to the left edge and is centred in the top part; label and name sit
  where they did.
- Changed: a dimmable light that is off shows "0%" above its name, as the old card did.

## 0.1.0

The first release.

- A square button for lights, switches, helpers, buttons, scenes, scripts, persons and
  timers, inverted when on, with a red variant for alarm flags and a neutral one for
  scenes, scripts and links.
- Hold a dimmable light for a big brightness slider. Tap outside, swipe down or press
  Escape to close it.
- A running timer shows a ring that empties, with the minutes left in the middle.
- A person shows their picture, their name and where they are.
- Conditions for when the card is on (`active`) and when it is greyed out
  (`disabled_when`), icons by state (`icons`) and a spinning icon (`icon_spin`).
- Two-tone icons from the kongo09 icon pack, coloured by state.
- Every option in the visual editor; English and German.
