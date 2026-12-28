/** Over a form or a button whose request was not answered: pressing it again is the retry. */
export const UNAVAILABLE = 'Workspace isn’t answering. Try again.';

/** How long to wait before trying again, after "Try again". */
export function whenIn(minutes: number | undefined): string {
  if (minutes === undefined) {
    return 'later';
  }
  if (minutes === 1) {
    return 'in a minute';
  }
  if (minutes < 55) {
    return `in ${minutes} minutes`;
  }
  const hours = Math.round(minutes / 60);
  if (hours <= 1) {
    return 'in about an hour';
  }
  return hours < 48 ? `in about ${hours} hours` : `in ${Math.ceil(minutes / 1440)} days`;
}

const FULL_ADDRESS = /^\S+@\S+\.\S+$/;

/** Why the email cannot be sent yet; the rest is for the server to refuse. */
export function whyNotEmail(email: string): string | undefined {
  return FULL_ADDRESS.test(email) ? undefined : 'Enter a full address, like name@company.com.';
}
