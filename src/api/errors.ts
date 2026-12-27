/** The session is over: the user has to sign in again. */
export class SignedOutError extends Error {
  override readonly name = 'SignedOutError';
}

/** An answer the screen has no words for, such as a 500 or nginx's 502. */
export class UnexpectedAnswerError extends Error {
  override readonly name = 'UnexpectedAnswerError';

  constructor(response: Response) {
    super(`${response.url} answered ${response.status}`);
  }
}
