import { useId } from 'react';
import { Checkbox } from '#components/ui/checkbox';
import { Field, FieldContent, FieldDescription, FieldLabel } from '#components/ui/field';

type CheckboxFieldProps = {
  label: string;
  name: string;
  isChecked: boolean;
  onChange: (isChecked: boolean) => void;
  hint: string;
  isReadOnly: boolean;
};

export function CheckboxField({
  label,
  name,
  isChecked,
  onChange,
  hint,
  isReadOnly,
}: CheckboxFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;

  return (
    <Field orientation="horizontal">
      <Checkbox
        id={id}
        name={name}
        aria-describedby={hintId}
        checked={isChecked}
        readOnly={isReadOnly}
        onCheckedChange={onChange}
      />
      <FieldContent>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <FieldDescription id={hintId}>{hint}</FieldDescription>
      </FieldContent>
    </Field>
  );
}
