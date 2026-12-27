import { useEffect, useRef, type ReactNode } from 'react';
import { Message } from '../ui/message';
import { PageTitle } from '../ui/page-title';
import styles from './access-page.module.css';

/** The frame of the pages that need no session: sign-in, registration, a new password. */
export function AccessPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className={styles['page']}>
      <div className={styles['brand']}>Workspace</div>
      <div className={styles['content']}>
        <PageTitle key={title}>{title}</PageTitle>
        {children}
      </div>
    </main>
  );
}

type AccessFormProps = {
  /** The reasons of the refused fields: each new set moves the focus to the first of them. */
  errors: Record<string, ReactNode>;
  refusal: string | undefined;
  onSubmit: () => void;
  children: ReactNode;
};

export function AccessForm({ errors, refusal, onSubmit, children }: AccessFormProps) {
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (Object.values(errors).some((reason) => reason !== undefined)) {
      form.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
    }
  }, [errors]);

  return (
    <form
      ref={form}
      className={styles['form']}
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
