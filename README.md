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
| What are the components? | Ours, on Base UI, with CSS Modules; colours only from the tokens; a light and a dark theme | [0004](docs/adr/0004-components-are-ours-on-base-ui-with-css-modules-and-tokens.md) |
| What happens when the session expires? | On `401` one refresh and one repeat; when the refresh is refused, sign-in and back to the same page; when it only fails, the user stays signed in | [0005](docs/adr/0005-an-expired-session-is-refreshed-once-and-the-request-is-repeated.md) |
| How will meetings look? | Our interface on LiveKit's client, in a chunk of its own; not built yet | [0006](docs/adr/0006-the-meeting-room-is-our-interface-on-livekits-client.md) |
| How is it tested? | Screens with Vitest and MSW, the main path with Playwright against the real monolith, axe on every screen in both themes | [0007](docs/adr/0007-tests-follow-the-users-path-and-accessibility-is-a-check.md) |
| How is the code checked? | TypeScript 7 and Oxlint with type-aware rules, no `any` and no comment that switches a check off | [0008](docs/adr/0008-typescript-7-checks-the-types-and-oxlint-checks-the-code.md) |

The words are in the [glossary](GLOSSARY.md).

## What is here now

Signing in and out, the refresh of an expired session, and the choice of a theme. The page
behind the sign-in has no content yet: workspaces and tasks come next.

## Quick start

Node 22.12 or later and [pnpm](https://pnpm.io); the monolith running on `http://localhost`,
as [its README](https://github.com/NikitaSomik/php-workspace-service#quick-start) says.

```sh
make install
make dev
```

The app is on <http://localhost:5173>, and Vite sends `/api` to the monolith; `MONOLITH_URL`
names another address. There is no registration screen yet, so create a user with the API:

```sh
curl -X POST http://localhost/api/v1/auth/register -H 'Content-Type: application/json' \
  -d '{"name":"Marta Müller","email":"marta@example.com","password":"plum-anchor-violet-74"}'
```

## Checks

```sh
make verify-fast   # types, lint, format, unit and screen tests
make browser       # once: the browser of the end-to-end tests
make verify        # everything CI runs; needs the monolith
```

After a change of the monolith's API, `make contracts` copies its OpenAPI file and generates
the types; `MONOLITH_REF` names a branch other than `main`.
