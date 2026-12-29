import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync, copyFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkStringify from 'remark-stringify';
import remarkGfm from 'remark-gfm';

const siteRoot = fileURLToPath(new URL('../', import.meta.url));
const markdown = unified().use(remarkParse).use(remarkGfm).use(remarkStringify);
const slash = (value) => value.split(path.sep).join('/');
const encodePath = (value) => value.split('/').map(encodeURIComponent).join('/');

function walk(node, callback) {
  callback(node);
  for (const child of node.children ?? []) walk(child, callback);
}

const sentences = new Intl.Segmenter('en', { granularity: 'sentence' });
const descriptionLimit = 160;

function textContent(node) {
  if (node.type === 'text' || node.type === 'inlineCode') return node.value;
  if (node.type === 'break') return ' ';
  return (node.children ?? []).map(textContent).join('');
}

function introductoryDescription(tree) {
  for (const node of tree.children) {
    if (node.type !== 'paragraph') continue;
    // Skip standalone badges and navigation links before the introduction.
    if (node.children.every(child => ['link', 'linkReference', 'image', 'imageReference'].includes(child.type)
      || (child.type === 'text' && !/\p{L}/u.test(child.value)))) continue;
    const text = textContent(node).replace(/\s+/g, ' ').trim();
    if (!text) continue;
    if (text.length <= descriptionLimit) return text;

    // Prefer complete sentences, including when model names contain periods.
    let summary = '';
    for (const { index, segment } of sentences.segment(text)) {
      const candidate = text.slice(0, index + segment.length).trimEnd();
      if (candidate.length > descriptionLimit) break;
      summary = candidate;
    }
    if (summary) return summary;
    const end = text.lastIndexOf(' ', descriptionLimit - 1);
    if (end > 0) return text.slice(0, end) + '…';
  }
}

