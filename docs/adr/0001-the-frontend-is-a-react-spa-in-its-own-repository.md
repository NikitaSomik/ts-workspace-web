# 0001. The frontend is a React SPA in its own repository, served from the platform's origin

- Status: proposed
- Date: YYYY-MM-DD
- Implemented in: —

## Context

The platform has three services behind one nginx and no user interface. Every screen is
behind a sign-in, so there is nothing for a search engine to index. The session lives in
HttpOnly, `SameSite=Strict` cookies
([0004](https://github.com/NikitaSomik/php-workspace-service/blob/main/docs/adr/0004-access-token-in-httponly-cookie.md)), which only reach the platform's own
site.

## Decision

- React and TypeScript, built by Vite into static files, in the repository
  `ts-workspace-web`.
- The repository ships an image: nginx with the files. The monolith's nginx sends `/api`
  where it goes today and everything else to that image, as it does for Meet and Transcript.
- `index.html` is never cached, and neither is `theme.js`, whose name has no hash. Files with
  a hash in their name are cached for a year. An unknown path answers `index.html`; a missing
  asset answers `404`.
- A Content-Security-Policy allows scripts from our origin only, and connections to our
  origin and LiveKit. No inline scripts: the one that sets the theme before the first paint
  is a file.
- In development, Vite proxies `/api` to the local stack.

The repository, the application and the proxy are built. The image, its caching rules and the
Content-Security-Policy come before the first launch; until then the record is proposed.

## Alternatives considered

- **Next.js or React Router with server rendering.** Faster first paint and indexable pages,
  at the cost of a Node server that would have to carry the user's cookies. Nothing here is
  indexed.
- **Twig templates in the monolith.** No second repository, but the meeting room and the
  transcript need a client application anyway.
- **A folder in the monolith's repository.** One pull request could change both sides, but
  every frontend change would run PHP's checks.

## Consequences

- A change of the API and of its screen are two pull requests; the API goes first and only
  adds.
- Returning from Stripe works with strict cookies: the page is static, and the requests it
  then makes are same-site.
- Revisit when a public page needs to be indexed, such as a landing page.
