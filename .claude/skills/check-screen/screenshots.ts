import { chromium, expect, type Browser } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { jonas, marta, olena, signInToApi } from '../../../e2e/user.ts';

const USAGE = `Takes each page of the running app at each width, in both themes.

node .claude/skills/check-screen/screenshots.ts [options] <path> [<path> …]

  --as <name>        marta (default), olena or jonas of e2e/user.ts, or nobody
  --widths <list>    375,768,1440 by default
  --app <address>    http://localhost:5173 by default
  --out <folder>     a folder in the system's temporary one by default
  --chromium <path>  a browser other than the one Playwright installed

Exits with 1 when a page, or a part of it such as a panel, scrolls sideways.`;

// Every page is opened at once, and the monolith in its development mode answers slowly.
const PATIENCE = { timeout: 30_000 };

const { values: options, positionals: paths } = parseArgs({
  allowPositionals: true,
  options: {
    as: { type: 'string', default: 'marta' },
    widths: { type: 'string', default: '375,768,1440' },
    app: { type: 'string', default: 'http://localhost:5173' },
    out: { type: 'string', default: join(tmpdir(), 'screenshots') },
    chromium: { type: 'string' },
  },
});

const users = new Map([
  ['marta', marta],
  ['olena', olena],
  ['jonas', jonas],
  ['nobody', undefined],
]);
const widths = options.widths.split(',').map(Number);

if (paths.length === 0 || !users.has(options.as) || !widths.every((width) => width > 0)) {
  console.error(USAGE);
  process.exit(2);
}

await mkdir(options.out, { recursive: true });
const browser = await chromium.launch(
  options.chromium === undefined ? {} : { executablePath: options.chromium },
);
try {
  const user = users.get(options.as);
  const session = user === undefined ? undefined : await signIn(browser, user);
  const shots = paths.flatMap((path) =>
    widths.flatMap((width) =>
      (['light', 'dark'] as const).map((theme) => ({ path, width, theme, session })),
    ),
  );
  const taken = await Promise.all(shots.map((shot) => take(browser, shot)));
  for (const { file, openedAt, sideways } of taken) {
    console.log(`${file}  ${openedAt}`);
    if (sideways.length > 0) {
      console.log(`  SCROLLS SIDEWAYS: ${sideways.join(', ')}`);
      process.exitCode = 1;
    }
  }
} finally {
  await browser.close();
}

type Session = Awaited<ReturnType<typeof signIn>>;

async function signIn(opened: Browser, user: typeof marta) {
  const context = await opened.newContext({ baseURL: options.app });
  const answer = await signInToApi(context.request, user);
  if (!answer.ok()) {
    throw new Error(
      `${user.name} could not sign in: ${answer.status()}. The monolith must be up, and "make e2e" registers the users.`,
    );
  }
  return context.storageState();
}

type Shot = {
  path: string;
  width: number;
  theme: 'light' | 'dark';
  session: Session | undefined;
};

async function take(opened: Browser, { path, width, theme, session }: Shot) {
  const isPhone = width < 768;
  const height = isPhone ? 812 : 900;
  const context = await opened.newContext({
    baseURL: options.app,
    colorScheme: theme,
    reducedMotion: 'reduce',
    viewport: { width, height },
    deviceScaleFactor: 2,
    // A finger makes the controls 44 px high.
    isMobile: isPhone,
    hasTouch: isPhone,
    ...(session !== undefined && { storageState: session }),
  });
  const page = await context.newPage();
  await page.goto(path);
  await expect(page.getByRole('heading').first()).toBeVisible(PATIENCE);
  await expect(page.getByText(/^Loading.*…$/)).toHaveCount(0, PATIENCE);
  await page.evaluate(() => document.fonts.ready);

  const name =
    path
      .split(/[^\w-]+/)
      .filter((part) => part !== '')
      .join('-') || 'first-page';
  const file = join(options.out, `${name}-${width}-${theme}.png`);
  const { sideways, hiddenBelow } = await page.evaluate(measureScrolling, width);
  // A panel scrolls inside itself, so a whole page would still cut it at the window's height.
  await page.setViewportSize({ width, height: height + hiddenBelow });
  await page.screenshot({ path: file, fullPage: true });
  const openedAt = new URL(page.url()).pathname;
  await context.close();
  return { file, openedAt, sideways };
}

/** Runs in the page. */
function measureScrolling(width: number) {
  const inside = [...document.body.querySelectorAll('*')].filter((element) =>
    ['auto', 'scroll'].includes(getComputedStyle(element).overflowY),
  );

  const page = document.documentElement;
  const sideways = inside
    .filter((element) => element.scrollWidth > element.clientWidth)
    .map((element) => {
      const name = element.getAttribute('aria-label') ?? element.tagName.toLowerCase();
      return `${name} ${element.scrollWidth} px in ${element.clientWidth}`;
    });
  if (page.scrollWidth > width) {
    sideways.unshift(`the page ${page.scrollWidth} px in ${width}`);
  }
  const hiddenBelow = Math.max(
    0,
    ...inside.map((element) => element.scrollHeight - element.clientHeight),
  );
  return { sideways, hiddenBelow };
}