function git(directory, ...args) {
  try {
    return execFileSync('git', ['-C', directory, ...args], {
      encoding: 'utf8', timeout: 120_000,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  } catch (error) {
    const detail = error.stderr?.toString().trim() || error.message;
    throw new Error(`Git source operation failed (${args[0]}): ${detail}`);
  }
}

function listMarkdown(directory) {
  return readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((entry) => entry.isDirectory()
      ? listMarkdown(path.join(directory, entry.name))
      : entry.name.endsWith('.md') ? [path.join(directory, entry.name)] : []);
}

export function pageRoutes(sourceRoot, homePage) {
  const docsDirectory = path.join(sourceRoot, 'docs');
  const index = path.join(sourceRoot, 'docs/README.md');
  const sources = existsSync(index) ? [index] : [];
  if (homePage === 'index.md' && existsSync(path.join(sourceRoot, 'docs/index.md'))) {
    sources.push(path.join(sourceRoot, 'docs/index.md'));
  }
  for (const entry of readdirSync(docsDirectory, { withFileTypes: true })) {
    if (entry.isDirectory() && /^\d+-/.test(entry.name)) {
      sources.push(...listMarkdown(path.join(docsDirectory, entry.name)));
    }
  }
  if (homePage && !sources.includes(path.join(sourceRoot, 'docs', homePage))) {
    throw new Error(`Configured docs home page not found: ${homePage}`);
  }
  return new Map([...new Set(sources)].map((source) => {
    const relative = slash(path.relative(sourceRoot, source));
    if (homePage && relative === `docs/${homePage}`) return [relative, '/docs/'];
    if (homePage && relative === 'docs/README.md') return [relative, '/docs/documentation/'];
    const route = '/docs/' + relative.slice('docs/'.length).replace(/(?:^|\/)README\.md$/, '/').replace(/\.md$/, '/');
    return [relative, route.replace(/\/+/g, '/')];
  }));
}

// Parse Markdown so code blocks, inline code, reference links, and GFM tables
// retain their meaning. Only actual link/image destinations are rewritten.
export function transformDocument(content, sourceFile, { sourceRoot, routes, browserUrl, commit, editBranch, descriptionOverride }) {
  const tree = markdown.parse(content);
  const first = tree.children[0];
  const hasTitle = first?.type === 'heading' && first.depth === 1;
  const title = hasTitle ? textContent(first) : path.basename(sourceFile, '.md')
    .replace(/[-_]/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
  if (hasTitle) tree.children.shift();
  const description = descriptionOverride?.trim() || introductoryDescription(tree);
  const assets = new Map();
  const missingNodes = new Set();
  const missingReferences = new Set();
  const imageReferences = new Set();
  walk(tree, (node) => {
    if (node.type === 'imageReference') imageReferences.add(node.identifier);
  });
  walk(tree, (node) => {
    if (!['link', 'image', 'definition'].includes(node.type)) return;
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#|\?)/i.test(node.url)) return;
    const [, encoded, suffix] = node.url.match(/^([^?#]*)(.*)$/);
    if (!encoded) return;
    const decoded = decodeURIComponent(encoded);
    let absolute = path.resolve(sourceRoot, decoded.startsWith('/') ? '.' + decoded : path.join(path.dirname(sourceFile), decoded));
    const isImage = node.type === 'image' || (node.type === 'definition' && imageReferences.has(node.identifier));
    // Authors may omit .md in links. Resolve only existing Markdown files and
    // leave image paths and explicit extensions untouched.
    if (!isImage && !existsSync(absolute) && !path.extname(absolute) && existsSync(`${absolute}.md`)) {
      absolute += '.md';
    }
    const relative = slash(path.relative(sourceRoot, absolute));
    if (relative.startsWith('../') || path.isAbsolute(relative)) {
      throw new Error(`${sourceFile}: out-of-repository link: ${node.url}`);
    }
    if (!existsSync(absolute) || (isImage && !statSync(absolute).isFile())) {
      missingNodes.add(node);
      if (node.type === 'definition') missingReferences.add(node.identifier);
      return;
    }
    if (routes.has(relative)) {
      node.url = routes.get(relative) + suffix;
    } else if (isImage) {
      const target = '/docs-assets/' + encodePath(relative);
      assets.set(relative, absolute);
      node.url = target + suffix;
    } else {
      const kind = statSync(absolute).isDirectory() ? 'tree' : 'blob';
      node.url = `${browserUrl}/${kind}/${commit}/${encodePath(relative)}${suffix}`;
    }
  });
  // Keep readable link labels and image alt text, including reference-style
  // uses, without emitting links to pages or assets that no longer exist.
  function removeMissing(node) {
    if (!node.children) return;
    node.children = node.children.flatMap((child) => {
      if (child.type === 'definition' && missingNodes.has(child)) return [];
      if (missingNodes.has(child) || (['linkReference', 'imageReference'].includes(child.type) && missingReferences.has(child.identifier))) {
        if (child.children) {
          removeMissing(child);
          return child.children;
        }
        return child.alt ? [{ type: 'text', value: child.alt }] : [];
      }
      removeMissing(child);
      return [child];
    });
  }
  removeMissing(tree);
  const editUrl = `${browserUrl}/edit/${encodePath(editBranch)}/${encodePath(sourceFile)}`;
  const frontmatter = [
    `title: ${JSON.stringify(title)}`,
    description && `description: ${JSON.stringify(description)}`,
    `editUrl: ${JSON.stringify(editUrl)}`,
  ].filter(Boolean).join('\n');
  return {
    content: `---\n${frontmatter}\n---\n\n<!-- Generated from the CLI repository. Edit the source, then run pnpm docs:sync. -->\n\n${markdown.stringify(tree)}`,
    assets,
  };
}

export function resolveSource(config, { root = siteRoot, env = process.env, remote = false } = {}) {
  // An explicit remote build always uses the pinned commit.
  const sibling = path.resolve(root, '../lvx');
  const explicit = env.CLI_DOCS_DIR && path.resolve(root, env.CLI_DOCS_DIR);
  if (!remote && !env.CLI_DOCS_REF && (explicit || (!env.CI && existsSync(sibling)))) {
    const directory = explicit || sibling;
    if (!existsSync(path.join(directory, 'docs')) || !statSync(path.join(directory, 'docs')).isDirectory()) {
      throw new Error(`CLI docs not found in ${directory}; check CLI_DOCS_DIR`);
    }
    return { directory, commit: git(directory, 'rev-parse', 'HEAD'), dirty: Boolean(git(directory, 'status', '--porcelain', '--', 'docs')) };
  }
  const ref = env.CLI_DOCS_REF || config.ref;
  if (!/^[a-f\d]{40}$/i.test(ref)) throw new Error('docs-source.json ref / CLI_DOCS_REF must be a full 40-character Git commit SHA');
  const directory = path.join(root, '.cache/cli-docs');
  mkdirSync(directory, { recursive: true });
  if (!existsSync(path.join(directory, '.git'))) git(directory, 'init');
  const remotes = git(directory, 'remote').split('\n');
  if (remotes.includes('origin')) git(directory, 'remote', 'set-url', 'origin', config.repository);
  else git(directory, 'remote', 'add', 'origin', config.repository);
  git(directory, 'fetch', '--depth=1', 'origin', ref);
  git(directory, 'checkout', '--detach', '--force', 'FETCH_HEAD');
  return { directory, commit: git(directory, 'rev-parse', 'HEAD'), dirty: false };
}

export function syncDocs({ root = siteRoot, env = process.env, remote = false } = {}) {
  const config = JSON.parse(readFileSync(path.join(root, 'docs-source.json'), 'utf8'));
  const overridesFile = path.join(root, 'docs-descriptions.json');
  const overrides = existsSync(overridesFile) ? JSON.parse(readFileSync(overridesFile, 'utf8')) : {};
  const source = resolveSource(config, { root, env, remote });
  const routes = pageRoutes(source.directory, config.homePage);
  const documents = [];
  const assets = new Map();
  for (const [sourceFile, route] of routes) {
    const result = transformDocument(readFileSync(path.join(source.directory, sourceFile), 'utf8'), sourceFile, {
      sourceRoot: source.directory, routes, browserUrl: config.browserUrl,
      commit: source.commit, editBranch: config.editBranch,
      descriptionOverride: overrides[sourceFile],
    });
    documents.push({ route, content: result.content });
    for (const [relative, absolute] of result.assets) assets.set(relative, absolute);
  }
  // Validate everything before replacing the generated area. Marketing content
  // lives outside this directory and is never removed by the importer.
  const output = path.join(root, 'src/content/docs/docs');
  const assetOutput = path.join(root, 'public/docs-assets');
  rmSync(output, { recursive: true, force: true });
  rmSync(assetOutput, { recursive: true, force: true });
  for (const { route, content } of documents) {
    const target = route === '/docs/'
      ? path.join(output, 'index.md')
      : path.join(root, 'src/content/docs', `${route.replace(/\/$/, '')}.md`);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, content);
  }
  for (const [relative, absolute] of assets) {
    const target = path.join(assetOutput, relative);
    mkdirSync(path.dirname(target), { recursive: true });
    copyFileSync(absolute, target);
  }
  const manifest = { repository: config.browserUrl, commit: source.commit, dirty: source.dirty, files: [...routes.keys()] };
  mkdirSync(path.join(root, 'public'), { recursive: true });
  writeFileSync(path.join(root, 'public/docs-source.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`Imported ${routes.size} CLI docs from ${source.commit}${source.dirty ? ' (local docs changes)' : ''}.`);
  return manifest;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== '--remote')) {
    console.error('Usage: node scripts/sync-cli-docs.mjs [--remote]');
    process.exitCode = 1;
  } else {
    try { syncDocs({ remote: args.includes('--remote') }); }
    catch (error) { console.error(`Docs import failed: ${error.message}`); process.exitCode = 1; }
  }
}
