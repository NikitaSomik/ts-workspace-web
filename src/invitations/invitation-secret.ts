const KEY = 'invitation';

/** The secret that the site's storage did not take, blocked or full: kept until a reload. */
let keptInMemory: string | undefined;

/**
 * The secret of the letter's link. Only this tab keeps it, so that signing in, registering and a
 * reload lead back to the invitation without the secret in an address or in the history.
 */
export const invitationSecret = {
  keep: (secret: string) => {
    try {
      sessionStorage.setItem(KEY, secret);
      keptInMemory = undefined;
    } catch {
      keptInMemory = secret;
    }
  },
  read: (): string | undefined => {
    if (keptInMemory !== undefined) {
      return keptInMemory;
    }
    try {
      return sessionStorage.getItem(KEY) ?? undefined;
    } catch {
      return undefined;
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
