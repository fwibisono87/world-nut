import { A, useParams } from "@solidjs/router";
import { createQuery } from "@tanstack/solid-query";
import { For, Show, createSignal } from "solid-js";
import { nodeKinds } from "@worldbuilder/shared";
import { api } from "../lib/api";

export function SearchPage() {
  const params = useParams();
  const worldId = () => params.worldId!;
  const [q, setQ] = createSignal("");
  const [kind, setKind] = createSignal("");

  const results = createQuery(() => ({
    queryKey: ["search", worldId(), q(), kind()],
    queryFn: () => api.search(worldId(), q()),
    enabled: q().length > 0
  }));

  return (
    <div class="page">
      <header class="page-header">
        <div>
          <div class="page-kicker">Search</div>
          <h1>Search nodes</h1>
          <p class="page-description">Full-text search across all node names, summaries, and bodies.</p>
        </div>
      </header>
      <div class="toolbar-panel">
        <div class="field" style={{ flex: "1" }}>
          <label for="search-q">Query</label>
          <input
            id="search-q"
            value={q()}
            onInput={(e) => setQ(e.currentTarget.value)}
            placeholder="Search nodes…"
          />
        </div>
        <div class="field">
          <label for="search-kind">Kind</label>
          <select id="search-kind" value={kind()} onChange={(e) => setKind(e.currentTarget.value)}>
            <option value="">All kinds</option>
            <For each={nodeKinds}>{(k) => <option value={k}>{k}</option>}</For>
          </select>
        </div>
      </div>
      <Show when={q().length > 0}>
        <div class="grid">
          <For each={results.data ?? []}>
            {(node: any) => (
              <article class="tile">
                <small class="meta">{node.kind}</small>
                <h2>
                  <A href={`/w/${worldId()}/nodes/${node.id}`}>{node.name}</A>
                </h2>
                <p class="muted">{node.summary ?? "No summary yet."}</p>
              </article>
            )}
          </For>
        </div>
        <Show when={(results.data ?? []).length === 0 && !results.isLoading}>
          <div class="empty-state">No results found for "{q()}".</div>
        </Show>
      </Show>
    </div>
  );
}
