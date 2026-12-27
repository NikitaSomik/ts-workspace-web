# 0012. Components come from shadcn/ui on Tailwind, and live in our repository

- Status: accepted
- Date: 2026-12-27
- Implemented in: [#9](https://github.com/NikitaSomik/ts-workspace-web/pull/9)

## Context

[0004](0004-components-are-ours-on-base-ui-with-css-modules-and-tokens.md) had us write the
components ourselves and turned shadcn/ui down for the look it brings. The screens worked, and
looked plain: buttons, fields and lists were the browser's with a border. A better look would
have been drawn component by component, and meetings, members and billing need more of them.

shadcn/ui builds on Base UI by default since July 2026, so the behaviour under our dialogs and
menus stays the same library.

## Decision

- Components come from shadcn/ui, in its style Rhea, compact and round, with an indigo
  primary colour. `pnpm dlx shadcn@4.24.1 add <name>` copies one into `src/components/ui/`, and
  from then on it is our code, under our checks.
- A copied component is changed where our checks or our rules need it, and otherwise left as it
  came, unused parts included, so that `shadcn add <name> --diff` shows what moved upstream.
  Changed so far:
  - the focus is our one outline, in place of a faint ring that a refused field hid;
  - a disabled button keeps the focus and takes no press;
  - a button's colour under the pointer keeps the contrast of its words;
  - a control is 44 px high under a finger;
  - a field has a border that can be seen, and a text area is as high as it is told and can be
    dragged higher;
  - a menu opens inside the page's landmarks and may hold links;
  - a label takes its `htmlFor` by name, a field has no `group` role, and `FieldError`, which our
    lint refuses and we do not use, is gone.
- `src/ui/` holds what we build from them: a field with its error, a form, a page's title.
- Styles are Tailwind classes at the element. There are no CSS Modules.
- Red marks what loses something: cancelling a task, leaving a form with something typed.
- Tokens have shadcn/ui's names and keep both themes in one place, as `light-dark(…)`.
  Tailwind's own palette is switched off, so `bg-red-500` makes no style, and Stylelint refuses
  a raw colour in CSS outside `src/styles/tokens.css`.
- The components are imported through `#components/*`, an entry of `imports` in
  `package.json`, which TypeScript, Vite and the shadcn command all read.
- Kept from 0004: the theme is the device's until the user chooses one; Inter is served from
  our origin; a choice among plain words is the browser's own `select`.

## Alternatives considered

- **Our own components with a better look.** No new dependency, and every new component is
  drawn, built and checked by us.
- **shadcn/ui's components with CSS Modules.** Each would be rewritten on arrival, and an
  update could not be compared.
- **The style Nova, or a black primary colour.** Drawn on our real screens beside Rhea with
  indigo; they looked closer to the default everyone knows.

## Consequences

- Six new packages: `cn`, `class-variance-authority` and `lucide-react` in the application,
  `tailwindcss` with its Vite plugin and `tw-animate-css` in the build.
- Nobody updates a copied component for us. A fix upstream is found with `--diff` and merged by
  hand.
- A class can still hold a colour in brackets, `bg-[#ffffff]`, and no check refuses it; the
  review does.
- shadcn/ui's contrast is checked by axe on every screen, and has needed a darker red, a darker
  grey for quiet text and another colour under the pointer.
