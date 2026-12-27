/**
 * The page to return to after sign-in, as an address of ours without its origin. It comes from
 * the URL, so anyone can write it: whatever does not lead to a page of ours is refused.
 */
export function parseWayBack(address: unknown): string | undefined {
  if (typeof address !== 'string' || !URL.canParse(address, window.location.origin)) {
    return undefined;
  }
  const url = new URL(address, window.location.origin);
  const isOurs = url.origin === window.location.origin;
  const needsNoSession = /^\/(sign-in|register|forgot-password|reset-password)\/*$/i.test(
    url.pathname,
  );
  // "/a/..//evil.example" is ours, but its path alone would lead to another site.
  if (!isOurs || url.pathname.startsWith('//') || needsNoSession) {
    return undefined;
  }
  return url.pathname + url.search + url.hash;
}
