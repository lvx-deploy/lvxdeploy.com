// @ts-check
import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";
import mermaid from "astro-mermaid";
import tailwindcss from "@tailwindcss/vite";
import { terminalTheme } from "./src/components/terminal/terminal-transcript.ts";

export default defineConfig({
  site: "https://lvxdeploy.com",
  trailingSlash: "always",
  redirects: {
    "/docs/03-guides/compute-types/": "/docs/03-guides/instance-types/",
    "/docs/03-guides/aws-resource-tagging/": "/docs/05-references/aws-resource-tagging/",
    "/docs/03-guides/plan-deploy-operation-order/":
      "/docs/05-references/plan-deploy-operation-order/",
    "/docs/03-guides/tested-deployments/": "/docs/05-references/tested-deployments/",
    "/docs/04-advanced/understanding-terminal-output/": "/docs/05-references/cli-output/",
  },
  integrations: [
    mermaid({ theme: "dark", autoTheme: false, enableLog: false }),
    starlight({
      title: "LVX Deploy",
      disable404Route: true,
      description:
        "Deploy Hugging Face text-generation models to AWS as authenticated vLLM APIs.",
      customCss: ["./src/styles/starlight.css"],
      expressiveCode: {
        useDarkModeMediaQuery: false,
        customizeTheme(theme) {
          // Expressive Code adjusts these colors in place for each background.
          theme.settings = structuredClone(terminalTheme.settings);
          theme.fg = theme.colors["editor.foreground"] =
            terminalTheme.colors["editor.foreground"];
        },
      },
      components: {
        SiteTitle: "./src/components/docs/DocsSiteTitle.astro",
        SocialIcons: "./src/components/docs/DocsGitHubLink.astro",
        ThemeProvider: "./src/components/docs/NoThemeSwitch.astro",
        ThemeSelect: "./src/components/docs/NoThemeSwitch.astro",
      },
      routeMiddleware: "./src/sidebar-labels.ts",
      sidebar: [{ autogenerate: { directory: "docs" } }],
      tableOfContents: { maxHeadingLevel: 4 },
    }),
  ],
  vite: { plugins: [tailwindcss()] },
});
