// Builds index.html, the one-page API reference, from openapi/reflect-client-api.yaml and the guides.
//
// 1. Splits the description in the spec's info object into its intro and its `## ` sections, and composes a new one:
//    intro, `# Guides`, `# Code examples`, `# API overview` (the spec's sections), `# Data models`.
// 2. Renders it with Redocly CLI build-docs (Redoc 2) into build/.out/redoc.html.
// 3. Inlines the pinned Redoc bundle in place of the generator's CDN script tag, adds the redirect script for the
//    old page's links, sets the page language, and checks that the page holds exactly the composed spec.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import yaml from 'js-yaml';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// Build intermediates (gitignored), relative to the repo root.
const MERGED = 'build/.out/reflect-client-api.docs.json';
const RENDERED = 'build/.out/redoc.html';

// Guide files under guides/, in page order (without the .md ending).
const LAYOUT = {
  guides: [
    'quickstart',
    'auth-and-token-caching',
    'pagination',
    'scan-statuses-and-polling',
    'errors-and-retries',
    're-syncing-after-reprocessing',
  ],
  examples: ['code-examples/curl', 'code-examples/javascript', 'code-examples/python'],
  models: 'data-models',
};

const MAP_PLACEHOLDER = '__LEGACY_ANCHOR_MAP__';
const CHARSET = '<meta charset="utf8" />';
const TITLE = 'Reflect Client Data API Reference';

const read = (...parts) => readFileSync(join(root, ...parts), 'utf8');

function fail(message) {
  throw new Error(`build: ${message}`);
}

// Lines outside code fences.
function proseLines(text) {
  const lines = [];
  let fence = false;
  for (const line of text.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) {
      fence = !fence;
      continue;
    }
    if (!fence) lines.push(line);
  }
  if (fence) fail('unclosed code fence');
  return lines;
}

const isHeading = (line) => /^#{1,6}(\s|$)/.test(line);
const isTop = (line) => /^#(\s|$)/.test(line);

// Text of a part of the page: a guide must start with a `## ` heading (unless `lead` is false) and hold no h1.
function guide(name, lead = true) {
  const text = read('guides', `${name}.md`).replace(/\s+$/, '');
  if (lead && !text.startsWith('## ')) fail(`guides/${name}.md must start with a "## " heading`);
  if (proseLines(text).some(isTop)) fail(`guides/${name}.md has a "# " heading; use "## " and below`);
  return text;
}

// Once: replace `from` with `to` exactly once (plain text, no replacement patterns), or fail.
function once(text, from, to, what) {
  const pieces = text.split(from);
  if (pieces.length !== 2) fail(`expected ${what} exactly once, found ${pieces.length - 1}`);
  return pieces[0] + to + pieces[1];
}

// 1. Compose the spec.
const spec = yaml.load(read('openapi', 'reflect-client-api.yaml'), { schema: yaml.CORE_SCHEMA });
const lines = spec['info']['description'].replace(/\s+$/, '').split('\n');
const first = lines.findIndex((line) => line.startsWith('## '));
if (first < 0) fail('the spec description has no "## " section');
const intro = lines.slice(0, first).join('\n').replace(/\s+$/, '');
const sections = lines.slice(first).join('\n');
if (proseLines(intro).some(isHeading)) fail('the spec description has a heading before its first "## " section');
if (proseLines(sections).some(isTop)) fail('the spec description has a "# " heading');

const description = [
  intro,
  '# Guides',
  ...LAYOUT.guides.map((name) => guide(name)),
  '# Code examples',
  ...LAYOUT.examples.map((name) => guide(name)),
  '# API overview',
  sections,
  '# Data models',
  guide(LAYOUT.models, false),
].join('\n\n') + '\n';

const merged = { ...spec, info: { ...spec['info'], description } };
mkdirSync(dirname(join(root, MERGED)), { recursive: true });
writeFileSync(join(root, MERGED), JSON.stringify(merged, null, 2) + '\n');

// 2. Render with Redocly CLI.
execFileSync(
  join(root, 'node_modules', '.bin', 'redocly'),
  [
    'build-docs',
    MERGED,
    '--disableGoogleFont',
    '--theme.openapi.hideDownloadButton=true',
    '--theme.openapi.disableSearch=true',
    '--title',
    TITLE,
    '-o',
    RENDERED,
  ],
  {
    cwd: root,
    stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, REDOCLY_TELEMETRY: 'off', REDOCLY_SUPPRESS_UPDATE_NOTICE: 'true' },
  },
);
let page = readFileSync(join(root, RENDERED), 'utf8');

// 3. Post-process.
const redocVersion = JSON.parse(read('node_modules', 'redoc', 'package.json')).version;
const bundle = read('node_modules', 'redoc', 'bundles', 'redoc.standalone.js');
if (bundle.toLowerCase().includes('</script')) fail('the Redoc bundle contains a closing script tag');

const anchors = JSON.parse(read('build', 'legacy-anchors.json'));
const map = Object.fromEntries(anchors.map(({ old, target }) => [old, target]));
const redirect = read('build', 'anchor-redirects.js');
if (redirect.split(MAP_PLACEHOLDER).length !== 2) fail(`build/anchor-redirects.js must hold ${MAP_PLACEHOLDER} once`);
const script = once(redirect, MAP_PLACEHOLDER, JSON.stringify(map), 'the map placeholder');
if (script.toLowerCase().includes('</script')) fail('the redirect script contains a closing script tag');

page = once(page, '<html>', '<html lang="en">', '<html>');
page = once(
  page,
  `<script src="https://cdn.redocly.com/redoc/v${redocVersion}/bundles/redoc.standalone.js"></script>`,
  '<script>' + bundle + '</script>',
  'the Redoc script tag',
);
page = once(page, CHARSET, `${CHARSET}\n  <script>\n${script}</script>`, 'the charset tag');

// The page must hold exactly the composed spec.
const mark = 'const __redoc_state = ';
const start = page.indexOf(mark);
if (start < 0 || page.indexOf(mark, start + 1) >= 0) fail('expected the Redoc state exactly once');
const end = page.indexOf('\n', start);
const state = JSON.parse(page.slice(start + mark.length, end).replace(/;\s*$/, ''));
if (!isDeepStrictEqual(state.spec.data, JSON.parse(JSON.stringify(merged)))) {
  fail('the Redoc state does not hold the composed spec');
}

writeFileSync(join(root, 'index.html'), page);
copyFileSync(
  join(root, 'node_modules', 'redoc', 'bundles', 'redoc.standalone.js.LICENSE.txt'),
  join(root, 'redoc.standalone.js.LICENSE.txt'),
);
console.log(`build: wrote index.html (${Buffer.byteLength(page)} bytes)`);
