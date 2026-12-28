import { UNAVAILABLE, whenIn } from '../ui/words';

const MIN_PASSWORD_LENGTH = 8;

export const PASSWORD_RULE = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;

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
