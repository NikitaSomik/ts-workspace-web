import { expect, type APIRequestContext } from '@playwright/test';

const mailpit = 'http://localhost:8025';

type Letter = {
  to: string;
  /** The page of ours its link leads to. */
  page: 'reset-password' | 'invitation';
  /** The secret of an earlier letter, when a newer one is waited for. */
  after?: string;
};

/** The secret in the link of the latest letter that this address has received. */
export async function secretFromLetter(
  request: APIRequestContext,
  { to, page, after }: Letter,
): Promise<string> {
  let secret: string | undefined;
  await expect(async () => {
    const query = encodeURIComponent(`to:"${to}"`);
    const letter = await request.get(`${mailpit}/view/latest.txt?query=${query}`);
    secret = new RegExp(`/${page}#([\\w-]+)`).exec(await letter.text())?.[1];
    expect(secret).toBeDefined();
    expect(secret).not.toBe(after);
  }).toPass({ timeout: 15_000 });
  return secret ?? '';
}
