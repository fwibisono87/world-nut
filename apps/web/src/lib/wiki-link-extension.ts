import { Node, mergeAttributes } from "@tiptap/core";
import { Suggestion, type SuggestionOptions } from "@tiptap/suggestion";

export interface WikiLinkOptions {
  HTMLAttributes: Record<string, unknown>;
  suggestion: Omit<SuggestionOptions, "editor">;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    wikiLink: {
      setWikiLink: (target: string, display?: string) => ReturnType;
    };
  }
}

export const WikiLink = Node.create<WikiLinkOptions>({
  name: "wikiLink",
  group: "inline",
  inline: true,
  atom: true,

  addOptions() {
    return {
      HTMLAttributes: {},
      suggestion: {
        char: "[[",
        allowSpaces: true,
        items: () => [],
        render: () => ({ onStart: () => {}, onUpdate: () => {}, onKeyDown: () => false, onExit: () => {} })
      }
    };
  },

  addAttributes() {
    return {
      target: { default: null },
      display: { default: null }
    };
  },

  parseHTML() {
    return [{ tag: "span[data-wiki-link]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(this.options.HTMLAttributes, { "data-wiki-link": "" }, HTMLAttributes),
      HTMLAttributes.display ?? HTMLAttributes.target
    ];
  },

  addCommands() {
    return {
      setWikiLink:
        (target: string, display?: string) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: { target, display: display ?? target } })
    };
  },

  addNodeView() {
    return ({ node }) => {
      const span = document.createElement("span");
      span.setAttribute("data-wiki-link", "");
      span.textContent = node.attrs.display ?? node.attrs.target;
      span.style.color = "var(--cds-link-primary, #0f62fe)";
      span.style.cursor = "pointer";
      span.style.textDecoration = "underline";
      span.style.textDecorationStyle = "dotted";
      return { dom: span };
    };
  },

  markdownTokenName: "wikiLink",

  markdownTokenizer: {
    name: "wikiLink",
    level: "inline" as const,
    start: (src: string) => src.indexOf("[["),
    tokenize(src: string) {
      const match = src.match(/^\[\[([^\]]+)\]\]/);
      if (!match) return undefined;
      return {
        type: "wikiLink",
        raw: match[0],
        text: match[1]
      } as any;
    }
  },

  parseMarkdown(token: { text?: string }) {
    const raw = token.text ?? "";
    const pipe = raw.indexOf("|");
    const target = (pipe >= 0 ? raw.slice(0, pipe) : raw).trim();
    const display = (pipe >= 0 ? raw.slice(pipe + 1) : raw).trim();
    return { type: "wikiLink", attrs: { target, display } };
  },

  renderMarkdown(node) {
    const attrs = node.attrs ?? {};
    const target = (attrs as any).target ?? "";
    const display = (attrs as any).display ?? target;
    return `[[${target}${display !== target ? `|${display}` : ""}]]`;
  },

  addProseMirrorPlugins() {
    return [
      Suggestion({
        editor: this.editor,
        ...this.options.suggestion
      })
    ];
  }
});
