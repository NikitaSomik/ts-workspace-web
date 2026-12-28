const KEY = 'invitation';

/** Where a browser that blocks the site's storage leaves the secret: until a reload. */
let keptInMemory: string | undefined;

/**
 * The secret of the letter's link. Only this tab keeps it, so that signing in, registering and a
 * reload lead back to the invitation without the secret in an address or in the history.
 */
export const invitationSecret = {
  keep: (secret: string) => {
    try {
      sessionStorage.setItem(KEY, secret);
    } catch {
      keptInMemory = secret;
    }
  },
  read: (): string | undefined => {
    try {
      return sessionStorage.getItem(KEY) ?? keptInMemory;
    } catch {
      return keptInMemory;
    }
  },
  /** Done with this one; a newer link may have been opened in the tab since. */
  forget: (secret: string) => {
    if (invitationSecret.read() !== secret) {
      return;
    }
    keptInMemory = undefined;
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      // Blocked storage has kept nothing.
    }
  },
};
