import { LogOutIcon } from 'lucide-react';
import { useState } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
} from '#components/ui/dropdown-menu';
import { chooseTheme, parseTheme, readTheme, THEMES, type Theme } from '../theme/theme';
import { PersonAvatar } from '../ui/person-avatar';
import { SideMenuTrigger } from '../ui/side-menu-trigger';
import type { User } from './profile';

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
      <DropdownMenu>
        <SideMenuTrigger>
          <PersonAvatar name={user.name} />
          <span className="truncate max-md:sr-only">{user.name}</span>
        </SideMenuTrigger>
        <DropdownMenuContent container={container} side="top" sideOffset={8} className="min-w-52">
          <DropdownMenuRadioGroup value={theme} onValueChange={change}>
            <DropdownMenuLabel>Theme</DropdownMenuLabel>
            {THEMES.map((name) => (
              <DropdownMenuRadioItem key={name} value={name}>
                {THEME_NAMES[name]}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onSignOut}>
            <LogOutIcon />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
