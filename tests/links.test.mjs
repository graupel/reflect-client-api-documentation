// Static checks of the built page (index.html): links, ids, the old-link map, the inline Redoc bundle, and the
// build's two changes to the spec (path parameter examples, no links to the page itself).
// Reads the markup outside <script> and <style> with regular expressions (React escapes '<', '>' and '"' inside
// attribute values and text, so a tag always ends at the first '>').
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { gfmId } from './anchors.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const page = readFileSync(join(root, 'index.html'), 'utf8');
const anchors = JSON.parse(readFileSync(join(root, 'build', 'legacy-anchors.json'), 'utf8'));
const bundle = readFileSync(join(root, 'node_modules', 'redoc', 'bundles', 'redoc.standalone.js'));

// The page's own URL, which the page must not link to.
const PAGE_URL = 'https://graupel.github.io/reflect-client-api-documentation/';
// The only absolute URLs the page may link to (compared after decodeURIComponent).
const ALLOWED = [
  'https://redocly.com/redoc/',
  'https://<pre-signed-url>...',
];
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'wbr']);

const unescape = (text) =>
  text
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

// Elements of the markup, each { tag, attrs, parent }.
function elements(markup) {
  const out = [];
  const stack = [];
  for (const [, close, tagName, raw] of markup.matchAll(/<(\/?)([A-Za-z][\w:-]*)([^>]*)>/g)) {
    const tag = tagName.toLowerCase();
    if (close) {
      const at = stack.map((el) => el.tag).lastIndexOf(tag);
      if (at >= 0) stack.length = at;
      continue;
    }
    const attrs = {};
    for (const [, key, value] of raw.matchAll(/([^\s=/]+)(?:="([^"]*)")?/g)) attrs[key] = unescape(value ?? '');
    const el = { tag, attrs, parent: stack.at(-1) ?? null };
    out.push(el);
    if (!raw.endsWith('/') && !VOID.has(tag)) stack.push(el);
  }
  return out;
}

const markup = page.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/g, '');
const all = elements(markup);
const idOf = (el) => el.attrs['id'];
const ids = new Set(all.map(idOf).filter((key) => key !== undefined));
const fragment = (href) => decodeURIComponent(href.slice(1));

// The spec the page holds (Redoc's state, on one line of the page).
const STATE_MARK = 'const __redoc_state = ';
const stateAt = page.indexOf(STATE_MARK);
const stateLine = page.slice(stateAt + STATE_MARK.length, page.indexOf('\n', stateAt));
const pageSpec = JSON.parse(stateLine.replace(/;\s*$/, '')).spec.data;

// String values of the fields in `names` inside the examples under `node`.
function exampleValues(node, names, inExample = false, out = new Set()) {
  if (Array.isArray(node)) {
    for (const item of node) exampleValues(item, names, inExample, out);
  } else if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      if (inExample && names.includes(key) && typeof value === 'string') out.add(value);
      exampleValues(value, names, inExample || key === 'example' || key === 'examples', out);
    }
  }
  return out;
}

test('every same-page link resolves to an element id', () => {
  const links = all.filter((el) => (el.attrs.href ?? '').startsWith('#')).map((el) => el.attrs.href);
  assert.ok(links.length > 0);
  const missing = links.filter((href) => href !== '#' && !ids.has(fragment(href)));
  assert.deepEqual(missing, []);
});

test('absolute links go only to the allowed URLs, and nothing is loaded from elsewhere', () => {
  const absolute = (value) => /^(?:[A-Za-z][A-Za-z0-9+.-]*:|\/\/)/.test(value ?? '');
  const links = all.flatMap((el) => ['href', 'src'].filter((key) => absolute(el.attrs[key])).map(
    (key) => [key, decodeURIComponent(el.attrs[key])]));
  assert.deepEqual(links.filter(([, url]) => !ALLOWED.includes(url)), []);
  assert.deepEqual(links.filter(([key]) => key === 'src'), []);
  assert.doesNotMatch(page, /<script\b[^>]*\ssrc\s*=/i);
});

test('every old-link target exists', () => {
  assert.equal(anchors.length, 36);
  const missing = anchors.filter(({ target }) => target && !ids.has(target)).map(({ target }) => target);
  assert.deepEqual(missing, []);
});

test('an element with an old id lies inside that old id\'s target section', () => {
  const misplaced = [];
  for (const { old, target } of anchors) {
    for (const el of all.filter((node) => idOf(node) === old)) {
      let node = el;
      while (node && idOf(node) !== target) node = node.parent;
      if (!target || !node) misplaced.push(old);
    }
  }
  assert.deepEqual(misplaced, []);
});

test('section, tag and heading ids are unique', () => {
  const seen = new Map();
  for (const el of all) {
    const key = idOf(el);
    if (key === undefined) continue;
    if (!/^(section|tag)\//.test(key) && !/^h[1-6]$/.test(el.tag)) continue;
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  assert.ok(seen.size > 0);
  assert.deepEqual([...seen].filter(([, count]) => count > 1), []);
});

test('the inline Redoc bundle is the installed package file', () => {
  const sha = (data) => createHash('sha256').update(data).digest('hex');
  const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(([, body]) => sha(body));
  assert.equal(scripts.filter((digest) => digest === sha(bundle)).length, 1);
});

test('path parameters show the example values used elsewhere on the page, not placeholders', () => {
  const shown = Object.fromEntries(
    Object.values(pageSpec['components']['parameters'])
      .filter((parameter) => parameter['in'] === 'path')
      .map((parameter) => [parameter['name'], parameter['example']]),
  );
  assert.deepEqual(Object.keys(shown).sort(), ['athlete_id', 'org_id', 'scan_id']);
  assert.equal(shown['org_id'], 'ABC');
  const athletes = exampleValues(pageSpec['paths'], ['athleteId', 'athlete_id']);
  const scans = exampleValues(pageSpec['paths'], ['scanId', 'scan_id']);
  assert.ok(athletes.has(shown['athlete_id']), shown['athlete_id']);
  assert.ok(scans.has(shown['scan_id']), shown['scan_id']);
  assert.doesNotMatch(JSON.stringify(pageSpec), /\{\{\w+\}\}/);
  assert.doesNotMatch(markup, /\{\{\w+\}\}/);
});

test('the page does not link to itself', () => {
  assert.equal(pageSpec['externalDocs'], undefined);
  assert.doesNotMatch(pageSpec['info']['description'], /Full reference/);
  assert.equal(page.includes(PAGE_URL), false);
});

test('heading ids follow the GFM rule of the old page', () => {
  assert.equal(gfmId('JavaScript / Node.js'), 'javascript--nodejs');
  assert.equal(gfmId('Get 3D Model Download URL'), 'get-3d-model-download-url');
  assert.equal(gfmId('Reflect Client Data API Reference'), 'reflect-client-data-api-reference');
});
