# LVX Deploy website agent guide

This Astro + Starlight repository owns the website, including marketing,
branding, styles, navigation, and the documentation importer. If the shared
workspace guide at `../AGENTS.md` exists, read it for cross-project workflows.

Technical guides belong in [lvx-deploy/lvx](https://github.com/lvx-deploy/lvx/tree/main/docs).
Use a sibling checkout at `../lvx` or set `CLI_DOCS_DIR` to preview local edits.
A standalone checkout fetches the public revision in `docs-source.json`.
Never hand-edit `src/content/docs/docs/`, `public/docs-assets/`, or
`public/docs-source.json`. The importer replaces these ignored files.

Align claims with the [supported inference guide](https://github.com/lvx-deploy/lvx/blob/main/docs/03-guides/supported-inference.md)
at the imported revision. Only AWS is currently supported. Keep internal notes,
plans, and qualification records out of the public page import. Send CLI
contributions and technical guide edits to the CLI repository.

## Development

Use `pnpm install --frozen-lockfile`, `pnpm docs:sync`, `pnpm test`, and
`pnpm build` from this repository. Re-sync after CLI Markdown changes; a running
Astro server will then update. `pnpm build:release` verifies the pinned remote
source without relying on a sibling checkout. See README.md for source overrides
and pinned builds.

When starting the dev server, use background mode after syncing:

```bash
pnpm docs:sync
pnpm exec astro dev --background
```

Manage it with `pnpm exec astro dev stop`, `pnpm exec astro dev status`, and
`pnpm exec astro dev logs`.

Before publishing, verify that `docs-source.json` points to the intended
public CLI commit and run `pnpm build:release` with `CLI_DOCS_REF` unset.
Check `dist/docs-source.json` against the pin. Keep URL and revision changes
reviewable. Pushing, publishing, or changing AWS resources requires explicit
authorization.

## Astro documentation

Consult the official guides before working on related tasks:

- Routing: https://docs.astro.build/en/guides/routing/
- Components: https://docs.astro.build/en/basics/astro-components/
- Content collections: https://docs.astro.build/en/guides/content-collections/
- Styling: https://docs.astro.build/en/guides/styling/
- Starlight: https://starlight.astro.build/
