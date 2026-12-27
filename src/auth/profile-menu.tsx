import { Menu } from '@base-ui/react/menu';
import { useState } from 'react';
import { chooseTheme, parseTheme, readTheme, THEMES, type Theme } from '../theme/theme';
import type { User } from './profile';
import styles from './profile-menu.module.css';

const THEME_NAMES: Record<Theme, string> = {
  system: 'Same as device',
  light: 'Light',
  dark: 'Dark',
};

export function ProfileMenu({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  // The menu opens inside the page's header, not at the end of the body, outside its landmarks.
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const [theme, setTheme] = useState(readTheme);

  function change(value: unknown) {
    const chosen = parseTheme(value);
    chooseTheme(chosen);
    setTheme(chosen);
  }

  return (
    <div ref={setContainer}>
      <Menu.Root>
        <Menu.Trigger className={styles['trigger']}>
          <span className={styles['avatar']} aria-hidden="true">
            {initials(user.name)}
          </span>
          <span className={styles['name']}>{user.name}</span>
        </Menu.Trigger>
        <Menu.Portal container={container}>
          <Menu.Positioner side="top" align="start" sideOffset={8} className={styles['positioner']}>
            <Menu.Popup className={styles['popup']}>
              <Menu.RadioGroup value={theme} onValueChange={change}>
                <Menu.GroupLabel className={styles['caption']}>Theme</Menu.GroupLabel>
                {THEMES.map((name) => (
                  <Menu.RadioItem key={name} value={name} className={styles['item']}>
                    <span>{THEME_NAMES[name]}</span>
                    <Menu.RadioItemIndicator className={styles['check']}>
                      <CheckIcon />
                    </Menu.RadioItemIndicator>
                  </Menu.RadioItem>
                ))}
              </Menu.RadioGroup>
              <Menu.Separator className={styles['separator']} />
              <Menu.Item className={styles['item']} onClick={onSignOut}>
                Sign out
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </div>
  );
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  const ends = words.length > 1 ? [words.at(0), words.at(-1)] : words;
  return ends
    .map((word) => Array.from(word ?? '').at(0) ?? '')
    .join('')
    .toUpperCase();
}

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M3.5 8.5l3 3 6-7"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
