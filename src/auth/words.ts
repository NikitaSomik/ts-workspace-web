const FULL_ADDRESS = /^\S+@\S+\.\S+$/;
const MIN_PASSWORD_LENGTH = 8;

export const UNAVAILABLE = 'Workspace isn’t answering. Try again.';
export const PASSWORD_RULE = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;

/** Why the email cannot be sent yet; the rest is for the server to refuse. */
export function whyNotEmail(email: string): string | undefined {
  return FULL_ADDRESS.test(email) ? undefined : 'Enter a full address, like name@company.com.';
}

export function whyNotNewPassword(password: string): string | undefined {
  return Array.from(password).length < MIN_PASSWORD_LENGTH ? PASSWORD_RULE : undefined;
}

export function tooManyAttempts(minutes: number | undefined): string {
  return `Too many attempts. Try again ${whenIn(minutes)}.`;
}

/** The words over a form whose request failed or was refused as a whole. */
export function whyNotDone(
  hasFailed: boolean,
  throttled: { minutes: number | undefined } | undefined,
): string | undefined {
  if (hasFailed) {
    return UNAVAILABLE;
  }
  return throttled && tooManyAttempts(throttled.minutes);
}

function whenIn(minutes: number | undefined): string {
  if (minutes === undefined) {
    return 'later';
  }
  if (minutes === 1) {
    return 'in a minute';
  }
  return minutes < 55 ? `in ${minutes} minutes` : 'in about an hour';
}
