import type { ReactNode, Ref } from 'react';
import { Input } from '#components/ui/input';
import { Field, useControlProps } from './field';

type DateFieldProps = {
  label: string;
  name: string;
  /** A day, as `2026-12-31`, or nothing. */
  value: string;
  onChange: (value: string) => void;
  error: ReactNode;
  /** A day filled in halfway has an empty value; only the control's `validity` tells of it. */
  ref: Ref<HTMLInputElement>;
};

export function DateField({ label, name, value, onChange, error, ref }: DateFieldProps) {
  const control = useControlProps({ error });

  return (
    <Field controlId={control.id} label={label} error={error}>
      <Input
        {...control}
        ref={ref}
        name={name}
        type="date"
        // Without it the browser takes a year of six digits.
        max="9999-12-31"
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
    </Field>
  );
}
