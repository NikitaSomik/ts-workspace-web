const NAME = 'sign-out';

/** Tells the other tabs of this browser that the user has signed out. */
export function announceSignOut(): void {
  const channel = new BroadcastChannel(NAME);
  channel.postMessage(null);
  channel.close();
}

/** Calls back when another tab signs out, until the returned function is called. */
export function onSignOutElsewhere(callback: () => void): () => void {
  const channel = new BroadcastChannel(NAME);
  channel.addEventListener('message', callback);
  return () => {
    channel.close();
  };
}
