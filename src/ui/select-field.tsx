import { NativeSelect, NativeSelectOption } from '#components/ui/native-select';
import { Field, useControlProps } from './field';

type SelectFieldProps<Value extends string> = {
  label: string;
  name: string;
  options: readonly { value: Value; label: string }[];
  value: Value;
  onChange: (value: Value) => void;
  hint?: string | undefined;
  isDisabled?: boolean;
};

export function SelectField<Value extends string>({
  label,
  name,
  options,
  value,
  onChange,
  hint,
  isDisabled = false,
}: SelectFieldProps<Value>) {
  const control = useControlProps({ hint, error: undefined });

  return (
    <Field controlId={control.id} label={label} hint={hint} error={undefined}>
      <NativeSelect
        {...control}
        className="w-full"
        name={name}
        value={value}
        disabled={isDisabled}
        onChange={(event) => {
          const chosen = options.find((option) => option.value === event.target.value);
          if (chosen !== undefined) {
            onChange(chosen.value);
          }
        }}
      >
        {options.map((option) => (
          <NativeSelectOption key={option.value} value={option.value}>
            {option.label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </Field>
  );
}
