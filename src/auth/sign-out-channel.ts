export type SignOutChannel = {
  /** Tells the other tabs of this browser that the session is over. */
  announce: () => void;
  close: () => void;
};

/** One per tab: a channel does not hear itself, so the tab that signs out is not told. */
export function openSignOutChannel(onSignOutElsewhere: () => void): SignOutChannel {
  const channel = new BroadcastChannel('sign-out');
  channel.addEventListener('message', onSignOutElsewhere);
  return {
    announce: () => {
      channel.postMessage(null);
    },
    close: () => {
      channel.close();
    },
  };
}
