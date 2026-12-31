# LVX Deploy website

This repository builds the [LVX Deploy](https://github.com/lvx-deploy/lvx)
website with Astro and Starlight. It contains the marketing pages, site
navigation, styles, and the importer for the CLI's technical guides.

## Run locally

Use Git, Node.js 24, and the pnpm version in [package.json](package.json).
From the root of this repository, run the following commands.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the local URL printed by Astro. A standalone checkout fetches the public
CLI commit pinned in [docs-source.json](docs-source.json). You need network
access for that fetch. Running the website requires no AWS credentials.

## Where to make changes

| Change                          | Source                                                                       |
| ------------------------------- | ---------------------------------------------------------------------------- |
| Homepage and Why LVX Deploy     | `src/pages/` and `src/components/`                                           |
| Navigation and layout           | `src/components/layout/` and `src/layouts/`                                  |
| Documentation theme and sidebar | `src/components/docs/`, `src/sidebar-labels.ts`, and `astro.config.mjs`      |
| Styles                          | `src/styles/`                                                                |
| Import rules and tests          | `scripts/`                                                                   |
| Technical guides                | [CLI documentation source](https://github.com/lvx-deploy/lvx/tree/main/docs) |

## Contributing

Report website issues here with the affected URL and steps to reproduce.
For technical guide corrections, [open an issue in the CLI repository](https://github.com/lvx-deploy/lvx/issues/new?template=documentation.md).
For vulnerabilities, follow the [CLI security policy](https://github.com/lvx-deploy/lvx/blob/main/SECURITY.md).

Before opening a pull request, run `pnpm test` and `pnpm build`. Include
screenshots for visual changes and add tests for changes to the importer.

## Preview documentation changes

For local development, the importer automatically uses a CLI checkout at
`../lvx` when present, including uncommitted documentation changes. To use a
different checkout, set `CLI_DOCS_DIR` in your shell before starting the site.

```sh
export CLI_DOCS_DIR=/path/to/lvx
pnpm dev
```

After editing a guide, run `pnpm docs:sync` in another terminal with the same
source settings. Astro picks up the generated files. To preview a specific
remote revision instead, set `CLI_DOCS_REF` to a full 40-character commit SHA.

The importer maps `docs/index.md` to `/docs/` and publishes Markdown in
numbered top-level folders under `docs/`. If present, `docs/README.md` appears
at `/docs/documentation/`. The importer rewrites links between guides and
links back to the CLI repository for other source files.

Each sync replaces `src/content/docs/docs/`, `public/docs-assets/`, and
`public/docs-source.json`. Edit the original source files. Git ignores the
generated copies.

## Documentation descriptions

The importer uses the first prose paragraph of each guide for search and social
previews. It keeps link labels and inline code as plain text, favors complete
sentences, and shortens generated descriptions to at most 160 characters.
Starlight uses the site description when a guide has no suitable paragraph.

If a summary needs more context, add a plain-text description to
[`docs-descriptions.json`](docs-descriptions.json) using the guide's path in
the CLI repository, such as `docs/03-guides/deploy-resume.md`. Run
`pnpm docs:sync` to preview the change. CI checks the pinned guides for missing
or duplicate descriptions and reports overrides that no longer match a guide.

## Test and build

```sh
pnpm test
pnpm build
pnpm preview
```

The tests cover formatting and the importer. The build syncs guides, checks
Astro types, and writes the static site to `dist/`. Run `pnpm check` for
a type check without a full build.

## Reproduce a release

To update the published guides, set `ref` in [docs-source.json](docs-source.json)
to a reviewed commit available in the public CLI repository. Leave
`CLI_DOCS_REF` unset to use that pin.

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm build:release
```

The release build fetches the remote revision into `.cache/cli-docs/` even
when a local checkout exists. Verify the commit and imported file list in
`dist/docs-source.json`. The build does not publish the site.

## License and attribution

Copyright © 2026 Lucas Verdante.

- **Website code** — The original source code for this site, including Astro
  components, styles and build scripts, is licensed under the
  [Apache License 2.0](LICENSE).
- **Technical documentation** — Guides imported from
  [lvx-deploy/lvx](https://github.com/lvx-deploy/lvx) retain the CLI
  repository’s [Apache License 2.0](https://github.com/lvx-deploy/lvx/blob/main/LICENSE).
- **Marketing copy and branding** — All rights reserved in the original
  marketing copy, LVX Deploy logos, wordmark and favicon. These materials are
  excluded from the website code license, including when embedded in a component.
- **Third-party assets** — Icons, illustrations, animations and provider and
  model logos remain subject to their respective owners’ terms.

The [Lucide and Feather license notices](src/assets/icons/lucide/LICENSE)
cover the bundled Lucide icons. The gopher artwork is based on
[Renee French’s original Go Gopher design](https://go.dev/brand), licensed
under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
