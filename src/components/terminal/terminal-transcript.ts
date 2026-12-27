export const terminalPalette = {
  background: "#000",
  foreground: "#fff",
  comment: "#777",
  constant: "#f89",
  command: "#fe6",
  string: "#fb8",
  variable: "#d8b5ff",
  heading: "#d8b5ff",
  context: "#888",
  hint: "#80e8ff",
  unchanged: "#aaa",
  changed: "#fe6",
  added: "#92e6a7",
  warning: "#fe6",
  prompt: "#f90",
} as const;

export const terminalTheme = {
  name: "lvx-terminal",
  type: "dark" as const,
  colors: {
    "editor.background": terminalPalette.background,
    "editor.foreground": terminalPalette.foreground,
  },
  settings: [
    { scope: ["comment"], settings: { foreground: terminalPalette.comment } },
    { scope: ["constant"], settings: { foreground: terminalPalette.constant } },
    {
      scope: ["entity.name.command", "support.function"],
      settings: { foreground: terminalPalette.command },
    },
    { scope: ["string"], settings: { foreground: terminalPalette.string } },
    {
      scope: ["string.unquoted"],
      settings: { foreground: terminalPalette.foreground },
    },
    { scope: ["variable"], settings: { foreground: terminalPalette.variable } },
  ],
};

type TerminalColor = keyof typeof terminalPalette | `#${string}`;
type ColoredText = { text: string; color: TerminalColor };
export type TerminalText = string | readonly (string | ColoredText)[];

export type TerminalEntry = (
  | { kind: "command" | "note"; text: TerminalText }
  | { kind: "output"; lines: readonly TerminalText[] }
) & { pauseBeforeMs?: number };

export function paint(text: string, color: TerminalColor): ColoredText {
  return { text, color };
}
