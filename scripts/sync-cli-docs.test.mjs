import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { pageRoutes, resolveSource, syncDocs, transformDocument } from './sync-cli-docs.mjs';

function fixture(t) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'lvx-docs-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const section of ['01-getting-started', '03-guides', '05-reference', 'internal']) mkdirSync(path.join(root, 'docs', section), { recursive: true });
  writeFileSync(path.join(root, 'docs/README.md'), '# Documentation\n');
  writeFileSync(path.join(root, 'docs/01-getting-started/start.md'), '# Start\n');
  writeFileSync(path.join(root, 'docs/05-reference/commands.md'), '# Commands\n');
  writeFileSync(path.join(root, 'docs/03-guides/setup.md'), '# Setup\n');
  writeFileSync(path.join(root, 'docs/internal/private.md'), '# Private\n');
  writeFileSync(path.join(root, 'CONTRIBUTING.md'), '# Contributing\n');
  writeFileSync(path.join(root, 'docs/03-guides/diagram.svg'), '<svg/>');
  return root;
}

function options(root) {
  return { sourceRoot: root, routes: pageRoutes(root), browserUrl: 'https://github.com/example/cli', commit: 'a'.repeat(40), editBranch: 'main' };
}

test('describes the first prose paragraph using readable Markdown text', (t) => {
  const content = [
    '# Setup', '![Diagram](diagram.svg)', '[Home](../README.md) | [Login](#login)',
    '## Login', '```sh\nlvx --help\n```',
    'Run **`lvx plan`** with [AWS](https://aws.amazon.com/)  \ncredentials.\nCheck the "Region" field.',
    'More information.',
  ].join('\n\n');
  const result = transformDocument(content, 'docs/03-guides/setup.md', options(fixture(t)));
  const description = JSON.parse(result.content.match(/^description: (.+)$/m)[1]);
  assert.equal(description, 'Run lvx plan with AWS credentials. Check the "Region" field.');
  assert.match(result.content, /\[AWS\]\(https:\/\/aws.amazon.com\/\)/);
});

test('keeps whole sentences and shortens long opening sentences at word boundaries', (t) => {
  const config = options(fixture(t));
  const describe = (text) => {
    const result = transformDocument(text, 'docs/03-guides/setup.md', config);
    return JSON.parse(result.content.match(/^description: (.+)$/m)[1]);
  };
  const start = 'Deploy Qwen2.5-0.5B. Send a chat request.';
  assert.equal(describe(start + ' ' + 'More details '.repeat(20)), start);
  assert.equal(describe('Deployment '.repeat(20)), 'Deployment '.repeat(14).trimEnd() + '…');
});

test('leaves the Starlight fallback in place when there is no prose', (t) => {
  const content = '# Setup\n\n![Diagram](diagram.svg)\n\n```sh\nlvx plan\n```';
  const result = transformDocument(content, 'docs/03-guides/setup.md', options(fixture(t)));
  assert.doesNotMatch(result.content, /^description:/m);
});

test('imports only public sections and maps the docs index', (t) => {
  const routes = pageRoutes(fixture(t));
  assert.equal(routes.get('docs/README.md'), '/docs/');
  assert.equal(routes.get('docs/03-guides/setup.md'), '/docs/03-guides/setup/');
  assert.equal(routes.has('docs/internal/private.md'), false);
});

test('maps the docs root index to the home and preserves the repository index', (t) => {
  const root = fixture(t);
  writeFileSync(path.join(root, 'docs/index.md'), '# Home\n');
  const routes = pageRoutes(root, 'index.md');
  assert.equal(routes.get('docs/index.md'), '/docs/');
  assert.equal(routes.get('docs/01-getting-started/start.md'), '/docs/01-getting-started/start/');
  assert.equal(routes.get('docs/README.md'), '/docs/documentation/');
  const result = transformDocument('# Setup\n\n[Home](../index.md) [Index](../README.md)', 'docs/03-guides/setup.md', { ...options(root), routes });
  assert.match(result.content, /\[Home\]\(\/docs\/\)/);
  assert.match(result.content, /\[Index\]\(\/docs\/documentation\/\)/);
  assert.throws(() => pageRoutes(root, 'missing.md'), /home page not found/);
});

