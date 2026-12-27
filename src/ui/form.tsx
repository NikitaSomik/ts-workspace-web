import { useEffect, useRef, type ReactNode } from 'react';
import { Message } from './message';

type FormProps = {
  /** The reasons of the refused fields: each new set moves the focus to the first of them. */
  errors: Record<string, ReactNode>;
  refusal: string | undefined;
  onSubmit: () => void;
  children: ReactNode;
};

export function Form({ errors, refusal, onSubmit, children }: FormProps) {
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (Object.values(errors).some((reason) => reason !== undefined)) {
      form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }
  }, [errors]);

  return (
    <form
      ref={form}
      className="flex w-full flex-col gap-4"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      {refusal !== undefined && <Message>{refusal}</Message>}
      {children}
    </form>
  );
}
