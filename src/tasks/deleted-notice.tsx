import { Notice } from '../ui/message';

export function DeletedNotice({ title }: { title: string }) {
  return (
    <Notice>
      <span className="min-w-0 wrap-anywhere">“{title}” is deleted.</span>
    </Notice>
  );
}
