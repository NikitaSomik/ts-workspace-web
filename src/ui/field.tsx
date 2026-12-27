import { useId, type ReactNode } from 'react';
import { Field as FieldFrame, FieldDescription, FieldLabel } from '#components/ui/field';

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
    <FieldFrame className="gap-2">
      <FieldLabel htmlFor={controlId}>{label}</FieldLabel>
      {children}
      {error !== undefined && (
        <p className="text-destructive" id={noteIdOf(controlId)}>
          {error}
        </p>
      )}
      {error === undefined && hint !== undefined && (
        <FieldDescription id={noteIdOf(controlId)}>{hint}</FieldDescription>
      )}
    </FieldFrame>
  );
}

const noteIdOf = (controlId: string) => `${controlId}-note`;
