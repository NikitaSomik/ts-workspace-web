import { Button as BaseButton } from '@base-ui/react/button';
import type { ReactNode, Ref } from 'react';
import styles from './button.module.css';

type ButtonProps = {
  children: ReactNode;
  variant?: 'primary' | 'secondary';
  type?: 'button' | 'submit';
  disabled?: boolean;
  onClick?: (() => void) | undefined;
  ref?: Ref<HTMLElement>;
};

export function Button({
  children,
  variant = 'secondary',
  type = 'button',
  disabled = false,
  onClick,
  ref,
}: ButtonProps) {
  return (
    <BaseButton
      ref={ref}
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
