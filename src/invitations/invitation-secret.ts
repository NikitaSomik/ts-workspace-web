const KEY = 'invitation';

/**
 * The secret of the letter's link. Only this tab keeps it, so that signing in, registering and a
 * reload lead back to the invitation without the secret in an address or in the history.
 */
export const invitationSecret = {
  keep: (secret: string) => {
    sessionStorage.setItem(KEY, secret);
  },
  read: () => sessionStorage.getItem(KEY) ?? undefined,
  forget: () => {
    sessionStorage.removeItem(KEY);
  },
};
