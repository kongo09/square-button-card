# Changelog

What changed in each release, newest first. The same text is on the
[releases page](https://github.com/kongo09/square-button-card/releases), where Home
Assistant shows it when it offers an update.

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
