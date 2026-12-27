import { defineRouteMiddleware } from "@astrojs/starlight/route-data";
import type { StarlightRouteData } from "@astrojs/starlight/route-data";

type SidebarEntry = StarlightRouteData["sidebar"][number];

function formatGroups(entries: SidebarEntry[]): SidebarEntry[] {
  return entries.map((entry) => {
    if (entry.type !== "group") return entry;
    return {
      ...entry,
      label:
        "autogenerate" in entry && entry.autogenerate.directory === "docs"
          ? entry.label
              .replace(/-+/g, " ")
              .replace(/^(\d+)\s+/, "$1. ")
              .replace(/\b\w/g, (letter) => letter.toUpperCase())
          : entry.label,
      entries: formatGroups(entry.entries),
    };
  });
}

export const onRequest = defineRouteMiddleware((context) => {
  const route = context.locals.starlightRoute;
  route.sidebar = formatGroups(route.sidebar);
});
