---
name: design-screen
description: The visual rules of ts-workspace-web - radius, spacing, type, colour, hierarchy and the states of a control and a screen, in the tokens the project has. Use before markup or classes of a screen or a component are written or changed. When the screen is built, check-screen looks at it.
---

# Design a screen

What the product is: a tool a team works in all day. Dense, quiet, quick to scan. A screen looks
like its neighbours; one that needs a look of its own is brought to Nikita first.

Before a class is written, open the nearest existing screen and `src/ui/`. What is there is used:
`PageTitle`, `ListGroup`, `Panel`, `PageState`, `Message`, `Notice`, `NotAnswering`, `Question`,
`Form` and the fields. The look itself, shadcn/ui's style Rhea, is decided in
[0012](../../../docs/adr/0012-components-come-from-shadcn-ui-on-tailwind-and-live-in-our-repository.md);
the values are in `src/styles/tokens.css` and `src/styles/global.css`. Where this file and the
code differ, the code holds and this file is corrected.

## Radius

| What | Class |
| --- | --- |
| A card, a dialog | 24 px, from `Card` and `AlertDialog`; not set by hand |
| A button, a field, a badge, a message, a menu, a block inside a panel | `rounded-2xl` (18 px) |
| A row inside a menu or the side navigation | `rounded-xl` (14 px) |
| A small mark: the workspace's initial, a label over a video | `rounded-lg` (10 px) |
| A person's avatar, a dot | `rounded-full`, and nothing else |

- The same kind of thing has the same radius on every screen.
- A filled row that follows the edge of its box a few pixels away: inner radius = outer radius −
  the gap. A menu is 18 px with 4 px of padding, so its rows are 14 px. A button or a message
  further inside a card keeps the radius of the table.
- A button 32 px high is fully round at 18 px. That is the style, not a reason for `rounded-full`.

## Spacing

Steps: 4, 8, 12, 16, 20, 24, 48 px (`1`, `2`, `3`, `4`, `5`, `6`, `12`). `1.5` (6 px) is for an
icon and its word in a button or a badge, and for the height of a row. No other values and none
in brackets; a stray `gap-3.5` or `py-7` in an older screen is not a model.

| Where | Class |
| --- | --- |
| The page's side edges | `px-5` |
| The page's top; from its title to the content | `pt-6`; `pb-4` or `gap-4` |
| Inside a list's header and rows | `px-4`; a row is at least `min-h-12` |
| Between the parts of a panel, the fields of a form | `gap-4` |
| Between buttons, a label and its field, an icon and its text | `gap-2` |
| Between the columns of a row | `gap-3` |

The gap inside a group is smaller than the gap around it. Text never touches an edge: at least
`px-2` in a control and `px-4` in a card.

## Type and hierarchy

- The page's title `text-2xl font-semibold`, a panel's `text-xl font-semibold`, both from
  `PageTitle` and `PanelTitle`. A section's heading is `font-semibold` at the body's size. The
  body is 14 px. `text-xs` is for badges and the phone's navigation.
- Semibold marks headings and the item that is open. Not values, not whole sentences;
  an overdue date is the one exception.
- What supports is `text-muted-foreground`, never opacity or a smaller size.
- One `default` button for the main action of a page, a panel or a dialog. The others are
  `outline`, `secondary` or `ghost`.
- Numbers, dates and durations of a list stand in one column, `text-right`; where digits are
  compared down the column, `tabular-nums`.
- Columns line up down the whole list: the grid is set on the row, the same for each row.
- What belongs to something is indented under it, and has a heading in the right order.

## Colour and decoration

- Only the tokens. `primary` for the main action, the focus, what is checked, the workspace's mark
  and who is speaking; `destructive` for what loses something, a refused field, an overdue date
  and the sign of a recording; `status-*` for a task's status alone;
  `mark` for words in a meeting that led to a task, with the link to it beside them.
- State is never colour alone: a word stands beside it, with an icon where there is one.
- Both themes: every surface has its `-foreground`. Quiet text is at least 4.5:1, the edge of a
  field 3:1 (`border-control`). A new pair of colours is measured in both.
- No gradients, glows or coloured circles behind icons.
- A card does not hold a card: inside one, `border-t` separates and `bg-muted` sets apart. One
  way at a time, not a border and a fill and a shadow.
- Shadows come with the components: `shadow-sm` on a card, `shadow-lg` and `shadow-xl` on what
  floats over the page. None are added.
- Icons are lucide's, 16 px (`size-4`). A button with an icon alone has an `aria-label`. A task's
  status is always `StatusIcon`.

## States

A control, each looked at in both themes:

| State | How |
| --- | --- |
| Hover | A change of fill (`hover:bg-muted`, a row `hover:bg-muted/50`); the words keep their contrast. Nothing appears only on hover |
| Focus | The one outline of `global.css`, 2 px of `ring`. `outline-none` only on a heading or a region the script focuses, or where the row draws the outline for its link. A menu's row is marked by its fill, `focus:bg-accent`. `Checkbox` still has shadcn/ui's own ring: not a model |
| Current: the page in the navigation, the open task | `bg-accent` and `font-semibold`, with `aria-current` |
| Expanded: a button whose menu is open | The fill its variant has for `aria-expanded`; the weight stays |
| Disabled | The `disabled` of `Button`: half as strong, keeps the focus. Why it is disabled is said, or the control is not shown |
| Sending | The buttons are disabled, so it cannot be sent twice; the fields are read-only |
| Refused | `aria-invalid`, a red border and the reason under the field |

Under a finger a control is 44 px high, `pointer-coarse:h-11`. The fields have it, and `Button`
only in the sizes `default` and `icon`, so a screen uses those two.

A screen:

| State | How |
| --- | --- |
| Loading | `Loading…` in an `output`, in the place of the content; the title is there already, unless it comes with the answer |
| Empty | `PageState`: what is not here and, if the user may, what to do first. No picture |
| Nothing found | Says so and offers to clear the filters |
| Refused | The reason, in `Message`, where the user acted |
| Failed | `NotAnswering` with "Try again", in the place of the part that failed; the rest stays |

## Never

- Data, counts or features the contract does not have, not even as an example on the screen.
- A new token, radius, breakpoint or shadow without Nikita: show the screen that needs it.
- A copied component restyled for one screen. A variant, or a component in `src/ui/`.

Then `check-screen`.
