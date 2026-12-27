---
name: run-web
description: Start ts-workspace-web beside the monolith and drive it in a browser, locally or in a Claude Code cloud session. Use to see a change working in the real app, for /run and /verify, and before the end-to-end tests.
---

# Run the web client

## The monolith first

It must answer on `http://localhost`: a request to `/api/v1/profile` gives `401`. When it does
not, follow the `run-workspace` skill of `php-workspace-service`, in its own directory. For the
answers this client was built on, use the commit in `contracts/monolith/COMMIT`.

## The app

```sh
make install
make dev
```

It is on `http://localhost:5173`. The end-to-end tests build and serve their own copy on port
4173. Vite refuses a second preview of the project: stop yours before `make e2e`.

A user: `e2e/user.ts` names one, and `make e2e` registers them on its first run. Letters are in
Mailpit, on `http://localhost:8025`; their links lead to `http://localhost`, so open the path
and the fragment on the app's address.

## In a browser

A Playwright script outside the repository, run with `node`: open the page, find elements by
role and label, take a screenshot, look at it.

In a cloud session the installed Chromium belongs to one version of Playwright. When the
repository's is newer, `make e2e` says "Executable doesn't exist". Then run the tests with a config outside the repository that imports
`playwright.config.ts` and adds `launchOptions: { executablePath: '/opt/pw-browsers/chromium' }`,
with `testDir` and the server's `cwd` as full paths. Say in the report that it was done.

## When it fails

- `429`, "Too many attempts": the monolith counts registrations and letters by the hour. In its
  directory: `docker compose exec app php bin/console cache:pool:clear cache.rate_limiter`.
- "Workspace isn't answering": the monolith is down, or `MONOLITH_URL` names another address.