test('discovers numbered folders and excludes unnumbered content', (t) => {
  const root = fixture(t);
  mkdirSync(path.join(root, 'docs/06-new/nested'), { recursive: true });
  writeFileSync(path.join(root, 'docs/06-new/nested/page.md'), '# New page\n');
  writeFileSync(path.join(root, 'docs/07-not-a-folder.md'), '# Not a folder\n');
  const routes = pageRoutes(root);
  assert.equal(routes.get('docs/06-new/nested/page.md'), '/docs/06-new/nested/page/');
  assert.equal(routes.has('docs/internal/private.md'), false);
  assert.equal(routes.has('docs/07-not-a-folder.md'), false);
  assert.match(transformDocument('# Title\n\n[Private](../internal/private.md)', 'docs/03-guides/setup.md', { ...options(root), routes }).content, /\/blob\/a{40}\/docs\/internal\/private\.md/);
});

test('resolves extensionless Markdown links to published pages and repository files', (t) => {
  const root = fixture(t);
  const result = transformDocument('# Title\n\n[Setup](../03-guides/setup?view=full#login) [Private][ref]\n\n[ref]: ../internal/private#options', 'docs/01-getting-started/start.md', options(root));
  assert.match(result.content, /\[Setup\]\(\/docs\/03-guides\/setup\/\?view=full#login\)/);
  assert.match(result.content, /\[ref\]: https:\/\/github\.com\/example\/cli\/blob\/a{40}\/docs\/internal\/private\.md#options/);
});

test('rewrites inline/reference links and images, preserving tables and code examples', (t) => {
  const root = fixture(t);
  const content = '# My `title`\n\n[Setup](setup.md#login) [Index](../README.md) [Contributor](../../CONTRIBUTING.md)\n\n[Reference][setup]\n\n[setup]: setup.md?mode=one#login\n\n![Diagram](diagram.svg)\n\n| Name | Link |\n| --- | --- |\n| Setup | [Setup](setup.md) |\n\n`[Keep](missing.md)`\n\n```md\n[Keep](missing.md)\n```\n';
  const result = transformDocument(content, 'docs/03-guides/setup.md', options(root));
  assert.match(result.content, /title: "My title"/);
  assert.doesNotMatch(result.content, /^# My/m);
  assert.match(result.content, /\/docs\/03-guides\/setup\/#login/);
  assert.match(result.content, /\[Index\]\(\/docs\/\)/);
  assert.match(result.content, /\/blob\/a{40}\/CONTRIBUTING\.md/);
  assert.match(result.content, /\[setup\]: \/docs\/03-guides\/setup\/\?mode=one#login/);
  assert.match(result.content, /!\[Diagram\]\(\/docs-assets\/docs\/03-guides\/diagram\.svg\)/);
  assert.equal(result.assets.size, 1);
  assert.match(result.content, /\| Name/);
  assert.match(result.content, /```md\n\[Keep\]\(missing.md\)\n```/);
});

test('omits missing links and images while preserving their text', (t) => {
  const root = fixture(t);
  const content = '# Title\n\n[**Missing**](missing.md) ![Diagram](missing.svg) [Reference][ref] ![Chart][img]\n\n[ref]: gone.md\n[img]: gone.svg\n';
  const result = transformDocument(content, 'docs/03-guides/setup.md', options(root));
  assert.match(result.content, /\*\*Missing\*\* Diagram Reference Chart/);
  assert.doesNotMatch(result.content, /missing\.md|missing\.svg|gone\.md|gone\.svg/);
  assert.throws(() => transformDocument('# Title\n\n[Bad](../../../outside.md)', 'docs/03-guides/setup.md', options(root)), /out-of-repository/);
});

test('leaves external URLs and fragment-only links unchanged', (t) => {
  const root = fixture(t);
  const result = transformDocument('# Title\n\n[External](https://example.com/x.md) [Anchor](#section) [Email](mailto:hello@example.com)', 'docs/03-guides/setup.md', options(root));
  assert.match(result.content, /https:\/\/example.com\/x.md/);
  assert.match(result.content, /\(#section\)/);
  assert.match(result.content, /mailto:hello@example.com/);
});

test('derives missing titles from filenames and requires an immutable remote revision', (t) => {
  const root = fixture(t);
  assert.match(transformDocument('No title', 'docs/05-reference/resource-tags.md', options(root)).content, /title: "Resource Tags"/);
  assert.throws(() => resolveSource({ ref: 'main' }, { root, env: {}, remote: true }), /40-character/);
});

test('release import fetches pinned source without a sibling and removes stale generated pages', (t) => {
  const source = fixture(t);
  const git = (...args) => execFileSync('git', ['-C', source, ...args], { encoding: 'utf8' }).trim();
  git('init', '--quiet'); git('add', '.');
  git('-c', 'user.name=Docs Test', '-c', 'user.email=docs-test@example.invalid', 'commit', '--quiet', '-m', 'fixture');
  const commit = git('rev-parse', 'HEAD');
  const site = path.join(source, 'site');
  mkdirSync(path.join(site, 'src/content/docs/docs/stale'), { recursive: true });
  writeFileSync(path.join(site, 'src/content/docs/docs/stale/index.md'), 'old');
  mkdirSync(path.join(site, 'src/pages'), { recursive: true });
  writeFileSync(path.join(site, 'src/pages/index.astro'), 'Marketing stays');
  writeFileSync(path.join(site, 'docs-source.json'), JSON.stringify({ repository: source, browserUrl: 'https://github.com/example/cli', ref: commit, editBranch: 'main' }));
  const manifest = syncDocs({ root: site, env: {}, remote: true });
  assert.equal(manifest.commit, commit);
  assert.equal(manifest.dirty, false);
  assert.equal(readFileSync(path.join(site, 'src/pages/index.astro'), 'utf8'), 'Marketing stays');
  assert.throws(() => readFileSync(path.join(site, 'src/content/docs/docs/stale/index.md')));
  assert.match(readFileSync(path.join(site, 'src/content/docs/docs/index.md'), 'utf8'), /title: "Documentation"/);
  assert.match(readFileSync(path.join(site, 'src/content/docs/docs/03-guides/setup.md'), 'utf8'), /title: "Setup"/);
  // A second fetch must reuse the cache and produce identical provenance.
  assert.deepEqual(syncDocs({ root: site, env: {}, remote: true }), manifest);
});

test('an explicit local checkout includes uncommitted edits, including in CI', (t) => {
  const source = fixture(t);
  const git = (...args) => execFileSync('git', ['-C', source, ...args], { encoding: 'utf8' }).trim();
  git('init', '--quiet'); git('add', '.');
  git('-c', 'user.name=Docs Test', '-c', 'user.email=docs-test@example.invalid', 'commit', '--quiet', '-m', 'fixture');
  const commit = git('rev-parse', 'HEAD');
  writeFileSync(path.join(source, 'docs/03-guides/setup.md'), '# Updated setup\n\nLocal edit.\n');
  const site = path.join(source, 'website');
  mkdirSync(site);
  writeFileSync(path.join(site, 'docs-source.json'), JSON.stringify({ repository: 'unused', browserUrl: 'https://github.com/example/cli', ref: 'unused', editBranch: 'main' }));
  writeFileSync(path.join(site, 'docs-descriptions.json'), JSON.stringify({ 'docs/03-guides/setup.md': 'Custom setup description.' }));
  const manifest = syncDocs({ root: site, env: { CI: 'true', CLI_DOCS_DIR: source } });
  assert.equal(manifest.commit, commit);
  assert.equal(manifest.dirty, true);
  const page = readFileSync(path.join(site, 'src/content/docs/docs/03-guides/setup.md'), 'utf8');
  assert.match(page, /^description: "Custom setup description\."$/m);
  assert.match(page, /Local edit/);
});

test('local development uses the sibling lvx checkout by default', (t) => {
  const workspace = fixture(t);
  const source = path.join(workspace, 'lvx');
  const site = path.join(workspace, 'website');
  mkdirSync(path.join(source, 'docs'), { recursive: true });
  mkdirSync(site);
  const git = (...args) => execFileSync('git', ['-C', source, ...args], { encoding: 'utf8' }).trim();
  git('init', '--quiet');
  git('-c', 'user.name=Docs Test', '-c', 'user.email=docs-test@example.invalid', 'commit', '--quiet', '--allow-empty', '-m', 'fixture');
  writeFileSync(path.join(source, 'docs/index.md'), '# Uncommitted guide');
  assert.deepEqual(resolveSource({}, { root: site, env: {} }), {
    directory: source, commit: git('rev-parse', 'HEAD'), dirty: true,
  });
});
