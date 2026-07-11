import { useNavigate, useParams } from "@solidjs/router";
import { createResource, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { api } from "../lib/api";

export function QuickJump() {
  const params = useParams();
  const navigate = useNavigate();
  const worldId = () => params.worldId;
  const [open, setOpen] = createSignal(false);
  const [query, setQuery] = createSignal("");
  const [selectedIndex, setSelectedIndex] = createSignal(0);

  const [results] = createResource(
    () => (open() ? { q: query(), wid: worldId() } : null),
    async (key) => {
      if (!key.wid || !key.q || key.q.length < 1) return [];
      return api.search(key.wid, key.q);
    },
  );

  function handleKeyDown(e: KeyboardEvent) {
    if ((e.metaKey || e.ctrlKey) && e.key === "k") {
      e.preventDefault();
      setOpen((prev) => !prev);
      setQuery("");
      setSelectedIndex(0);
    }
    if (!open()) return;

    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(i + 1, (results()?.length ?? 1) - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const item = results()?.[selectedIndex()] as any;
      if (item && worldId()) {
        navigate(`/w/${worldId()}/nodes/${item.id}`);
        setOpen(false);
      }
    }
  }

  onMount(() => {
    document.addEventListener("keydown", handleKeyDown);
  });

  onCleanup(() => {
    document.removeEventListener("keydown", handleKeyDown);
  });

  return (
    <Show when={open()}>
      <div
        style={{
          position: "fixed",
          inset: "0",
          "z-index": "1000",
          background: "rgba(0,0,0,0.4)",
          display: "flex",
          "align-items": "flex-start",
          "justify-content": "center",
          "padding-top": "20vh",
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) setOpen(false);
        }}
      >
        <div
          style={{
            width: "32rem",
            "max-width": "90vw",
            background: "var(--cds-layer-01, #f4f4f4)",
            border: "1px solid var(--cds-border-subtle-01, #e0e0e0)",
            "box-shadow": "0 8px 24px rgba(0,0,0,0.2)",
          }}
        >
          <input
            value={query()}
            onInput={(e) => {
              setQuery(e.currentTarget.value);
              setSelectedIndex(0);
            }}
            placeholder="Jump to node…"
            aria-label="Jump to node"
            autofocus
            style={{
              width: "100%",
              "min-height": "3rem",
              padding: "0 1rem",
              border: "none",
              "border-bottom": "1px solid var(--cds-border-subtle-01, #e0e0e0)",
              background: "transparent",
              "font-size": "1rem",
              outline: "none",
            }}
          />
          <div style={{ "max-height": "20rem", overflow: "auto" }}>
            <Show when={(results()?.length ?? 0) > 0}>
              <For each={results() ?? []}>
                {(node: any, i) => (
                  <button
                    type="button"
                    onClick={() => {
                      navigate(`/w/${worldId()}/nodes/${node.id}`);
                      setOpen(false);
                    }}
                    style={{
                      display: "flex",
                      gap: "0.5rem",
                      width: "100%",
                      padding: "0.625rem 1rem",
                      border: "none",
                      background: i() === selectedIndex() ? "var(--cds-layer-hover-01, #e8e8e8)" : "transparent",
                      cursor: "pointer",
                      "text-align": "left",
                      font: "inherit",
                      "font-size": "0.875rem",
                    }}
                  >
                    <small
                      style={{
                        color: "var(--cds-text-secondary,#525252)",
                        "font-size": "0.75rem",
                        "min-width": "4rem",
                      }}
                    >
                      {node.kind}
                    </small>
                    <span>{node.name}</span>
                  </button>
                )}
              </For>
            </Show>
            <Show when={query().length > 0 && (results()?.length ?? 0) === 0 && !results.loading}>
              <div style={{ padding: "1rem", color: "var(--cds-text-secondary,#525252)", "font-size": "0.875rem" }}>
                No results
              </div>
            </Show>
          </div>
          <div
            style={{
              padding: "0.375rem 1rem",
              "border-top": "1px solid var(--cds-border-subtle-01, #e0e0e0)",
              "font-size": "0.6875rem",
              color: "var(--cds-text-secondary,#525252)",
            }}
          >
            ↑↓ navigate · Enter open · Esc close
          </div>
        </div>
      </div>
    </Show>
  );
}
