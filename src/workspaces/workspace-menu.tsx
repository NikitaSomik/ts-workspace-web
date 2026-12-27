import { Menu } from '@base-ui/react/menu';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { CheckIcon, OpenListIcon } from '../ui/icons';
import menu from '../ui/menu.module.css';
import styles from './workspace-menu.module.css';
import type { Workspace } from './workspaces';

type WorkspaceMenuProps = { current: Workspace; workspaces: Workspace[] };

/** The name of the open workspace; with others to go to, a menu of them. */
export function WorkspaceMenu({ current, workspaces }: WorkspaceMenuProps) {
  // The menu opens inside the page's header, not at the end of the body, outside its landmarks.
  const [container, setContainer] = useState<HTMLDivElement | null>(null);

  if (workspaces.length === 1) {
    return (
      <div className={styles['only']} title={current.name}>
        {current.name}
      </div>
    );
  }

  return (
    <div ref={setContainer} className={styles['switch']}>
      <Menu.Root>
        <Menu.Trigger className={styles['trigger']} title={current.name}>
          <span className={styles['name']}>{current.name}</span>
          <OpenListIcon />
        </Menu.Trigger>
        <Menu.Portal container={container}>
          <Menu.Positioner align="start" sideOffset={4} className={menu['positioner']}>
            <Menu.Popup className={`${menu['popup']} ${styles['popup']}`}>
              {workspaces.map(({ id, name }) => (
                <Menu.LinkItem
                  key={id}
                  closeOnClick
                  className={menu['item']}
                  render={<Link to="/workspaces/$workspaceId/tasks" params={{ workspaceId: id }} />}
                >
                  <span className={styles['name']}>{name}</span>
                  {id === current.id && <CheckIcon />}
                </Menu.LinkItem>
              ))}
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </div>
  );
}
