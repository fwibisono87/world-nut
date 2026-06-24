import type { SuggestionOptions, SuggestionProps, SuggestionKeyDownProps } from "@tiptap/suggestion";

type SearchItem = { id: string; name: string; slug: string; kind: string };

export function createWikiLinkSuggestion(
  searchFn: (query: string) => Promise<SearchItem[]>,
  onCreateNode?: (name: string) => Promise<SearchItem | null>
): Omit<SuggestionOptions<SearchItem>, "editor"> {
  return {
    char: "[[",
    allowSpaces: true,

    items: async ({ query }) => {
      if (!query || query.length < 1) return [];
      try {
        const results = await searchFn(query);
        return results.slice(0, 8);
      } catch {
        return [];
      }
    },

    command: ({ editor, range, props: item }) => {
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .setWikiLink(item.slug, item.name)
        .run();
    },

    render: () => {
      let container: HTMLDivElement | null = null;
      let selectedIndex = 0;
      let currentItems: SearchItem[] = [];
      let currentCommand: ((item: SearchItem) => void) | null = null;
      let currentQuery = "";

      function hasCreateRow() {
        return !!onCreateNode && currentQuery.length > 0;
      }

      function totalItems() {
        return currentItems.length + (hasCreateRow() ? 1 : 0);
      }

      function destroyPopup() {
        container?.remove();
        container = null;
        selectedIndex = 0;
      }

      return {
        onStart: (props: SuggestionProps<SearchItem>) => {
          selectedIndex = 0;
          currentItems = props.items;
          currentCommand = props.command;
          currentQuery = props.query;
          destroyPopup();

          container = document.createElement("div");
          container.className = "wiki-link-popup";
          container.style.cssText =
            "position:absolute;z-index:100;background:var(--cds-layer-01,#f4f4f4);border:1px solid var(--cds-border-subtle-01,#e0e0e0);box-shadow:0 4px 8px rgba(0,0,0,0.12);max-height:16rem;overflow-y:auto;min-width:14rem;font-size:0.875rem;";

          renderItems(props);
          document.body.appendChild(container);
          positionPopup(props);
        },

        onUpdate: (props: SuggestionProps<SearchItem>) => {
          currentItems = props.items;
          currentCommand = props.command;
          currentQuery = props.query;
          selectedIndex = Math.min(selectedIndex, totalItems() - 1);
          if (!container) {
            container = document.createElement("div");
            container.className = "wiki-link-popup";
            container.style.cssText =
              "position:absolute;z-index:100;background:var(--cds-layer-01,#f4f4f4);border:1px solid var(--cds-border-subtle-01,#e0e0e0);box-shadow:0 4px 8px rgba(0,0,0,0.12);max-height:16rem;overflow-y:auto;min-width:14rem;font-size:0.875rem;";
            document.body.appendChild(container);
          }
          renderItems(props);
          positionPopup(props);
        },

        onKeyDown: (props: SuggestionKeyDownProps) => {
          if (!container) return false;

          if (props.event.key === "ArrowDown") {
            selectedIndex = Math.min(selectedIndex + 1, totalItems() - 1);
            highlightItems();
            return true;
          }
          if (props.event.key === "ArrowUp") {
            selectedIndex = Math.max(selectedIndex - 1, 0);
            highlightItems();
            return true;
          }
          if (props.event.key === "Enter") {
            if (hasCreateRow() && selectedIndex === currentItems.length) {
              handleCreate();
            } else {
              const item = currentItems[selectedIndex];
              if (item && currentCommand) {
                currentCommand(item);
              }
            }
            return true;
          }
          if (props.event.key === "Escape") {
            destroyPopup();
            return true;
          }
          return false;
        },

        onExit: () => {
          destroyPopup();
        }
      };

      async function handleCreate() {
        if (!onCreateNode || !currentCommand) return;
        const created = await onCreateNode(currentQuery);
        if (created) {
          currentCommand(created);
        }
      }

      function positionPopup(props: SuggestionProps<SearchItem>) {
        if (!container || !props.clientRect) return;
        const rect = props.clientRect();
        if (rect) {
          container.style.left = `${rect.left + window.scrollX}px`;
          container.style.top = `${rect.bottom + window.scrollY}px`;
        }
      }

      function renderItems(props: SuggestionProps<SearchItem>) {
        if (!container) return;
        container.innerHTML = "";

        if (props.items.length === 0 && !hasCreateRow()) {
          const empty = document.createElement("div");
          empty.style.cssText = "padding:0.5rem 1rem;color:var(--cds-text-secondary,#525252);";
          empty.textContent = "No results";
          container.appendChild(empty);
          return;
        }

        props.items.forEach((item, index) => {
          const row = document.createElement("button");
          row.type = "button";
          row.style.cssText =
            "display:flex;align-items:center;gap:0.5rem;width:100%;padding:0.5rem 1rem;border:none;background:transparent;cursor:pointer;text-align:left;font:inherit;font-size:0.875rem;color:var(--cds-text-primary,#161616);";
          if (index === selectedIndex) {
            row.style.background = "var(--cds-layer-hover-01,#e8e8e8)";
          }

          const kind = document.createElement("small");
          kind.style.cssText = "color:var(--cds-text-secondary,#525252);font-size:0.75rem;min-width:4rem;";
          kind.textContent = item.kind;

          const nameSpan = document.createElement("span");
          nameSpan.textContent = item.name;

          row.appendChild(kind);
          row.appendChild(nameSpan);

          row.addEventListener("mouseenter", () => {
            selectedIndex = index;
            highlightItems();
          });
          row.addEventListener("click", (e) => {
            e.preventDefault();
            props.command(item);
          });

          container!.appendChild(row);
        });

        if (hasCreateRow()) {
          if (props.items.length > 0) {
            const sep = document.createElement("div");
            sep.style.cssText = "height:1px;background:var(--cds-border-subtle-01,#e0e0e0);margin:0.25rem 0;";
            container.appendChild(sep);
          }

          const createRow = document.createElement("button");
          createRow.type = "button";
          createRow.style.cssText =
            "display:flex;align-items:center;width:100%;padding:0.5rem 1rem;border:none;background:transparent;cursor:pointer;text-align:left;font:inherit;font-size:0.875rem;color:var(--cds-link-primary,#0f62fe);";
          if (selectedIndex === props.items.length) {
            createRow.style.background = "var(--cds-layer-hover-01,#e8e8e8)";
          }
          createRow.textContent = `+ Create "${currentQuery}"`;
          createRow.addEventListener("mouseenter", () => {
            selectedIndex = props.items.length;
            highlightItems();
          });
          createRow.addEventListener("click", (e) => {
            e.preventDefault();
            handleCreate();
          });
          container.appendChild(createRow);
        }
      }

      function highlightItems() {
        if (!container) return;
        const buttons = container.querySelectorAll("button");
        buttons.forEach((btn, i) => {
          (btn as HTMLButtonElement).style.background =
            i === selectedIndex ? "var(--cds-layer-hover-01,#e8e8e8)" : "transparent";
        });
      }
    }
  };
}
