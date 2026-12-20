# Security

This card runs in your browser as part of your Home Assistant dashboard. It switches
lights, switches and helpers, presses buttons and starts scenes and scripts through Home
Assistant. A fault that makes it do so without the user meaning to, or while the card is
greyed out, is a security problem and is treated as one.

## Supported versions

The latest release gets fixes.

## Reporting a problem

Please do not open a public issue. Report it privately on GitHub: open the
[Security tab](https://github.com/kongo09/square-button-card/security) of this repository
and select **Report a vulnerability**. You get an answer within a week.

Please include the version of the card (shown in the browser's console and in the card's
diagnostics), your Home Assistant version, and the steps that show the problem.

## What the card does and does not do

- It talks only to your own Home Assistant, through the connection the dashboard already
  has. It loads nothing from other servers and sends nothing anywhere else.
- Every action except the brightness slider is run by Home Assistant itself, with its own
  confirmation dialogs. The slider calls `light.turn_on` or `light.turn_off` for the card's
  own light, nothing else.
- It stores nothing in the browser.
- The diagnostics text contains entity names and states, no passwords or tokens.
