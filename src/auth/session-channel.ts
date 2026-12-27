type SessionNews = 'signed-in' | 'signed-out';

export type SessionChannel = {
  /** Tells the other tabs of this browser what became of the session they share. */
  announce: (news: SessionNews) => void;
  close: () => void;
};

/** One per tab: a channel does not hear itself, so the tab that announces is not told. */
export function openSessionChannel(onNews: Record<SessionNews, () => void>): SessionChannel {
  const channel = new BroadcastChannel('session');
  channel.addEventListener('message', ({ data: news }: MessageEvent<unknown>) => {
    if (news === 'signed-in' || news === 'signed-out') {
      onNews[news]();
    }
  });
  return {
    announce: (news) => {
      channel.postMessage(news);
    },
    close: () => {
      channel.close();
    },
  };
}
