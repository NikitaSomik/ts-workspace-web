import type { ReactNode, Ref } from 'react';
import { Textarea } from '#components/ui/textarea';
import { Field, useControlProps } from './field';

type TextAreaProps = {
  label: string;
  name: string;
  rows: number;
  required?: boolean;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error: ReactNode;
  ref?: Ref<HTMLTextAreaElement>;
};

/** A field for text of several lines. */
export function TextArea({
  label,
  name,
  rows,
  required = false,
  value,
  onChange,
  hint,
  error,
  ref,
}: TextAreaProps) {
  const control = useControlProps({ hint, error });

  return (
    <Field controlId={control.id} label={label} hint={hint} error={error}>
      <Textarea
        {...control}
        ref={ref}
        name={name}
        rows={rows}
        required={required}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
    </Field>
  );
}
