import { useId, type ReactNode } from 'react';
import styles from './field.module.css';

type Note = { hint?: string | undefined; error: ReactNode };

/** What a control needs so that its label and its note belong to it. */
export function useControlProps({ hint, error }: Note) {
  const id = useId();
  const isInvalid = error !== undefined;
  return {
    id,
    'aria-invalid': isInvalid,
    'aria-describedby': isInvalid || hint !== undefined ? noteIdOf(id) : undefined,
  };
}

type FieldProps = Note & { controlId: string; label: string; children: ReactNode };

/** A labelled control with its hint, or with the reason it is refused in place of the hint. */
export function Field({ controlId, label, hint, error, children }: FieldProps) {
  return (
    <div className={styles['field']}>
      <label htmlFor={controlId}>{label}</label>
      {children}
      {error !== undefined && (
        <span className={styles['error']} id={noteIdOf(controlId)}>
          {error}
        </span>
      )}
      {error === undefined && hint !== undefined && (
        <span className={styles['hint']} id={noteIdOf(controlId)}>
          {hint}
        </span>
      )}
    </div>
  );
}

const noteIdOf = (controlId: string) => `${controlId}-note`;
