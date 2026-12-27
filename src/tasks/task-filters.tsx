import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { profileQuery } from '../auth/profile';
import { Button } from '../ui/button';
import { Select } from '../ui/select';
import type { Member } from '../workspaces/members';
import { assigneeInWords } from './assignee';
import type { TaskFilter } from './filter';
import styles from './task-filters.module.css';

type TaskFiltersProps = {
  filter: TaskFilter;
  members: Member[] | undefined;
  onChange: (filter: TaskFilter) => void;
};

export function TaskFilters({ filter, members, onChange }: TaskFiltersProps) {
  return (
    <div className={styles['filters']}>
      <SearchField
        search={filter.search}
        onSearch={(search) => {
          onChange({ ...filter, search });
        }}
      />
      <AssigneeSelect
        assignee={filter.assignee}
        members={members}
        onChange={(assignee) => {
          onChange({ ...filter, assignee });
        }}
      />
    </div>
  );
}

type SearchFieldProps = {
  search: string | undefined;
  onSearch: (search: string | undefined) => void;
};

function SearchField({ search = '', onSearch }: SearchFieldProps) {
  const [words, setWords] = useState(search);
  const [searched, setSearched] = useState(search);
  // The address may change under the field: the way back, or the filters cleared.
  if (search !== searched) {
    setSearched(search);
    setWords(search);
  }

  return (
    <search className={styles['search']}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSearch(words.trim() || undefined);
        }}
      >
        <input
          type="search"
          aria-label="Search tasks"
          placeholder="Search tasks"
          enterKeyHint="search"
          autoComplete="off"
          maxLength={100}
          value={words}
          onChange={(event) => {
            setWords(event.target.value);
            if (event.target.value === '' && search !== '') {
              onSearch(undefined);
            }
          }}
        />
        <Button type="submit">Search</Button>
      </form>
    </search>
  );
}

type AssigneeSelectProps = {
  assignee: TaskFilter['assignee'];
  members: Member[] | undefined;
  onChange: (assignee: TaskFilter['assignee']) => void;
};

const ANYONE = 'anyone';

function AssigneeSelect({ assignee, members, onChange }: AssigneeSelectProps) {
  const { data: user } = useSuspenseQuery(profileQuery);
  const chosen = String(assignee) === user.id ? 'me' : String(assignee ?? ANYONE);
  const options = [
    { value: ANYONE, label: 'All assignees' },
    { value: 'me', label: 'Me' },
    { value: 'none', label: 'No one yet' },
  ];
  for (const { userId, name } of members ?? []) {
    if (userId !== user.id && name !== undefined) {
      options.push({ value: userId, label: name });
    }
  }
  if (!options.some(({ value }) => value === chosen)) {
    const label = members === undefined ? 'One member' : assigneeInWords(chosen, members);
    options.push({ value: chosen, label });
  }

  return (
    <div className={styles['assignee']}>
      <Select
        label="Assignee"
        options={options}
        value={chosen}
        onChange={(value) => {
          if (value === ANYONE) {
            onChange(undefined);
          } else if (value === 'me' || value === 'none') {
            onChange(value);
          } else {
            onChange(Number(value));
          }
        }}
      />
    </div>
  );
}
