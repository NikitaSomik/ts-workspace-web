import { useId, type ReactNode } from 'react';
import styles from './text-field.module.css';

type TextFieldProps = {
  label: string;
  name: string;
  type: 'email' | 'password' | 'text';
  autoComplete: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error: ReactNode;
};

export function TextField({
  label,
  name,
  type,
  autoComplete,
  value,
  onChange,
  hint,
  error,
}: TextFieldProps) {
  const id = useId();
  const noteId = `${id}-note`;
  const isInvalid = error !== undefined;

  return (
    <div className={styles['field']}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name={name}
        type={type}
        autoComplete={autoComplete}
        value={value}
        required
        onChange={(event) => {
          onChange(event.target.value);
        }}
        aria-invalid={isInvalid}
        aria-describedby={isInvalid || hint !== undefined ? noteId : undefined}
      />
      {isInvalid && (
        <span className={styles['error']} id={noteId}>
          {error}
        </span>
      )}
      {!isInvalid && hint !== undefined && (
        <span className={styles['hint']} id={noteId}>
          {hint}
        </span>
      )}
    </div>
  );
}
