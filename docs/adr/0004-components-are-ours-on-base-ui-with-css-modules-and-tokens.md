# 0004. Components are ours, on Base UI, with CSS Modules and design tokens

- Status: superseded by [0012](0012-components-come-from-shadcn-ui-on-tailwind-and-live-in-our-repository.md)
- Date: 2026-12-27
- Implemented in: [#1](https://github.com/NikitaSomik/ts-workspace-web/pull/1)

## Context

The look is chosen and written down as tokens for a light and a dark theme. Dialogs, menus
and selects are hard to make right for a keyboard and a screen reader.

## Decision

- Base UI gives behaviour without styles: dialog, menu, select, tooltip.
  *Changed on 2026-12-27, in #7:* a choice among plain words is the browser's own `select`.
  Base UI's puts focusable elements hidden from screen readers around its open list, which axe
  reports. Revisit when an option has to show more than words.
- Components are styled with CSS Modules and read colours, spacing and sizes only from CSS
  variables. A raw colour outside `src/styles/tokens.css` fails the lint.
- A token holds both themes in one place, as `light-dark(…)`; the page's `color-scheme`
  chooses.
- The theme is the device's until the user chooses one in the profile menu. The choice is
  kept in the browser.
- Inter is served from our origin.

## Alternatives considered

- **shadcn/ui with Tailwind.** The fastest start, and it also builds on Base UI by default
  since July 2026. It brings its own look, which we would then undo.
- **Radix.** Still supported and similar in scope. Base UI is where new shadcn projects
  start.
- **MUI or Mantine.** Complete, and recognisable at a glance.

## Consequences

- We write about ten components ourselves.
- Two themes double what is checked by eye and by the accessibility tests.
