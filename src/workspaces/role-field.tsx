import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { closeQuestionAtOnce } from '../ui/focus';
import { Message } from '../ui/message';
import { Question } from '../ui/question';
import { Select } from '../ui/select';
import { UNAVAILABLE } from '../ui/words';
import { changeRole } from './member-changes';
import { useRefusedMemberChange } from './member-news';
import type { News } from '../ui/news';
import { membersQuery, nameOf, withRole, type Member, type Role } from './members';
import { ROLE_NAMES } from './words';

type RoleFieldProps = {
  workspaceId: string;
  member: Member;
  onNews: (news: News | undefined) => void;
};

const ROLES = ['owner', 'member', 'viewer'] as const;

const QUESTIONS: Record<Role, { role: string; consequence: string; yes: string }> = {
  owner: {
    role: 'an owner',
    consequence:
      'Owners manage the workspace, its members and its plan, and can remove anyone, you included.',
    yes: 'Make owner',
  },
  member: {
    role: 'a member',
    consequence:
      'They’ll no longer manage the workspace, its members or its plan. They’ll still work on tasks.',
    yes: 'Make member',
  },
  viewer: {
    role: 'a viewer',
    consequence: 'They’ll only be able to look. Their unfinished tasks will have no assignee.',
    yes: 'Make viewer',
  },
};

export function RoleField({ workspaceId, member, onNews }: RoleFieldProps) {
  const [isAsking, setIsAsking] = useState(false);
  // Kept after the answer: the question keeps its words while it closes.
  const [asked, setAsked] = useState<Role>(member.role);
  const queryClient = useQueryClient();
  const explainRefusal = useRefusedMemberChange(workspaceId, onNews);
  const change = useMutation({
    mutationFn: (role: Role) => changeRole({ workspaceId, userId: member.userId }, role),
    onSuccess: async (outcome, role) => {
      if (outcome === 'changed') {
        setIsAsking(false);
        const { queryKey } = membersQuery(workspaceId);
        queryClient.setQueryData(
          queryKey,
          (members) => members && withRole(members, member.userId, role),
        );
        void queryClient.invalidateQueries({ queryKey });
      } else {
        closeQuestionAtOnce(() => {
          setIsAsking(false);
        });
        await explainRefusal(outcome);
      }
    },
  });

  function choose(role: Role) {
    if (change.isPending) {
      return;
    }
    onNews(undefined);
    change.reset();
    // The one change that takes nothing away and gives little.
    if (member.role === 'viewer' && role === 'member') {
      change.mutate(role);
    } else {
      setAsked(role);
      setIsAsking(true);
    }
  }

  let shownRole = member.role;
  if (isAsking) {
    shownRole = asked;
  } else if (change.isPending) {
    shownRole = change.variables;
  }

  return (
    <>
      <div className="w-28">
        <Select
          label={`Role of ${nameOf(member)}`}
          options={ROLES.map((role) => ({ value: role, label: ROLE_NAMES[role] }))}
          value={shownRole}
          onChange={(value) => {
            const role = ROLES.find((known) => known === value);
            if (role !== undefined) {
              choose(role);
            }
          }}
        />
      </div>
      {change.isPending && !isAsking && <output>Saving…</output>}
      {change.isError && !isAsking && <Message>{UNAVAILABLE}</Message>}
      <Question
        isOpen={isAsking}
        title={`Make ${nameOf(member)} ${QUESTIONS[asked].role}?`}
        yes={QUESTIONS[asked].yes}
        no="Keep role"
        tone={asked === 'owner' ? 'neutral' : 'losing'}
        isSending={change.isPending}
        refusal={change.isError ? UNAVAILABLE : undefined}
        onYes={() => {
          change.mutate(asked);
        }}
        onNo={() => {
          change.reset();
          setIsAsking(false);
        }}
      >
        {QUESTIONS[asked].consequence}
      </Question>
    </>
  );
}
