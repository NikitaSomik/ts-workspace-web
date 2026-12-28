import { Message, Notice } from './message';

/** What a page or a section says of a change, when the row it is about has changed or gone. */
export type News = { kind: 'done' | 'refused'; words: string };

export function NewsLine({ news }: { news: News | undefined }) {
  switch (news?.kind) {
    case 'done':
      return <Notice>{news.words}</Notice>;
    case 'refused':
      return <Message>{news.words}</Message>;
    case undefined:
      return null;
  }
}
