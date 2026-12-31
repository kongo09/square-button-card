# Square Button Card

A square button for [Home Assistant](https://www.home-assistant.io/) dashboards. One card for
lights, switches, helpers, buttons, scenes, scripts, persons, timers, media players,
cameras and the filament of a 3D printer: the icon at the top, a small label and the name
below it. When the thing is on, the card turns inverted, so a glance at the dashboard shows
what is on. A media player that plays shows its cover art, a camera its picture, and a
spool of filament from the [Bambu Lab custom integration](https://github.com/greghesp/ha-bambulab)
its colour and what is left.

![Thirty-nine cards in a light theme: lights on and off, a switch, toggles, alarm flags, timers running, paused and idle, two persons, a scene, a script, a push button, an app launcher, a navigation button, a fan, a greyed-out button, a vacuum, a light with only its icon coloured, a blank card that leaves a gap, a media player covered by its cover art, a camera covered by its picture, and four spools of filament in dark blue, grey, white and a two-colour gradient, each with a ring of what is left, a temperature sensor with its state above the name, a phone battery with a ring, a Spoolman spool in its colour, a light filled with its own colour, a camera picture on its switch, a picture greyed out while its toggle is off, a card in a colour of its own, and a light and a timer with the icon and the ring at the top right](https://raw.githubusercontent.com/kongo09/square-button-card/main/docs/images/states-light.png)

**[Try the live demo](https://kongo09.github.io/square-button-card/)** in your browser.
Nothing real is switched.

## What the card does

| You point it at | A tap | A press and hold | The card shows |
|---|---|---|---|
| A light that can be dimmed | Switches it on or off | Opens a big brightness slider | The brightness above the name |
| Any other light, a switch, a fan, an input boolean, a climate, a group, an automation | Switches it on or off | Nothing | The name |
| A button or an input button | Presses it | Nothing | The name |
| A scene or a script | Runs it | Nothing | The name |
| A person | Nothing | Nothing | Their picture, their name, and where they are ("Home", "Away" or the zone) |
| A timer | Opens the details | Nothing | While it runs: a ring that empties, with the minutes left in the middle |
| A media player | Plays or pauses; opens the details if it can do neither | Opens the details, with every control | Its cover art over the whole card, in grey while it is paused or stopped |
| A camera | Opens the details | Nothing | Its live picture over the whole card while it streams, else its still image in grey |
| A spool of filament of a 3D printer, from the Bambu Lab custom integration | Opens the details | Nothing | The filament's colour over the whole card, a ring with the percent left, its kind and its colour's name |
| A sensor or a binary sensor | Opens the details | Nothing | Its state above the name, such as "15.6 °C" or "Open" |
| Anything else, such as a vacuum | Opens the details | Nothing | The name |
| Nothing at all | What you set | What you set | Your name and icon, for a script or a link to another view |

Every one of these can be changed, see [Interactions](#interactions). Nothing pops up on a
hold unless you set it, apart from the brightness slider of a light that can be dimmed and
the details of a media player.

A card is **on** when its entity is on, at home, cleaning, playing, or a running timer. You
can decide that yourself, for example "on while the TV shows this source", see
[On, greyed out](#on-greyed-out).

When on, the card is drawn in the theme's text colour, and the icon, label and name turn the
accent colour. In a light theme the card goes dark; in a dark theme it goes light. With the
style **Active icon when on**, the card stays as it is and only the icon turns the accent
colour.

When off, the icon is grey, as on Home Assistant's tile card. A button, a scene or a script
is blue, as Home Assistant's buttons: it never looks "on", as nothing stays on.

When a button, a scene or a script runs, its icon grows a little and settles back, as
nothing else on the card changes. Like the spinning icons, this stops for people who ask
their device for less motion.

![The same cards in a dark theme](https://raw.githubusercontent.com/kongo09/square-button-card/main/docs/images/states-dark.png)

The card follows your theme, light or dark, and your language. English and German are
included.

### The brightness slider

Press and hold a light that can be dimmed. A slider opens above the dashboard; on a phone it
fills the screen. Drag it and let go: the light takes that brightness. All the way down
switches the light off. To close the slider, tap outside it or on **Close** on a phone,
swipe down, or press Escape.

![The brightness slider over the dashboard, at 60 percent](https://raw.githubusercontent.com/kongo09/square-button-card/main/docs/images/popup.png)

From the keyboard, the arrow keys change the brightness by 1 %, Page Up and Page Down by
10 %, Home and End go to off and full.

To get Home Assistant's own dialog instead, with colour and colour temperature, set **On
hold** to "Entity details".

### Cover art and camera pictures

While a media player plays, its cover art fills the whole card, and the name stays on top in
white over a shade. When it pauses or stops, the cover art stays, greyed out, so the card
still looks like the player it was. A player that has no picture, such as some radios, or
one that drops its picture when it stops, shows its icon.

A camera fills the card with its live picture while it streams or records. Otherwise it
shows its still image, greyed out like a paused player's cover art, and fetches it again
every 10 seconds. The card loads the picture only while it is on the screen: on another
view, the stream stops.

With conditions under `active`, those decide instead: the picture is in colour while they
all hold and grey otherwise, whether the player plays or the camera streams.

To show the picture alone, without the shade, give the card a space as its name. A name
or label of only spaces counts as none.

The picture takes the place of the entity's icon. An icon you set with `icon` or `icons` is
drawn over the picture, for example a play symbol while a camera does not stream. It is
white over a picture in colour, and in the text colour over one greyed out:

```yaml
type: custom:square-button-card
entity: camera.front_door
name: " "
icons:
  - icon: mdi:play
    state_not: streaming
```

The live picture is the Motion JPEG stream that Home Assistant offers for every camera. It
can be less smooth than the video in the camera's details, which a tap opens.

Some cameras become unavailable while a switch turns them off. A card whose entity is
unavailable still runs an action aimed at another entity, so the same card can turn the
camera on again:

```yaml
type: custom:square-button-card
entity: camera.workshop
name: " "
icons:
  - icon: mdi:play
    state_not: streaming
tap_action:
  action: perform-action
  perform_action: switch.toggle
  target:
    entity_id: switch.workshop_camera
hold_action:
  action: more-info
```

To keep the icon instead, set **What fills the card** to **Nothing** (`background: none`). A
camera's picture can also fill another card, such as the switch that turns the camera on,
see [Backgrounds](#backgrounds).

### Filament of a 3D printer

This works with the [Bambu Lab custom integration](https://github.com/greghesp/ha-bambulab),
which you install through HACS; Home Assistant itself has no integration for these printers.
Point the card at a slot of a Bambu Lab AMS, or at the external spool, as the integration
offers them, such as `sensor.workshop_ams_slot_1`. The card fills with the filament's colour and shows what is
left as a ring with the percent in the middle. Above the name it shows the kind of filament
without the brand, such as "PLA Matte", and as the name the colour's, such as "Dark Blue".
Your own `name` and `label` come first.

```yaml
type: custom:square-button-card
entity: sensor.workshop_ams_slot_1
```

Text, ring and icon are black or white, whichever stands out more against the filament's
colour. A filament of several colours fills the card with all of them; where neither black
nor white reads well on all of them, the text gets an outline in the other one. While the
AMS does not know what is left, the card shows the sensor's icon in place of the ring. An
empty slot is a card as for any sensor.

The spool the printer feeds from now, marked `active` or `in_extruder` by the integration,
has its ring blink slowly, or its icon when the ring is not there. With reduced motion set
in the system, it stays still; a screen reader hears "in use".

The card knows such a sensor by its attributes: a `color`, a `remain` and the id of a tray
or a filament. Set **What fills the card** to **Nothing** (`background: none`) for the usual
sensor card. Your own `name`, `label`, `ring`, `blink` and `background` come before what the
card takes from the spool, see [Texts and rings from Home Assistant](#texts-and-rings-from-home-assistant)
and [Backgrounds](#backgrounds).

### From the keyboard

Move to a card with Tab and press Enter or Space for a tap. A card that does nothing on any
gesture, such as a person, is not a button and is skipped.

## What you need

- Home Assistant 2025.8 or later. The card is developed on version 2026.12.
- Nothing else. The two-tone light icons in the pictures come from the
  [kongo09 icon pack](https://github.com/kongo09/hass-kongo09-icons), which you can install
  if you like them; see [Icons](#icons).

<!-- ha-marketplace:exclude-start -->

## Installation

### With the Marketplace

The Marketplace is part of Home Assistant from version 2026.11 on.

[![Open your Home Assistant instance and open a repository in the Marketplace.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=kongo09&repository=square-button-card&category=plugin)

1. Select the button above. It opens this card in the Marketplace of your own Home Assistant.
   If the Marketplace does not know the card yet, it offers to add it first: confirm that.
2. Install the card.
3. Reload the browser page, or close and reopen the Home Assistant app.

On an older Home Assistant with HACS, add `https://github.com/kongo09/square-button-card` as
a custom repository of the type "Dashboard", and install it from there.

### By hand

1. Download `square-button-card.js` from the
   [latest release](https://github.com/kongo09/square-button-card/releases/latest).
2. Copy the file into the folder `www` inside your Home Assistant configuration folder.
   Create the folder if it does not exist, then restart Home Assistant once.
3. In Home Assistant, go to **Settings** > **Dashboards**, open the menu with the three dots
   and select **Resources**.
4. Select **Add resource**, enter `/local/square-button-card.js`, choose **JavaScript
   module** and save.
5. Reload the browser page.

<!-- ha-marketplace:exclude-end -->

## Add the card to a dashboard

1. Open the dashboard, select the pencil to edit it, and select **Add card**.
2. Search for "Square Button". If you pick an entity under "By entity" first, the card is
   among the suggestions.
3. Choose the entity, and if you like a name and an icon. That is all most cards need.
4. Save.

In a sections view the card takes a quarter of the width and stays square. To make it
smaller, set it to 4 columns under **Layout**; it stays square. If you give it a number of
rows there, it fills that height instead.

![The card's settings in Home Assistant, with the Display and Background sections open, the background taken from the light's colour, and a preview of the card in that colour](https://raw.githubusercontent.com/kongo09/square-button-card/main/docs/images/editor.png)

Every option below can be set in this form, apart from those marked **YAML only**. For the
rest you never have to write YAML, but you can: the names in the tables are the YAML names.

## Options

### Basics

| Option | In the form | What it does | If you leave it empty |
|---|---|---|---|
| `entity` | Entity | What the card shows and switches. | A card without an entity: set its name, icon and tap action yourself. |
| `name` | Name | The name at the bottom: text, or a value from Home Assistant (YAML only), see [Texts and rings from Home Assistant](#texts-and-rings-from-home-assistant). | The entity's name |
| `icon` | Icon | The icon at the top. | The entity's icon |

### Display

| Option | In the form | What it does | If you leave it empty |
|---|---|---|---|
| `label` | Label: Your own text | The small line above the name: text, or a value from Home Assistant (YAML only). `label: ""` keeps it empty (Label: Nothing). | What `info` says, for a person their name, for a spool its kind of filament |
| `info` | Label | What the card puts in the label when you set none. Lights and sensors only. For a light, `brightness`: the brightness as Home Assistant reports it; `count`: how many lights of a light group are on, such as "3 of 12". For a sensor or a binary sensor, `state`: its state, such as "15.6 °C". `none`: nothing. A sensor's state stays out of the label while the card shows it already, with `show_state` or a `ring`; `info: state` shows it anyway. | `brightness` for a light, `state` for a sensor |
| `variant` | Style | `default`: inverted when on. `alarm`: red when on, for alarm flags. `neutral`: never inverted, for scenes, scripts and links. `icon`: never inverted, the icon turns the accent colour when on. | `default` |
| `icon_position` | Icon position | `left` or `right`: the top corner of the icon. The ring that can take its place, such as a timer's or a spool's, sits there too. Label and name stay on the left. | `left` |
| `show_state` | Show the state instead of the name | The name line shows the state, such as "Cleaning". | Off |
| `timer_ring` | Countdown ring | Timers only: the ring with the minutes left in place of the icon. Switch it off to keep the icon. | On |
| `background` | Background: What fills the card | `none`, a `picture`, a `camera` or a `color`, see [Backgrounds](#backgrounds). | What the entity brings: cover art, a camera's picture, a spool's colour, see [Cover art and camera pictures](#cover-art-and-camera-pictures) and [Filament of a 3D printer](#filament-of-a-3d-printer) |
| `show_picture` | YAML only | `false` is the same as `background: none`, which takes its place. | On |

### Interactions

| Option | In the form | What it does | If you leave it empty |
|---|---|---|---|
| `tap_action` | Tap behavior | What a tap does. | See [What the card does](#what-the-card-does) |
| `hold_action` | On hold | What a press and hold (half a second) does. | The brightness slider for a light that can be dimmed, the details for a media player, nothing for anything else |
| `double_tap_action` | Double tap behavior | What a double tap does. | Nothing |

These work like the same options of Home Assistant's own cards: you can switch, run any
action, open the details of this or another entity, go to another view, or ask before
acting. A tap acts at once unless a double tap action is set; then the card waits a quarter
of a second for the second tap. Without a hold action, a long press counts as a tap.

In the form, **On hold** offers four choices, each a hold action in YAML:

| Choice | YAML |
|---|---|
| Brightness slider, for a light that can be dimmed | `action: brightness-popup` |
| Entity details | `action: more-info` |
| Custom action: Home Assistant's action field shows | any other action |
| Nothing | `action: none` |

Every tap gives a short vibration on phones that support it.

#### A light group

For a light group, Home Assistant reports as brightness the average of its lights that can
be dimmed and are on. Lights that are off, or that only switch on and off, do not count: a
group of twelve with one lamp on at full brightness shows "100 %". `info: count` shows "1
of 12" instead.

The slider sets every light of the group to the same brightness, and so switches on the
ones that were off. "Entity details" on hold shows each light of the group instead.

```yaml
type: custom:square-button-card
entity: light.all_lights
info: count
hold_action:
  action: more-info
```

### On, greyed out

These are lists of conditions. A condition looks at the state of an entity, or at one of
its attributes, and holds when that is one of the values in **Is one of** (`state`), or
none of the values in **Is none of** (`state_not`). Leave the entity empty to mean the
card's own. All conditions of a list must hold.

| Option | In the form | What it does | If you leave it empty |
|---|---|---|---|
| `active` | On when all of these hold | When the card counts as on, and whether its picture is in colour. | On, at home, cleaning, playing, or a running timer |
| `disabled_when` | Greyed out when all of these hold | While all hold, the card is greyed out and a tap does nothing. Only "open the details" still works. | Never greyed out |

An app launcher that is on while the TV and the amplifier are both on the right source:

```yaml
type: custom:square-button-card
name: Streaming A
icon: mdi:television-play
tap_action:
  action: perform-action
  perform_action: script.start_streaming_a
active:
  - entity: media_player.tv
    attribute: source
    state: Streaming A
  - entity: media_player.amplifier
    attribute: source
    state: TV
```

A purifier mode button, greyed out while the purifier is off:

```yaml
type: custom:square-button-card
entity: humidifier.bedroom_purifier
name: Mode
disabled_when:
  - entity: fan.bedroom_purifier
    state_not: "on"
```

Write `"on"` and `"off"` in quotes in YAML; without them YAML reads them as true and false.
The card compares texts, so a number such as a brightness of `255` matches `"255"`.

The option is called `disabled_when` and not `disabled` because Home Assistant hides every
card that has a `disabled` key.

### Icons

| Option | In the form | What it does |
|---|---|---|
| `icons` | Icons: the first entry that holds sets the icon | A list of an icon with conditions. The first entry whose conditions hold sets the icon; if none holds, `icon` counts. |
| `icon_spin` | Spinning icon: the first entry that holds sets the time per turn | A list of a time with conditions. The icon turns while an entry holds, one turn per that time: `2s`, `500ms` or a number of seconds. |
| `ring` | Ring: Ring in place of the icon | A ring in place of the icon, filled as far as a value is of a maximum, see [Texts and rings from Home Assistant](#texts-and-rings-from-home-assistant). |
| `blink` | Blink while all of these hold | A list of conditions. The icon, or the ring, blinks slowly while all of them hold. |

The colour of the icon follows the card, as [What the card does](#what-the-card-does)
describes: the accent colour when on, else grey, or blue for a button, a scene or a script.
A card whose entity is unavailable or missing fades, as a greyed-out card does.
Icons from the [kongo09 icon pack](https://github.com/kongo09/hass-kongo09-icons),
such as `kongo09:ceiling-light`, are drawn in two colours: the light in the accent colour,
the lamp in the card colour. Without the pack, those icons stay empty; every other icon
works as usual.

Spinning stops for people who ask their device for less motion.

A vacuum that shows "Stop" while it cleans, with its state as the name:

```yaml
type: custom:square-button-card
entity: vacuum.robo
show_state: true
icon: mdi:play
icons:
  - state: cleaning
    icon: mdi:stop
tap_action:
  action: perform-action
  perform_action: script.vacuum_start_or_stop
```

A fan whose icon spins faster at a higher speed:

```yaml
type: custom:square-button-card
entity: fan.living_room
icon: mdi:fan
icons:
  - attribute: preset_mode
    state: auto
    icon: mdi:fan-auto
icon_spin:
  - attribute: preset_mode
    state: speed_1
    duration: 6s
  - attribute: preset_mode
    state: speed_2
    duration: 2s
  - attribute: preset_mode
    state: [speed_3, turbo]
    duration: 0.5s
```

### Texts and rings from Home Assistant

A name, a label and a ring can take their values from Home Assistant instead of having
them written out:

| You write                                  | The value                                   |
| ------------------------------------------ | ------------------------------------------- |
| `{ attribute: filament_name }`             | That attribute of the card's entity         |
| `{ entity: sensor.outside_temperature }`   | The state of another entity                 |
| `{ entity: sensor.x, attribute: battery }` | That attribute of another entity            |

Home Assistant formats a text in your language and units, such as "15.6 °C". A value that
is not there leaves the line empty.

`ring` draws a ring in place of the icon, like the timer's, and keeps it still:

| Key     | What it does                                                                         | If you leave it empty |
| ------- | ------------------------------------------------------------------------------------ | --------------------- |
| `value` | How far the ring is filled: a number, or a value from Home Assistant.                | Required              |
| `max`   | The value of a full ring: a number, or a value from Home Assistant.                  | 100                   |
| `text`  | What the middle shows: `value`, `percent` of the maximum, or `none`.                 | `value`               |
| `color` | One colour for the ring and its text, as under [Backgrounds](#backgrounds).          | The accent colour     |

While the value or the maximum is not a number, the card shows its icon instead. Without a
`color`, the ring takes the accent colour, as the timer's does, and black or white on a
card filled with colour. A `color` of its own applies there too, so pick one that reads on
the background.

`blink` takes conditions, as `active` does: while all of them hold, the icon or the ring
fades slowly in and out. It stays still for people who ask their device for less motion.

A spool from [Spoolman](https://github.com/Donkie/Spoolman), whose attributes differ from
Bambu Lab's: its name and material, and what is left of its weight:

```yaml
type: custom:square-button-card
entity: sensor.spoolman_spool_3
name:
  attribute: filament_name
label:
  attribute: material
background:
  color:
    attribute: filament_color_hex
ring:
  value:
    attribute: remaining_weight
  max:
    attribute: initial_weight
  text: percent
```

A phone's battery, blinking while it charges:

```yaml
type: custom:square-button-card
entity: sensor.phone_battery
name: Phone
ring:
  value:
    entity: sensor.phone_battery
blink:
  - entity: binary_sensor.phone_charging
    state: "on"
```

In the visual editor, the **Ring** panel sets a ring: an entity, empty for the card's own,
and an attribute, empty for its state. **Full at, from an attribute** reads the same entity,
such as `initial_weight`. **Blink while all of these hold** is a list as `active` is. A ring
of a fixed number, one whose maximum comes from another entity, or one whose colour comes
from Home Assistant opens in YAML, as does a card whose name or label comes from Home
Assistant.

### Backgrounds

Left out, the entity brings its own background: a media player's cover art, a camera's
picture, a spool's colour. `background` says what fills the card instead:

| Under `background:` you write              | What fills the card                                              |
| ------------------------------------------ | ---------------------------------------------------------------- |
| `none`                                     | Nothing: the icon, as on any card                                |
| `picture: /local/hall.jpg`                 | A picture, from an address                                       |
| `picture: { entity: image.doorbell }`      | The picture of another entity, its `entity_picture`              |
| `picture: { attribute: entity_picture }`   | A picture whose address is in an attribute                       |
| `picture: …` and `backdrop: auto`          | A picture with a colour behind its transparent parts             |
| `camera: camera.porch`                     | A camera's live picture while it streams, else its still image   |
| `color: cyan`                              | One of Home Assistant's named colours, as your theme has it      |
| `color: magenta`                           | Another colour: a CSS name, `"#1E88E5"`, `rgb()` or `hsl()`      |
| `color: [30, 136, 229]`                    | A colour as `[r, g, b]`                                          |
| `color: ["#FFFFFF", "#F4EE2A"]`            | Several colours side by side                                     |
| `color: { attribute: rgb_color }`          | A colour from Home Assistant, here a light's own                 |

A picture shows how the card stands: it is in colour while the card is on and grey while
it is off. That holds for a card that switches something, such as a light or a switch, and
for a media player. A camera's still image is grey while the camera does not stream. With
conditions under `active`, those decide. On a sensor, a picture stays in colour. The name
and label are white over a shade, as on cover art.

The named colours are the ones the tile card offers: `primary`, `accent`, `red`, `pink`,
`purple`, `deep-purple`, `indigo`, `blue`, `light-blue`, `cyan`, `teal`, `green`,
`light-green`, `lime`, `yellow`, `amber`, `orange`, `deep-orange`, `brown`, `light-grey`,
`grey`, `dark-grey`, `blue-grey`, `black` and `white`. A theme may change them, and the card
follows it. Where CSS knows a colour of the same name, such as `red`, Home Assistant's comes
first, as on the tile card.

A colour does not invert when the card is on: text, ring and icon are black or white,
whichever reads better, as on a spool. While there is no colour to read, such as the
`rgb_color` of a light that is off, the card looks as usual. While the card's entity is
unavailable, it shows that and no background.

A light in its own colour while it is on:

```yaml
type: custom:square-button-card
entity: light.living_room
background:
  color:
    attribute: rgb_color
```

The switch of a camera, with the camera's picture:

```yaml
type: custom:square-button-card
entity: switch.workshop_camera
name: Workshop
background:
  camera: camera.workshop
```

The picture of an `image` entity is loaded again as soon as Home Assistant reports that it
has changed.

A picture with transparent parts, such as the preview of a 3D print, has black behind it,
and a black print vanishes. `backdrop` puts another colour behind the picture:

```yaml
type: custom:square-button-card
entity: sensor.printer_task_name
label: ""
show_state: true
background:
  picture:
    entity: image.printer_cover_image
  backdrop: auto
```

| Under `backdrop:` you write                | What shows through the picture                                   |
| ------------------------------------------ | ---------------------------------------------------------------- |
| Nothing, no `backdrop`                     | Black, or the theme's card background while the picture is grey  |
| `auto`                                     | Light grey behind a dark picture, dark grey behind a light one   |
| `white`, `"#1E88E5"`, `[30, 136, 229]`     | That colour, in every form that `color` takes                    |
| `{ entity: input_text.print_color }`       | A colour from Home Assistant                                     |

For `auto`, the card looks at the picture each time its address changes and takes the
average brightness of what is not transparent. The browser allows that for pictures from
Home Assistant itself, such as those of `image` entities and files under `/local/`. For a
picture from another site it may not: the theme's card background is behind it then, and
the browser's log says so once. While the card is off, only the picture is grey; the
backdrop keeps its colour. A backdrop goes with a `picture`, not with a `camera`.

In the visual editor, the **Background** panel offers each of these: a named colour from
a list, or another one typed into its search, such as `magenta` or `#1E88E5`; a value from
Home Assistant as an entity, empty for the card's own, and an attribute. **Backdrop**
appears below a picture. Several colours side by side, and a backdrop whose colour comes
from Home Assistant, open in YAML.

### Diagnostics

| Option | In the form | What it does |
|---|---|---|
| `debug` | Show diagnostics on the card | Shows a block of text below the card: versions, the entity and its state, what the card concluded, each condition and whether it holds, and the three actions. Copy it into a bug report. It contains no passwords or tokens, but it does contain your entity names. |

### Blank space

| Option | In the form | What it does |
|---|---|---|
| `blank` | Blank space | The card takes the room of a card and shows nothing, to leave a gap in a grid. It is not a button, and screen readers skip it. While you edit the dashboard, a dashed outline shows where it is. |

A blank card is square, like the others, or as wide and high as you set it under
**Layout**. While it is blank, the form shows nothing else, and every other option is
ignored. Your other settings are kept: switch **Blank space** off and the card is back as it
was.

```yaml
type: custom:square-button-card
blank: true
```

### Colours

The card takes its colours from your theme. Two more variables can be set in a theme:

| Variable | What it colours | If it is not set |
|---|---|---|
| `--square-button-alarm-color` | The card with `variant: alarm` while on | The theme's error colour |
| `--square-button-action-color` | The icon of a button, a scene or a script | `--state-icon-color`, Home Assistant's blue for buttons |

The accent colour is `--mmp-accent-color` if your theme sets it, else `--accent-color`.

## More examples

A dimmable light with a two-tone icon:

```yaml
type: custom:square-button-card
entity: light.living_room_ceiling
name: Ceiling
icon: kongo09:ceiling-light
```

An alarm flag that is red when on, and opens the history of the motion sensor on a tap:

```yaml
type: custom:square-button-card
entity: input_boolean.hall_motion_alarm
name: Hall
variant: alarm
tap_action:
  action: more-info
  entity: binary_sensor.hall_motion
```

A scene:

```yaml
type: custom:square-button-card
entity: scene.evening
variant: neutral
```

A light that keeps the card light when on, with only the icon in the accent colour:

```yaml
type: custom:square-button-card
entity: light.hallway
variant: icon
```

A media player that shows its icon and not the cover art, and opens its details on a tap:

```yaml
type: custom:square-button-card
entity: media_player.kitchen_speaker
background: none
tap_action:
  action: more-info
```

A timer that starts on a tap. Without an action, a tap opens the timer's details.
`timer.start` also resumes a paused timer, and starts a running one again from the
beginning:

```yaml
type: custom:square-button-card
entity: timer.tea
tap_action:
  action: perform-action
  perform_action: timer.start
  target:
    entity_id: timer.tea
```

A link to another view:

```yaml
type: custom:square-button-card
name: Remote
icon: mdi:remote-tv
variant: neutral
tap_action:
  action: navigate
  navigation_path: /dashboard-home/remote
```

A climate that counts as on only while it heats or cools:

```yaml
type: custom:square-button-card
entity: climate.car
active:
  - state: heat_cool
```

## Known limits

- Only state conditions, all of which must hold. There is no "or" and no comparison of
  numbers; for those, a template sensor or helper in Home Assistant does the job.
- The timer ring uses the clock of your device. If that clock is wrong, the ring is off by
  as much.
- The brightness slider sets brightness only, not colour.
- A camera's live picture is Home Assistant's Motion JPEG stream, not the video of the
  camera's details.
- To hide the card in some situations, use the **Visibility** tab of Home Assistant's card
  editor; the card has no option of its own for that.

## Troubleshooting

**"Custom element doesn't exist: square-button-card"**
The card's file is not loaded. Reload the browser page; in the Home Assistant app, close
and reopen the app. If it stays, check under **Settings** > **Dashboards** > **Resources**
that the card is listed.

**After an update, the phone still shows the old card**
The Home Assistant app keeps its own copy of the dashboard's files, including the card and
the icon pack. A sign is a card that looks as before the update, or two-tone icons drawn in
one colour. In the app, go to **Settings** > **Companion app** > **Debugging** and choose
**Reset frontend cache**, then reopen the dashboard.

**The card says "Entity not found"**
The entity in the card's settings no longer exists, for example after it was renamed. Edit
the card and choose the entity again. If an entity in a condition is missing, the card still
shows, the condition does not hold, and the browser's console says which entity it is.

**The card has disappeared after I set it to greyed out**
The YAML has `disabled:` instead of `disabled_when:`. Home Assistant hides every card with
`disabled`. Rename the key.

**The icon is empty**
The icon is from the kongo09 icon pack, which is not installed. Install it, or choose
another icon.

**Nothing happens on tap**
A greyed-out card does nothing on a tap, on purpose: only its details open. A card whose
entity is unavailable runs only what does not act on that entity: its details, another
view, a link, or an action aimed at another entity or at none, such as a script. A toggle,
the brightness slider and an action aimed at the entity itself wait until it is back. A
person does nothing on a tap either. Otherwise, check that the entity can be switched from
its own page in Home Assistant.

**Still stuck?**
Switch on **Show diagnostics on the card**, select **Copy**, and paste the text into a
[new issue](https://github.com/kongo09/square-button-card/issues) together with what you
expected to see.

## Removal

1. Remove the cards from your dashboards: edit the dashboard, open a card's menu and select
   **Delete**. If you skip this, the dashboard shows an error where the card was.
2. Installed with the Marketplace or HACS: open the card there and uninstall it. That
   removes the file and the resource.
3. Installed by hand: delete the entry under **Settings** > **Dashboards** > **Resources**,
   then delete `square-button-card.js` from the `www` folder.

The card stores nothing else in Home Assistant.

## Quality

Home Assistant grades its built-in integrations on a
[quality scale](https://www.home-assistant.io/docs/quality_scale/). A dashboard card cannot
be graded on it, so this project applies the rules of the "Gold" level in the way that fits
a card:

| Quality scale theme | What this card does |
|---|---|
| Setup in the interface | Every option is in the visual editor: the condition and icon lists, the background and the ring included. Only a name, a label, a backdrop or a ring's colour from Home Assistant, a ring of a fixed number and several colours side by side need YAML. |
| Discovery | What a tap does, the label, the slider, the timer ring, the person layout, the cover art and the camera picture follow from the entity by themselves. The card is suggested for the kinds of entity it knows when you add a card. |
| Translations | All texts are in language files, English and German. States, names and zones use Home Assistant's own wording. More languages can be added. |
| Unavailable devices | Unavailable, unknown and missing entities are shown cleanly, with at most one message in the browser's log. |
| Repairs | A removed or renamed entity gives a clear "Entity not found" on the card; one in a condition is named in the console and the diagnostics. |
| Diagnostics | A switch shows a block of text on the card to copy into a bug report, without secrets. |
| Test coverage | More than 95% of the code is covered by automated tests, checked on every change. The card is also tested by hand in a real Home Assistant. |
| Accessibility | Every card that does something is a button for the keyboard and screen readers, with its on or off state. The slider works with the arrow keys. Spinning icons stop for people who ask for less motion. |
| Documentation | This page: every option, examples, limits, troubleshooting, installation and removal. |
| Not applicable to a card | Config entries, polling, reauthentication, firmware updates, creating devices and entities. |

## Development

The source is TypeScript with [Lit](https://lit.dev/). Development runs in a dev container
that brings a Home Assistant with test entities, so no real devices are needed.
[PLAN.md](PLAN.md) describes the setup and the decisions taken.

```sh
docker compose -f .devcontainer/docker-compose.yml up -d
# then, inside the dev container:
npm install
npm run check        # types, lint, tests with coverage, build
npm run ha:onboard   # once: prepares the test Home Assistant
npm run demo         # every state side by side, at http://127.0.0.1:5175/demo/
```

Translations live in `src/translations`. To add a language, copy `en.json` to a file named
after the language code and translate the texts; `npm run lint` checks that nothing is
missing.

If you work on a change with an AI coding agent, [AGENTS.md](AGENTS.md) tells it how the
project is set up and which rules a change has to follow. It is a useful summary for
people, too.

## Licence

[MIT](LICENSE).
