# 0002. API types are generated from the services' OpenAPI files

- Status: accepted
- Date: 2026-12-27
- Implemented in: [#1](https://github.com/NikitaSomik/ts-workspace-web/pull/1)

## Context

Three services answer the frontend, each with its own `docs/openapi.json`: the monolith's is
OpenAPI 3.0, Meet's and Transcript's 3.1. Types written by hand drift from them silently.

## Decision

- `openapi-typescript` generates one file of types per service; `openapi-fetch` makes the
  requests with them.
- The OpenAPI files are copied into `contracts/`, each with the commit it came from.
  `make contracts` refreshes them. CI generates the types again and fails on a difference.
  The monolith's is here; Meet's and Transcript's come with the meeting screens.
  *Extended on 2026-12-29, in [#18](https://github.com/NikitaSomik/ts-workspace-web/pull/18):* Meet's is here too; Transcript's comes with the transcripts.
  *Extended on 2026-12-30, in [#22](https://github.com/NikitaSomik/ts-workspace-web/pull/22):* Transcript's is here too.
- One module per resource turns a JSON:API document into what screens use. No screen reads
  `data.attributes`.
- A task's buttons are drawn from the transition links in its answer, never from a copy of
  the lifecycle. The links follow the status only, so whether the user may act at all comes
  from their permissions in the workspace.
- The generator lives in its own folder, `tools/openapi-types`, with its own TypeScript 5.9,
  the version it declares as its peer. The application uses the version of
  [0008](0008-typescript-7-checks-the-types-and-oxlint-checks-the-code.md).

## Alternatives considered

- **Types written by hand.** No tooling, and no signal when a service changes.
- **A generated client with hooks (Orval, Hey API).** Less code to write, more generated code
  to read, and JSON:API would still need unwrapping.
- **Checking every answer at runtime with Zod.** Catches a service that breaks its own
  contract. The services pin their answers with tests, so the cost buys little.
- **One TypeScript for the generator and the application.** Simpler to install, but the
  generator would hold the whole application on version 5.
- **Reading the file from the monolith's `main` at each build.** Always fresh, but a build
  would depend on the network and could break with no change here.

## Consequences

- A change of the monolith's contract reaches this repository only when someone runs
  `make contracts`; the diff then shows it.
- A status the contract does not name, such as the `429` of a throttled sign-in, is missing
  from the types too, so the code reads `response.status`. It is fixed in the monolith.
- The generator's folder has its own lock file to keep updated.
