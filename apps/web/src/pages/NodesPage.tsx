import { A, useParams, useSearchParams } from "@solidjs/router";
import { createQuery } from "@tanstack/solid-query";
import { For, createSignal } from "solid-js";
import { nodeKinds } from "@worldbuilder/shared";
import { api } from "../lib/api";

export function NodesPage() {
  const params = useParams();
  const [searchParams] = useSearchParams();
  const worldId = () => params.worldId!;
  const initialSearch = Array.isArray(searchParams.search) ? searchParams.search[0] : searchParams.search;
  const [q, setQ] = createSignal(initialSearch ?? "");
  const [kind, setKind] = createSignal("");
  const query = () => {
    const values: Record<string, string> = {};
    if (q()) values.q = q();
    if (kind()) values.kind = kind();
    return values;
  };
  const nodes = createQuery(() => ({
    queryKey: ["nodes", worldId(), query()],
    queryFn: () => api.nodes(worldId(), query()),
  }));

  return (
    <div class="page">
      <header class="page-header">
        <div>
          <div class="page-kicker">Content</div>
          <h1>Nodes</h1>
          <p class="page-description">Browse characters, places, events, notes, and other world facts.</p>
        </div>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <A class="button" href={`/w/${worldId()}/nodes/new`}>
            New node
          </A>
          <A class="button" href={`/w/${worldId()}/extract`}>
            Extract from prose
          </A>
        </div>
      </header>
      <div class="toolbar-panel">
        <div class="field">
          <label for="node-search">Search</label>
          <input
            id="node-search"
            placeholder="Search nodes"
            value={q()}
            onInput={(event) => setQ(event.currentTarget.value)}
          />
        </div>
        <div class="field">
          <label for="node-kind-filter">Kind</label>
          <select id="node-kind-filter" value={kind()} onChange={(event) => setKind(event.currentTarget.value)}>
            <option value="">All kinds</option>
            <For each={nodeKinds}>{(item) => <option value={item}>{item}</option>}</For>
          </select>
        </div>
      </div>
      <div class="grid">
        <For each={nodes.data ?? []}>
          {(node) => (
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
    </div>
  );
}
