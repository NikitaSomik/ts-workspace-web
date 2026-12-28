import { queryOptions } from '@tanstack/react-query';
import { monolith } from '../api/client';
import { documentOf } from '../api/document-of';
import type { components } from '../api/generated/monolith';
import { askForWorkspacesAgain } from './workspaces';

export type Role = components['schemas']['WorkspaceRole'];

export type Member = {
  userId: string;
  /** Missing when the account is gone. */
  name: string | undefined;
  /** Shown to those who manage the workspace, and to everyone their own. */
  email: string | undefined;
  role: Role;
  joinedAt: Date;
  canWorkOnTasks: boolean;
};

export const SOMEONE_GONE = 'Someone who left';

export const nameOf = ({ name }: Member) => name ?? SOMEONE_GONE;

/** Missing while the members are not loaded, and for someone who is not one of them. */
export const memberName = (userId: string, members: Member[] | undefined): string | undefined =>
  members?.find((member) => member.userId === userId)?.name;

/** The monolith gives other members' roles, not their permissions. */
const worksOnTasks = (role: Role) => role !== 'viewer';

const inRole = (member: Member, role: Role): Member => ({
  ...member,
  role,
  canWorkOnTasks: worksOnTasks(role),
});

export const withRole = (members: Member[], userId: string, role: Role): Member[] =>
  members.map((member) => (member.userId === userId ? inRole(member, role) : member));

export const membersQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ['workspaces', workspaceId, 'members'],
    queryFn: async ({ client, signal }): Promise<Member[]> => {
      const answer = await monolith.GET('/api/v1/workspaces/{id}/members', {
        params: { path: { id: workspaceId } },
        signal,
      });
      if (answer.response.status === 404) {
        askForWorkspacesAgain(client);
      }
      const { data } = documentOf(answer);
      return data.map(({ attributes, relationships }) => ({
        userId: relationships.user.data.id,
        name: attributes.name,
        email: attributes.email,
        joinedAt: new Date(attributes.joined_at),
        role: attributes.role,
        canWorkOnTasks: worksOnTasks(attributes.role),
      }));
    },
  });
