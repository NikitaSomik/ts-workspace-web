import { SignedOutError, UnexpectedAnswerError } from './errors';

/** The document of a read that was answered; the session's end and any other answer are thrown. */
export function documentOf<Document>({
  data,
  response,
}: {
  data?: Document;
  response: Response;
}): Document {
  if (response.status === 401) {
    throw new SignedOutError('Nobody is signed in');
  }
  if (data === undefined) {
    throw new UnexpectedAnswerError(response);
  }
  return data;
}
