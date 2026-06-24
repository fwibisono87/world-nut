import { onCleanup, onMount, createSignal, createEffect } from "solid-js";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import { WikiLink } from "../lib/wiki-link-extension";
import { createWikiLinkSuggestion } from "../lib/wiki-link-suggestion";

interface TipTapEditorProps {
  value: string;
  onChange: (markdown: string) => void;
  searchFn: (query: string) => Promise<Array<{ id: string; name: string; slug: string; kind: string }>>;
  onCreateNode?: (name: string) => Promise<{ id: string; name: string; slug: string; kind: string } | null>;
  placeholder?: string;
}

export function TipTapEditor(props: TipTapEditorProps) {
  let editorRef!: HTMLDivElement;
  const [editor, setEditor] = createSignal<Editor | null>(null);
  const [isFocused, setIsFocused] = createSignal(false);
  let skipNextSync = false;

  onMount(() => {
    const ed = new Editor({
      element: editorRef,
      extensions: [
        StarterKit.configure({
          heading: { levels: [1, 2, 3] }
        }),
        Markdown.configure({}),
        WikiLink.configure({
          HTMLAttributes: { class: "wiki-link" },
          suggestion: createWikiLinkSuggestion(props.searchFn, props.onCreateNode)
        })
      ],
      content: props.value,
      editorProps: {
        attributes: {
          style:
            "min-height:12rem;padding:0.75rem 1rem;outline:none;font-family:inherit;font-size:0.875rem;line-height:1.5;color:var(--cds-text-primary,#161616);",
          "data-placeholder": props.placeholder ?? "Write here… use [[ to link nodes"
        }
      },
      onUpdate: ({ editor: e }) => {
        skipNextSync = true;
        const storage = e.storage.markdown as unknown as { getMarkdown: () => string };
        props.onChange(storage.getMarkdown());
      },
      onFocus: () => setIsFocused(true),
      onBlur: () => setIsFocused(false)
    });

    ed.commands.setContent(props.value);
    setEditor(ed);
  });

  createEffect(() => {
    const md = props.value;
    const ed = editor();
    if (!ed) return;
    if (skipNextSync) {
      skipNextSync = false;
      return;
    }
    const storage = ed.storage.markdown as unknown as { getMarkdown: () => string };
    if (md !== storage.getMarkdown()) {
      ed.commands.setContent(md, { emitUpdate: false });
    }
  });

  onCleanup(() => {
    editor()?.destroy();
  });

  return (
    <div
      style={{
        border: isFocused() ? "2px solid var(--cds-focus,#0f62fe)" : "1px solid var(--cds-border-strong-01,#8d8d8d)",
        "border-bottom": "1px solid var(--cds-border-strong-01,#8d8d8d)",
        background: "var(--cds-field-01,#f4f4f4)",
        transition: "border-color 0.15s"
      }}
    >
      <TipTapToolbar editor={editor()} />
      <div ref={editorRef} />
    </div>
  );
}

function TipTapToolbar(props: { editor: Editor | null }) {
  const btnStyle =
    "display:inline-flex;align-items:center;justify-content:center;min-width:2rem;height:2rem;border:none;background:transparent;cursor:pointer;font-size:0.875rem;color:var(--cds-text-primary,#161616);font-weight:600;";
  const activeStyle = btnStyle + "background:var(--cds-layer-active,#d0d0d0);";
  const sepStyle = "width:1px;height:1.5rem;background:var(--cds-border-subtle-01,#e0e0e0);margin:0 0.25rem;";

  function btn(label: string, action: () => void, isActive?: () => boolean) {
    return (
      <button
        type="button"
        style={isActive?.() ? activeStyle : btnStyle}
        onClick={(e) => {
          e.preventDefault();
          action();
        }}
        onMouseEnter={(e) => (e.currentTarget.style.background = "var(--cds-layer-hover-01,#e8e8e8)")}
        onMouseLeave={(e) =>
          (e.currentTarget.style.background = isActive?.() ? "var(--cds-layer-active,#d0d0d0)" : "transparent")
        }
      >
        {label}
      </button>
    );
  }

  return (
    <div
      style={{
        display: "flex",
        "align-items": "center",
        gap: "0.125rem",
        padding: "0.25rem 0.5rem",
        "border-bottom": "1px solid var(--cds-border-subtle-01,#e0e0e0)",
        background: "var(--cds-layer-02,#ffffff)"
      }}
    >
      {btn("B", () => props.editor?.chain().focus().toggleBold().run(), () => props.editor?.isActive("bold") ?? false)}
      {btn(
        "I",
        () => props.editor?.chain().focus().toggleItalic().run(),
        () => props.editor?.isActive("italic") ?? false
      )}
      {btn(
        "S",
        () => props.editor?.chain().focus().toggleStrike().run(),
        () => props.editor?.isActive("strike") ?? false
      )}
      <div style={sepStyle} />
      {btn(
        "H1",
        () => props.editor?.chain().focus().toggleHeading({ level: 1 }).run(),
        () => props.editor?.isActive("heading", { level: 1 }) ?? false
      )}
      {btn(
        "H2",
        () => props.editor?.chain().focus().toggleHeading({ level: 2 }).run(),
        () => props.editor?.isActive("heading", { level: 2 }) ?? false
      )}
      {btn(
        "H3",
        () => props.editor?.chain().focus().toggleHeading({ level: 3 }).run(),
        () => props.editor?.isActive("heading", { level: 3 }) ?? false
      )}
      <div style={sepStyle} />
      {btn(
        "UL",
        () => props.editor?.chain().focus().toggleBulletList().run(),
        () => props.editor?.isActive("bulletList") ?? false
      )}
      {btn(
        "OL",
        () => props.editor?.chain().focus().toggleOrderedList().run(),
        () => props.editor?.isActive("orderedList") ?? false
      )}
      {btn("—", () => props.editor?.chain().focus().setHorizontalRule().run())}
      <div style={sepStyle} />
      {btn(
        "\u275D",
        () => props.editor?.chain().focus().toggleBlockquote().run(),
        () => props.editor?.isActive("blockquote") ?? false
      )}
      {btn(
        "</>",
        () => props.editor?.chain().focus().toggleCodeBlock().run(),
        () => props.editor?.isActive("codeBlock") ?? false
      )}
      <div style={sepStyle} />
      {btn("\u21A9", () => props.editor?.chain().focus().undo().run())}
      {btn("\u21AA", () => props.editor?.chain().focus().redo().run())}
    </div>
  );
}
