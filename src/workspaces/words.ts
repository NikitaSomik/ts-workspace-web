import type { Role } from './members';

export const ROLE_NAMES: Record<Role, string> = {
  owner: 'Owner',
  member: 'Member',
  viewer: 'Viewer',
};

export const NO_LONGER_MANAGES = 'You can no longer manage the members of this workspace.';
