---
name: check-screen
description: Look at a new or changed screen of ts-workspace-web in a browser with the data and widths that break it, fix what breaks and report what was seen. Use before a change of a screen is reported as done, or when Nikita asks how a screen holds up.
argument-hint: "[the screen's address or component]"
---

# Check a screen

Which screen: $ARGUMENTS, or those the branch changed.

axe, the linters and the tests have passed already. This is for what they cannot see. A finding
is something seen in a screenshot or measured in the page, not guessed from the CSS.

Start the app with the `run-web` skill. Take screenshots with Playwright from a script outside
the repository.

## 1. The worst plausible data

List every value the screen shows and what the contract allows for it. Then fill the screen
with values a real user could have, mixed over the rows, through the API or the played
monolith, never by editing the markup:

- a person called `Aleksandra Wiśniewska-Kowalczyk`, one called `Jo`, one whose name
  starts with an emoji;
- `bartholomew.fitzgerald@northwind-industries-holdings.example.com`;
- a title of the greatest length the contract allows, one without spaces, one with `<b>`;
- counts of 0, 1 and 1284; a date in the past, today, next year;
- no items, one item, a full page and one more; every status at once.

Look for: text over its box, a button pushed off the row, a squeezed avatar, "1 members", an
empty line where an optional value was, two items that look the same once cut.

## 2. The widths

320 px, 390 px, both sides of every breakpoint in the screen's CSS (767 and 768), 1280 px and
1920 px. Load the page anew at each. Light and dark, at least once at a narrow and once at a
wide width. Then with the browser's text at 200%.

## 3. The keyboard

Without the mouse, from the page's heading to the end of the task: the order makes sense, the
focus is always visible, a dialog keeps it and gives it back, Escape closes what opened last. A
refused form leads to its first refused field. What the user typed is still there after an
error and after going back.

## 4. The words

A button says what it does, and the message after it uses the same word. An error says what
happened and what to do. An empty screen says what to do first.

## Fix and report

- Fix a cause where it lives, with the tokens and breakpoints there are. Never with
  `overflow: hidden` on the page, smaller text or a hidden control.
- What needs a new design (a table that should become cards) is left and brought to Nikita.
- What can come back gets a test: no sideways scroll at 320 px, the title, the focus.
- Report: what was looked at, what broke with a screenshot of before and after, what is left.
  When nothing broke, say so in one line.

The skill is on trial: when three screens in a row show nothing the tests had not, propose to
remove it.

Ideas from `break-ui` by [Emil Kowalski](https://github.com/emilkowalski/skills),
`viewport-audit` by [Jakub Krehel](https://github.com/jakubkrehel/skills) and Vercel's
[Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines).
