// Opens every link to a section of the old page in Chromium and checks that it lands on the same content here.
// The old page is README.md at df3c6fc; its section ids are its heading ids (GFM rule, as GitHub Pages made them).
// Each old link is tested twice: as a new page (BASE#old) and as a link followed on the loaded page.
// Writes tests/legacy-anchor-results.md and exits 1 on any failure.
//
// Uses Chrome by default; set CHROME_PATH to use another Chromium build.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'https://graupel.github.io/reflect-client-api-documentation/';
// The only request the page may make besides itself: the Redoc logo in the sidebar.
const LOGO = 'https://cdn.redoc.ly/redoc/logo-mini.svg';
const OLD_PAGE = 'df3c6fc';
const RESULTS = join(root, 'tests', 'legacy-anchor-results.md');

// Heading id as GitHub Pages (kramdown, GFM mode) makes it: lowercase, drop everything but letters, digits, '_', '-'
// and spaces, then spaces to '-'.
export function gfmId(text) {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_\- ]/gu, '')
    .replace(/ /g, '-');
}

// Heading ids of a Markdown page, outside code fences, in order; a repeated id gets a numeric suffix.
export function headingIds(markdown) {
  const ids = [];
  const seen = new Map();
  let fence = false;
  for (const line of markdown.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) {
      fence = !fence;
      continue;
    }
    const heading = fence ? null : /^#{1,6}\s+(.*?)\s*$/.exec(line);
    if (!heading) continue;
    const id = gfmId(heading[1]);
    const count = seen.get(id) ?? 0;
    seen.set(id, count + 1);
    ids.push(count ? `${id}-${count}` : id);
  }
  return ids;
}

const clean = (text) => (text ?? '').replace(/\s+/g, ' ').trim();

// Waits until window.scrollY has not changed for 500 ms (at most 10 s).
async function settle(page) {
  const until = Date.now() + 10000;
  let last = await page.evaluate(() => window.scrollY);
  let since = Date.now();
  while (Date.now() < until) {
    await page.waitForTimeout(100);
    const y = await page.evaluate(() => window.scrollY);
    if (y !== last) {
      last = y;
      since = Date.now();
    } else if (Date.now() - since >= 500) {
      return;
    }
  }
}

// Where the page is now, for one map entry.
function where(page, target) {
  return page.evaluate((target) => {
    let hash = window.location.hash.slice(1);
    try {
      hash = decodeURIComponent(hash);
    } catch (err) {
      // keep the raw hash
    }
    const root = document.documentElement;
    const el = target ? document.getElementById(target) : null;
    const heading = target ? el && el.querySelector('h1, h2') : document.querySelector('h1');
    const rect = el ? el.getBoundingClientRect() : null;
    return {
      hash,
      exists: target ? Boolean(el) : true,
      top: rect ? rect.top : null,
      scroll: window.scrollY,
      end: window.scrollY + window.innerHeight >= root.scrollHeight - 2,
      height: window.innerHeight,
      heading: heading ? heading.textContent : null,
    };
  }, target);
}

// Pass/fail and the reason, for one landing.
function judge(entry, got, errors) {
  const { target, expect } = entry;
  if (errors.length) return `page error: ${errors.join('; ')}`;
  if (got.hash !== target) return `hash is "${got.hash}", expected "${target}"`;
  if (!got.exists) return `no element with id "${target}"`;
  if (!target && got.scroll !== 0) return `scrollY is ${got.scroll}, expected 0`;
  if (target) {
    const atTop = Math.abs(got.top) <= 2;
    const visible = got.end && got.top >= 0 && got.top < got.height;
    if (!atTop && !visible) return `element top is ${got.top}px from the viewport top`;
  }
  if (clean(got.heading) !== expect) return `heading is "${clean(got.heading)}", expected "${expect}"`;
  return null;
}

async function main() {
  const anchors = JSON.parse(readFileSync(join(root, 'build', 'legacy-anchors.json'), 'utf8'));
  const readme = execFileSync('git', ['show', `${OLD_PAGE}:README.md`], { cwd: root, encoding: 'utf8' });
  const ids = headingIds(readme);
  const listed = anchors.map(({ old }) => old);
  if (ids.length !== 36 || JSON.stringify(ids) !== JSON.stringify(listed)) {
    console.error(`the map's old ids differ from the old page's ${ids.length} heading ids`);
    console.error(`old page: ${ids.join(' ')}`);
    console.error(`map:      ${listed.join(' ')}`);
    process.exit(1);
  }

  const body = readFileSync(join(root, 'index.html'));
  const options = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' };
  const browser = await chromium.launch({ ...options, chromiumSandbox: false });
  console.log(`browser: ${browser.version()}`);
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const blocked = new Set();
  await context.route('**/*', (route) => {
    const url = route.request().url().split('#')[0];
    if (url === BASE) return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body });
    if (url !== LOGO) blocked.add(url);
    return route.abort();
  });

  const open = async (url) => {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto(url, { waitUntil: 'load' });
    await settle(page);
    return { page, errors };
  };

  const rows = [];
  // (a) a new page at BASE#old
  for (const entry of anchors) {
    const { page, errors } = await open(`${BASE}#${entry.old}`);
    const got = await where(page, entry.target);
    rows.push({ entry, shown: clean(got.heading), first: judge(entry, got, errors), same: null });
    await page.close();
  }
  // (b) one loaded page: scroll to the end, then follow the old link
  const { page, errors } = await open(BASE);
  for (const row of rows) {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await settle(page);
    await page.evaluate((old) => {
      window.location.hash = old;
    }, row.entry.old);
    await settle(page);
    row.same = judge(row.entry, await where(page, row.entry.target), errors);
  }
  await page.close();
  await browser.close();

  const failures = [];
  if (blocked.size) failures.push(`unexpected requests: ${[...blocked].join(' ')}`);
  const lines = [
    '# Old links',
    '',
    'Links to sections of the page this site published before (for example `#list-scans`) land on the same',
    'content on the new page: `build/anchor-redirects.js` rewrites them using `build/legacy-anchors.json`.',
    '`npm run test:anchors` writes this file. It opens each old link in Chromium twice: as a new page ("First',
    'load") and as a link followed on the loaded page ("Same page").',
    '',
    '| # | Old link | Old heading | Lands on | Heading shown | First load | Same page | Result |',
    '|---|---|---|---|---|---|---|---|',
  ];
  let passed = 0;
  rows.forEach(({ entry, shown, first, same }, i) => {
    const ok = !first && !same;
    if (ok) passed += 1;
    for (const [kind, why] of [['first load', first], ['same page', same]]) {
      if (why) failures.push(`#${entry.old} (${kind}): ${why}`);
    }
    const lands = entry.target ? `\`#${entry.target}\`` : 'page top';
    const cells = [i + 1, `\`#${entry.old}\``, entry.heading, lands, shown, first ? 'fail' : 'pass',
      same ? 'fail' : 'pass', ok ? 'pass' : 'fail'];
    lines.push(`| ${cells.join(' | ')} |`);
  });
  lines.push('', `${passed} of ${rows.length} pass.`, '');
  writeFileSync(RESULTS, lines.join('\n'));

  console.log(`${passed} of ${rows.length} pass`);
  for (const f of failures) console.error(`FAIL ${f}`);
  if (failures.length) process.exitCode = 1;
}

if (import.meta.main) await main();
