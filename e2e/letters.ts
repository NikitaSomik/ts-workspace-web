import { expect, type APIRequestContext } from '@playwright/test';

const mailpit = 'http://localhost:8025';

type Letter = {
  to: string;
  /** The page of ours its link leads to. */
  page: 'reset-password' | 'invitation';
  /** The secret of an earlier letter, when a newer one is waited for. */
  after?: string | undefined;
};

/** The secret in the link of the latest letter that this address has received. */
export async function secretFromLetter(
  request: APIRequestContext,
  { to, page, after }: Letter,
): Promise<string> {
  let secret: string | undefined;
  await expect(async () => {
    secret = await latestSecret(request, { to, page });
    expect(secret).toBeDefined();
    expect(secret).not.toBe(after);
  }).toPass({ timeout: 15_000 });
  return secret ?? '';
}

/** Missing while the address has received no such letter. */
export async function latestSecret(
  request: APIRequestContext,
  { to, page }: Pick<Letter, 'to' | 'page'>,
): Promise<string | undefined> {
  const query = encodeURIComponent(`to:"${to}"`);
  const letter = await request.get(`${mailpit}/view/latest.txt?query=${query}`);
  return new RegExp(`/${page}#([\\w-]+)`).exec(await letter.text())?.[1];
}
