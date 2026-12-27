import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { format, resolveConfig } from 'prettier';
import path from 'node:path';

test('Prettier sorts Tailwind classes in Astro markup and tagged class strings', async () => {
  const filepath = path.resolve('src/components/format-preview.astro');
  const config = await resolveConfig(filepath);
  const input = `---
const tw = String.raw;
const shared = tw\`text-white p-4 flex bg-red-500\`;
---
<div class="text-white p-4 flex bg-red-500"></div>
<div class={shared}></div>
`;
  const result = await format(input, { ...config, filepath });
  assert.match(result, /tw`flex bg-red-500 p-4 text-white`/);
  assert.match(result, /class="flex bg-red-500 p-4 text-white"/);
});

test('Prettier keeps separate block elements on separate lines', async () => {
  const filepath = path.resolve('src/pages/index.astro');
  const config = await resolveConfig(filepath);
  const input = '<div>\n<p>Make it yours</p>\n<h2>Start here</h2>\n</div>\n';
  const result = await format(input, { ...config, filepath });
  assert.match(result, /<\/p>\n\s*<h2>/);
  assert.equal(await format(result, { ...config, filepath }), result);
});

test('Prettier keeps HTML closing tags intact when attributes wrap', async () => {
  const filepath = path.resolve('src/pages/index.astro');
  const config = await resolveConfig(filepath);
  const input = '<a class="text-white p-4 flex bg-red-500" href="/docs/">Read the docs</a>';
  const result = await format(input, { ...config, filepath, printWidth: 40 });
  assert.match(result, /class="flex bg-red-500 p-4 text-white"/);
  assert.match(result, /<\/a>/);
  assert.doesNotMatch(result, /<\/a\s*\n/);
});
