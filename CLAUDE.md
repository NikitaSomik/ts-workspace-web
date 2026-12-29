# ts-workspace-web

The web client of the team workspace platform: a React single-page app beside the Symfony
monolith [php-workspace-service](https://github.com/NikitaSomik/php-workspace-service). The
point of the project is the decisions: each one is an ADR in `docs/adr/` (template and rules:
`docs/adr/README.md`), and the README links every rule to its ADR. Decisions that change a
service are recorded in its repository; decisions inside the client are recorded here.

## How we work

- Nikita sets the direction. Design and architecture are decided together, in discussion,
  before code; then the ADRs. Claude writes the code.
- Answer the question asked; do not jump to plans, pull requests or side topics.
- Open questions are settled before coding, not guessed. Where there is a choice, Claude
  lays out the options with their cost and recommends one. "Not needed now" is a valid
  answer when it names the signal that would make it needed.
- A change that involves decisions is built with the `implement` skill: an approved plan with
  its cases, one test and its code at a time (`tdd`), checks, reviews, report. A typo, a rename
  or a comment is made directly.
- A decision worth keeping gets an ADR: Context / Decision / Alternatives considered /
  Consequences, updated in the same pull request as the code.
- Everything in the repository is in English: code, comments, ADRs, commits, pull requests,
  and the words on the screens.
- One task, one branch from `main`, named `feature|fix|refactor|chore/<area>-<what>`;
  never commit to `main`, never rewrite a pushed branch. A generated name such as
  `claude/project-thread-4f7r99` is never used.
- Commit locally as the work goes; push or open a pull request only when Nikita says so;
  Nikita merges. A commit not yet pushed may be amended.
- Commits follow [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/):
  one line, `type(area): lowercase imperative summary`, no period, no body, no trailers.
  The type is one of `feat`, `fix`, `refactor`, `test`, `docs`, `ci`, `chore`. A pull
  request's title is its commit line. Author `Mykyta <nikitasomusev@gmail.com>` (Nikita),
  unsigned (`git -c commit.gpgsign=false commit`). The area is a folder of `src/` or `docs`,
  `ci`, `claude`.
- Pull requests are described with the `pr` skill: no Claude attribution or "Generated
  with" line; do not assign Nikita or request his review.

## Commands

Node and pnpm run on the host; `package.json` names pnpm's version and pnpm fetches it.
`make install` first. `make help` lists the targets.

- `make verify-fast`: everything that needs neither the network nor the monolith: generated
  types, format, TypeScript, Oxlint, Stylelint, unit and screen tests, no switched-off checks.
  The Stop hook runs it.
- `make verify`: everything CI runs, with the audit, the build and the end-to-end tests. The
  monolith must be running on `http://localhost` with Meet beside it (their `run-workspace` and
  `run-meet` skills start them). Work is done when this is green.
- `make fmt`: format the code.
- `make contracts`: copy the monolith's and Meet's OpenAPI files and generate the types.
- One test: `pnpm exec vitest run src/auth/signing-in.test.tsx -t 'leads back'`

The router ships skills written for the installed version. Read the one that fits before a
route, a search parameter, a loader, a guard or an error page is changed; they are in
`$(realpath node_modules/@tanstack/react-router)/`: `skills/compositions/router-query` for the
work with TanStack Query, and `../router-core/skills/router-core/<topic>` for `auth-and-guards`,
`data-loading`, `navigation`, `not-found-and-errors`, `search-params` and `type-safety`. Where
one differs from an ADR, the ADR holds.

## Done means

- `make verify` is green, and the report shows the commands and their output, not
  "tests pass".
- Every behaviour has an allowed case and a refused one, each with its test. A screen has
  tests for loading, empty, refused and failed.
- A failing check is fixed in the code. Checks are never loosened: no edits to their configs,
  no comment that disables a rule, no `@ts-expect-error`, no skipped test, no test
  expectation changed to fit the code unless the change of behaviour was agreed.
- A new or changed screen has been through the `check-screen` skill: in a browser, in both
  themes, at the widths and with the data that break it, and with the keyboard.
- Before a change is shown for a pull request it goes through `project-review`,
  `/code-review` and `/security-review`, run from this repository's directory, and each finding
  is fixed or answered. `project-review` gets `repo: <its path>`.

## Rules the code does not show at a glance

- The session is in HttpOnly cookies. Nothing about it is kept in browser storage; who is
  signed in is learnt from the profile. Every request goes through `src/api/client.ts`, which
  refreshes once on `401`; a refresh that fails without a `401` never signs the user out
  ([0005](docs/adr/0005-an-expired-session-is-refreshed-once-and-the-request-is-repeated.md)).
- An address that comes from the URL is parsed by `parseWayBack` before anyone is sent there.
- `src/api/generated/` and `src/routeTree.gen.ts` are generated, never edited. What the
  contract gets wrong is fixed in the service, not worked around here
  ([0002](docs/adr/0002-api-types-are-generated-from-the-services-openapi-files.md)).
- No screen reads `data.attributes`: one module per resource turns the document into the
  screens' type.
- Buttons follow what the server allows: a task's transition links and the member's
  permissions in the workspace, never a role or a copy of the lifecycle.
- What the user looks at is in the URL. No global store, no optimistic update
  ([0003](docs/adr/0003-tanstack-query-holds-the-servers-answers-and-the-url-what-the-user-looks-at.md)).

## Code

- The platform first (`URL`, `fetch`, CSS), then the libraries we have; a new dependency is
  agreed with Nikita before `pnpm add`, and pinned to an exact version.
- Layout: `src/routes/` wires a page to its address and holds no other logic; `src/<area>/`
  holds an area's screens, queries and requests; `src/components/ui/` holds shadcn/ui's
  components and `src/ui/` what we build from them, and neither knows an area;
  `src/api/` the client and the errors; `src/test/` what only tests import.
- No `any`, no cast that claims more than is known, no `!`
  ([0008](docs/adr/0008-typescript-7-checks-the-types-and-oxlint-checks-the-code.md)). A value
  from outside the API is parsed once, at the edge.
- An expected refusal is a value the caller must handle (`SignInOutcome`), read with an
  exhaustive `switch`; an error is thrown for what the screen has no words for.
- Meaning on the surface: a condition that decides behaviour is a plain `if`; a `boolean`
  parameter that changes behaviour becomes two functions or a union of names.
- A `useEffect` is only for something outside React, and it cleans up after itself.
- Styles are Tailwind classes, colours only the tokens of `src/styles/tokens.css`. A new
  component is looked for in shadcn/ui first and added with
  `pnpm dlx shadcn@4.24.1 add <name>`
  ([0012](docs/adr/0012-components-come-from-shadcn-ui-on-tailwind-and-live-in-our-repository.md)).
  What a value means is never shown by colour alone. Radius, spacing, hierarchy and the states
  of a control are in the `design-screen` skill, read before markup is written or changed.
- The words follow the design system: sentence case, a button says what it does, an error
  says what happened and what to do.
- A comment only for a reason the code cannot show; none that restate a name or a body.
- A name reads at its call site without opening the body, in the domain's words
  ([GLOSSARY.md](GLOSSARY.md)). Files are in kebab-case, components in PascalCase. No type
  suffix such as `Impl`, `Service`, `Manager` or `Helper`.
- Tests are named for the behaviour they pin and find elements as a user does, by role and
  label. The monolith is played by MSW with bodies of the generated types; our own modules are
  not mocked.
- Non-ASCII test data is Latin with diacritics (`Marta Müller`).

## Dead end

A dead end is a fact, not a mood: the same symptom reported again after its fix, the same
place edited a third time or an own change reverted, three failed attempts at one problem,
replies growing shorter and sharper, or "stop, meta-position" from Nikita. Sharpness means
the approach is wrong and information is being lost, not a reason to apologise. Stop editing,
say what is known and what was assumed, and agree on another approach.

## Rails

In `.claude/settings.json`:

- Deny rules keep the check configs, CI, the Makefile, `bin/` and `.claude/hooks/` unedited,
  and refuse commands that throw away work. `git push`, opening a pull request, `pnpm add` and
  `pnpm update` ask first.
- After each edit a hook formats the file with Prettier.
- Before Claude finishes, `.claude/hooks/verify-before-stop` runs `make verify-fast` when the
  branch changed something; while it fails, Claude keeps working.

The rails are changed by Nikita.
