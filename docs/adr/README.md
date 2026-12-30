# Architecture Decision Records

Each record captures one decision: the context that forced it, what was chosen, the
alternatives that lost and why, and what the choice costs.

The format is Michael Nygard's original ADR, extended with the "considered options" section
from [MADR](https://adr.github.io/madr/).

These are the decisions inside the web client. A decision that changes a service, or the
contract with it, is recorded in that service's repository, most of them in the
[monolith's](https://github.com/NikitaSomik/php-workspace-service/blob/main/docs/adr/README.md).

A decision that was later revised is not deleted. It is marked as superseded and links to
the record that replaced it, so the history of how the design got here stays readable. A
decision withdrawn without a replacement is marked as deprecated.

Dates come from git history, and every record links the pull request that implemented it.
New records follow [the template](template.md), one decision each, and are written or
updated in the same pull request as the code. "Alternatives considered" lists only the
options that were really weighed. A new record gets a row in the table below.

A later change to a fact of an accepted record, which leaves its decision standing, is a
dated note in place: *Extended on 2026-11-20, in #12: …*. A changed decision is a new record
that supersedes the old one.

Statuses:

- **proposed** — written down, not implemented yet
- **accepted** — in force, matches the code
- **deprecated** — withdrawn, nothing replaced it
- **superseded** — replaced by the linked record

| # | Decision | Status | Date |
|---|---|---|---|
| [0001](0001-the-frontend-is-a-react-spa-in-its-own-repository.md) | The frontend is a React SPA in its own repository, served from the platform's origin | proposed | YYYY-MM-DD |
| [0002](0002-api-types-are-generated-from-the-services-openapi-files.md) | API types are generated from the services' OpenAPI files | accepted | 2026-12-27 |
| [0003](0003-tanstack-query-holds-the-servers-answers-and-the-url-what-the-user-looks-at.md) | TanStack Query holds what the server said, the URL holds what the user looks at | accepted | 2026-12-27 |
| [0004](0004-components-are-ours-on-base-ui-with-css-modules-and-tokens.md) | Components are ours, on Base UI, with CSS Modules and design tokens | superseded by [0012](0012-components-come-from-shadcn-ui-on-tailwind-and-live-in-our-repository.md) | 2026-12-27 |
| [0005](0005-an-expired-session-is-refreshed-once-and-the-request-is-repeated.md) | An expired session is refreshed once, and the request is repeated | accepted | 2026-12-27 |
| [0006](0006-the-meeting-room-is-our-interface-on-livekits-client.md) | The meeting room is our interface on LiveKit's client, loaded on its own | accepted | 2026-12-29 |
| [0007](0007-tests-follow-the-users-path-and-accessibility-is-a-check.md) | Tests follow the user's path, and accessibility is a check in CI | accepted | 2026-12-27 |
| [0008](0008-typescript-7-checks-the-types-and-oxlint-checks-the-code.md) | TypeScript 7 checks the types and Oxlint checks the code | accepted | 2026-12-27 |
| [0009](0009-a-refused-field-is-explained-in-our-words-and-in-the-monoliths-for-the-rest.md) | A refused field is explained in our words, and in the monolith's for the rest | accepted | 2026-12-27 |
| [0010](0010-the-first-page-opens-the-only-workspace-or-lists-them.md) | The first page opens the only workspace, or lists them | accepted | 2026-12-27 |
| [0011](0011-a-form-asks-before-it-is-lost-and-a-refused-change-shows-the-task-as-it-is.md) | A form asks before it is lost, and a refused change shows the task as it is | accepted | 2026-12-27 |
| [0012](0012-components-come-from-shadcn-ui-on-tailwind-and-live-in-our-repository.md) | Components come from shadcn/ui on Tailwind, and live in our repository | accepted | 2026-12-27 |
| [0013](0013-a-task-is-deleted-after-a-question-and-one-already-gone-counts-as-deleted.md) | A task is deleted after a question, and one already gone counts as deleted | accepted | 2026-12-27 |
| [0014](0014-a-workspace-is-created-on-a-page-of-its-own-from-the-workspace-menu.md) | A workspace is created on a page of its own, from the workspace menu | accepted | 2026-12-27 |
| [0015](0015-a-tasks-history-tells-what-was-done-not-which-field-changed.md) | A task's history tells what was done, not which field changed | accepted | 2026-12-28 |
| [0016](0016-members-are-managed-on-one-page-and-a-role-that-takes-or-gives-much-is-asked-about.md) | Members are managed on one page, and a role that takes or gives much is asked about | accepted | 2026-12-28 |
| [0017](0017-invitations-are-kept-under-the-members-and-sent-from-a-panel-that-stays-open.md) | Invitations are kept under the members, and sent from a panel that stays open | accepted | 2026-12-28 |
| [0018](0018-the-secret-of-an-invitation-leaves-the-address-and-stays-in-the-tab.md) | The secret of an invitation leaves the address and stays in the tab | accepted | 2026-12-28 |
| [0019](0019-meetings-are-listed-by-whether-they-go-on-and-each-has-a-page.md) | Meetings are listed by whether they go on, and each has a page | accepted | 2026-12-29 |
| [0020](0020-one-screen-is-shown-at-a-time-and-without-sound.md) | One screen is shown at a time, and without sound | accepted | 2026-12-30 |
| [0021](0021-a-transcript-stands-on-its-meetings-page-and-shows-by-itself.md) | A transcript stands on its meeting's page and shows by itself | accepted | 2026-12-30 |
| [0022](0022-a-task-is-created-from-a-turn-of-the-transcript-beside-it.md) | A task is created from a turn of the transcript, beside it | accepted | 2026-12-30 |
| [0023](0023-a-task-quotes-the-words-it-came-from-and-leads-back-to-them.md) | A task quotes the words it came from and leads back to them | accepted | 2026-12-30 |
