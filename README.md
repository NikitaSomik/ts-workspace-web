# ts-workspace-web

The web client of a team workspace platform: a React single-page app beside the Symfony
monolith [php-workspace-service](https://github.com/NikitaSomik/php-workspace-service), the
meetings service [go-meet-service](https://github.com/NikitaSomik/go-meet-service) and the
speech-to-text service
[py-transcript-service](https://github.com/NikitaSomik/py-transcript-service).

Like its neighbours, the project is about the decisions behind it: each one is written down
with the alternatives that lost and what the choice costs.

## Decisions

| Question | Answer | Record |
|---|---|---|
| What is it, and where is it served from? | A React SPA in its own repository, static files on the API's origin, so the session's strict cookies work and no CORS is needed | [0001](docs/adr/0001-the-frontend-is-a-react-spa-in-its-own-repository.md) |
| How does it know what the API answers? | Types generated from a copy of the services' OpenAPI files, kept with the commit they came from; CI generates them again and fails on a difference | [0002](docs/adr/0002-api-types-are-generated-from-the-services-openapi-files.md) |
| Where is the state? | Answers in TanStack Query, what the user looks at in the URL, nothing else global; a change is shown once the server accepted it | [0003](docs/adr/0003-tanstack-query-holds-the-servers-answers-and-the-url-what-the-user-looks-at.md) |
| What are the components? | shadcn/ui's on Base UI, copied into the repository and styled with Tailwind; colours only from the tokens; a light and a dark theme | [0012](docs/adr/0012-components-come-from-shadcn-ui-on-tailwind-and-live-in-our-repository.md) |
| What happens when the session expires? | On `401` one refresh and one repeat; when the refresh is refused, sign-in and back to the same page; when it only fails, the user stays signed in | [0005](docs/adr/0005-an-expired-session-is-refreshed-once-and-the-request-is-repeated.md) |
| What is a call built on? | Our interface on LiveKit's client, in a chunk of its own, behind one component that the tests replace | [0006](docs/adr/0006-the-meeting-room-is-our-interface-on-livekits-client.md) |
| How is it tested? | Screens with Vitest and MSW, the main path with Playwright against the real monolith, axe on every screen in both themes | [0007](docs/adr/0007-tests-follow-the-users-path-and-accessibility-is-a-check.md) |
| How is the code checked? | TypeScript 7 and Oxlint with type-aware rules, no `any` and no comment that switches a check off | [0008](docs/adr/0008-typescript-7-checks-the-types-and-oxlint-checks-the-code.md) |
| Who words a refused field? | We do for the common slips, checked before the request; the monolith for the rest, at the field it names | [0009](docs/adr/0009-a-refused-field-is-explained-in-our-words-and-in-the-monoliths-for-the-rest.md) |
| What opens first? | The tasks of the only workspace, or the list of workspaces when there are several | [0010](docs/adr/0010-the-first-page-opens-the-only-workspace-or-lists-them.md) |
| What if a change is refused, or a form is closed? | The refusal is explained and the task shown as it is now; a form with something typed asks first | [0011](docs/adr/0011-a-form-asks-before-it-is-lost-and-a-refused-change-shows-the-task-as-it-is.md) |
| How is a task deleted? | By an owner, after a question; one already gone counts as deleted | [0013](docs/adr/0013-a-task-is-deleted-after-a-question-and-one-already-gone-counts-as-deleted.md) |
| Where is a workspace created? | On a page of its own, from the workspace menu or the list | [0014](docs/adr/0014-a-workspace-is-created-on-a-page-of-its-own-from-the-workspace-menu.md) |
| What does a task's history show? | Who did what and when, the latest first, in words of actions rather than fields | [0015](docs/adr/0015-a-tasks-history-tells-what-was-done-not-which-field-changed.md) |
| How are members managed? | On one page: a role in the member's row, a question before a change that takes or gives much | [0016](docs/adr/0016-members-are-managed-on-one-page-and-a-role-that-takes-or-gives-much-is-asked-about.md) |
| How are people invited? | From a panel that stays open for the next person; the invitations stand under the members | [0017](docs/adr/0017-invitations-are-kept-under-the-members-and-sent-from-a-panel-that-stays-open.md) |
| How is an invitation answered? | On a page that needs no session; the link's secret leaves the address and stays in the tab | [0018](docs/adr/0018-the-secret-of-an-invitation-leaves-the-address-and-stays-in-the-tab.md) |
| How are meetings found? | Those going on first, then those that ended; each has a page, where the call opens | [0019](docs/adr/0019-meetings-are-listed-by-whether-they-go-on-and-each-has-a-page.md) |
| How is a screen shown in a call? | One at a time, by anyone in the call, as a picture without sound | [0020](docs/adr/0020-one-screen-is-shown-at-a-time-and-without-sound.md) |
| Where is a transcript read? | On its meeting's page, which asks for it until it is written; one's phrases in a row stand as one turn | [0021](docs/adr/0021-a-transcript-stands-on-its-meetings-page-and-shows-by-itself.md) |
| How does a meeting lead to tasks? | A task is created from what someone said, beside the transcript, where the words stay marked and lead to it | [0022](docs/adr/0022-a-task-is-created-from-a-turn-of-the-transcript-beside-it.md) |
| How does a task show where it came from? | It quotes the words from the transcript, and a link leads to them there | [0023](docs/adr/0023-a-task-quotes-the-words-it-came-from-and-leads-back-to-them.md) |

The words are in the [glossary](GLOSSARY.md).

## What is here now

Registration, signing in and out, a new password through a letter, the refresh of an expired
session, and the choice of a theme. Workspaces with a menu between them, from which a new one is
created, and their tasks: the list by status, a search, a filter by assignee; a task is created,
edited, given to someone and moved through its statuses, and an owner deletes it; its panel shows
who did what to it and when. The members of a workspace: an owner changes their roles and removes
them, invites people by email and looks after the invitations, and anyone but the only owner
leaves. Whoever is invited opens the link from the letter, signs in or registers, and joins or
declines. The meetings of a workspace: whoever may host them starts one, with a name and a recording
if they want, everyone sees those going on and those that ended, and who started one ends it.
Whoever joins sees themselves and chooses their devices first; in the call they see who is there,
speaks or is muted, and that the sound is recorded. After a recorded meeting its page shows who said
what and when, as soon as it is written, and a task is created from the words
beside them; the task quotes them and leads back.

## Quick start

Node 22.12 or later and [pnpm](https://pnpm.io); the monolith running on `http://localhost`,
as [its README](https://github.com/NikitaSomik/php-workspace-service#quick-start) says.

```sh
make install
make dev
```

For the meetings, [Meet](https://github.com/NikitaSomik/go-meet-service) runs beside
the monolith, behind the same address; without it the rest works and the meetings do not answer.

The app is on <http://localhost:5173>, and Vite sends `/api` to the monolith; `MONOLITH_URL`
names another address. The letters it sends are in
Mailpit, on <http://localhost:8025>; their links lead to `http://localhost`, so in development
the path and the fragment are opened on the app's own address.

## Checks

```sh
make verify-fast   # types, lint, format, unit and screen tests
make browser       # once: the browser of the end-to-end tests
make verify        # everything CI runs; needs the monolith and Meet
```

The monolith allows ten registrations an hour from an address, and `make e2e` makes one each
time. When it answers "Too many attempts", clear its counters, in the monolith's directory:

```sh
docker compose exec app php bin/console cache:pool:clear cache.rate_limiter
```

After a change of a service's API, `make contracts` copies the OpenAPI files of all three and
generates the types; `MONOLITH_REF`, `MEET_REF` and `TRANSCRIPT_REF` name a branch other than `main`.
