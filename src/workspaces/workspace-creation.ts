import { monolith } from '../api/client';
import { SignedOutError, UnexpectedAnswerError } from '../api/errors';
import { refusedFields } from '../api/refusals';
import { workspaceFrom, type Workspace } from './workspaces';

export type CreationOutcome =
  | { kind: 'created'; workspace: Workspace }
  | { kind: 'invalid'; reasons: { name?: string } }
  /** The plan of the user's team workspace allows no other. */
  | { kind: 'over-the-plan' };

const LONGEST_NAME = 100;

export async function createWorkspace(name: string): Promise<CreationOutcome> {
  const { data, error, response } = await monolith.POST('/api/v1/workspaces', {
    body: { name },
  });
  if (data !== undefined) {
    return { kind: 'created', workspace: workspaceFrom(data.data) };
  }
  switch (response.status) {
    case 401:
      throw new SignedOutError('Nobody is signed in');
    case 403:
      return { kind: 'over-the-plan' };
    case 422:
      return { kind: 'invalid', reasons: refusedFields(error, response, ['name']) };
    default:
      throw new UnexpectedAnswerError(response);
  }
}

export function whyNotName(name: string): string | undefined {
  if (name === '') {
    return 'Enter a name.';
  }
  // In characters as the monolith counts them, where an emoji is one.
  return Array.from(name).length > LONGEST_NAME
    ? `Use ${LONGEST_NAME} characters at most.`
    : undefined;
}
