import type { ReactNode, Ref } from 'react';
import { Input } from '#components/ui/input';
import { Field, useControlProps } from './field';

type TextFieldProps = {
  label: string;
  name: string;
  type: 'email' | 'password' | 'text';
  autoComplete: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  isReadOnly?: boolean;
  isRequired?: boolean;
  error: ReactNode;
  ref?: Ref<HTMLInputElement>;
};

export function TextField({
  label,
  name,
  type,
  autoComplete,
  value,
  onChange,
  hint,
  isReadOnly = false,
  isRequired = true,
  error,
  ref,
}: TextFieldProps) {
  const control = useControlProps({ hint, error });

  return (
    <Field controlId={control.id} label={label} hint={hint} error={error}>
      <Input
        {...control}
        ref={ref}
        name={name}
        type={type}
        autoComplete={autoComplete}
        value={value}
        required={isRequired}
        readOnly={isReadOnly}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
    </Field>
  );
}
