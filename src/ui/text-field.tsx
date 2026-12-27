import { useId, type Ref } from 'react';
import styles from './text-field.module.css';

type TextFieldProps = {
  label: string;
  type: 'email' | 'password' | 'text';
  autoComplete: string;
  value: string;
  onChange: (value: string) => void;
  error: string | undefined;
  ref?: Ref<HTMLInputElement>;
};

export function TextField({
  label,
  type,
  autoComplete,
  value,
  onChange,
  error,
  ref,
}: TextFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const isInvalid = error !== undefined;

  return (
    <div className={styles['field']}>
      <label htmlFor={id}>{label}</label>
      <input
        ref={ref}
        id={id}
        type={type}
        autoComplete={autoComplete}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        aria-invalid={isInvalid}
        aria-describedby={isInvalid ? errorId : undefined}
      />
      {isInvalid && (
        <span className={styles['error']} id={errorId}>
          {error}
        </span>
      )}
    </div>
  );
}
