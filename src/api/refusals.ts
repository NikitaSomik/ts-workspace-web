import { UnexpectedAnswerError } from './errors';

export type ErrorDocument = {
  errors: { detail: string; source?: { pointer?: string } }[];
};

/** The reason of each field a 422 refuses, by the pointer it names. */
export function refusedFields<Field extends string>(
  document: ErrorDocument | undefined,
  response: Response,
  fields: readonly Field[],
): Partial<Record<Field, string>> {
  const reasons: Partial<Record<Field, string>> = {};
  for (const { detail, source } of document?.errors ?? []) {
    const field = fields.find((name) => source?.pointer === `/${name}`);
    if (field !== undefined) {
      reasons[field] ??= detail;
    }
  }
  if (Object.keys(reasons).length === 0) {
    throw new UnexpectedAnswerError(response);
  }
  return reasons;
}

/** How long a 429 asks to wait, when it says so. */
export function retryAfterMinutes(response: Response): number | undefined {
  const seconds = Number(response.headers.get('Retry-After'));
  return seconds > 0 ? Math.ceil(seconds / 60) : undefined;
}
