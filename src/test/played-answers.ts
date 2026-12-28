import { HttpResponse } from 'msw';
import type { components } from '../api/generated/monolith';

type WorkspaceResource = components['schemas']['WorkspaceResource'];

const jsonapi = { version: '1.1' };

/** Whose session the played monolith keeps, and so whose changes its audit log records. */
export const MARTA = '7';

export const unavailable = () => new HttpResponse('<html>502 Bad Gateway</html>', { status: 502 });

export const managesWorkspace = (
  played: { workspaces: WorkspaceResource[] },
  workspaceId: unknown,
) =>
  played.workspaces.some(
    ({ id, attributes }) =>
      id === workspaceId && attributes.permissions.includes('manage_workspace'),
  );

export const refusal = (status: 403 | 404 | 409) =>
  HttpResponse.json({ jsonapi, errors: [{ status: String(status) }] }, { status });
