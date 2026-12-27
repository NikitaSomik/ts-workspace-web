import { Button as BaseButton } from '@base-ui/react/button';
import type { ReactNode } from 'react';
import styles from './button.module.css';

type ButtonProps = {
  children: ReactNode;
  variant?: 'primary' | 'secondary';
  type?: 'button' | 'submit';
  disabled?: boolean;
  onClick?: () => void;
};

export function Button({
  children,
  variant = 'secondary',
  type = 'button',
  disabled = false,
  onClick,
}: ButtonProps) {
  return (
    <BaseButton
      type={type}
      className={`${styles['button']} ${styles[variant]}`}
      disabled={disabled}
      focusableWhenDisabled
      onClick={onClick}
    >
      {children}
    </BaseButton>
  );
}
