import { useParams } from "@solidjs/router";
import { createQuery } from "@tanstack/solid-query";
import { createSignal, For, Show } from "solid-js";
import { nodeKinds } from "@worldbuilder/shared";
import { GraphCanvas } from "../components/GraphCanvas";
import { api } from "../lib/api";

export function GraphPage() {
  const params = useParams();
  const worldId = () => params.worldId!;
  const [kind, setKind] = createSignal("");
  const [includeMentions, setIncludeMentions] = createSignal(false);
  const [relType, setRelType] = createSignal("");

  const relationTypes = createQuery(() => ({
    queryKey: ["relationTypes", worldId()],
    queryFn: () => api.relationTypes(worldId())
  }));

  const graphQuery = () => {
    const params = new URLSearchParams();
    if (kind()) params.set("kind", kind());
    if (relType()) params.set("relationType", relType());
    if (includeMentions()) params.set("includeMentions", "true");
    params.set("limit", "500");
    const text = params.toString();
    return text ? `?${text}` : "";
  };

  const graph = createQuery(() => ({
    queryKey: ["graph", worldId(), graphQuery()],
    queryFn: () => api.graph(worldId(), graphQuery())
  }));

  return (
    <div class="page">
      <header class="page-header">
        <div>
          <div class="page-kicker">Structure</div>
          <h1>Relationship Graph</h1>
          <p class="page-description">Explore the network of nodes and their typed connections.</p>
        </div>
      </header>

      <section class="toolbar-panel">
        <div class="field">
          <label for="graph-kind">Filter by kind</label>
          <select id="graph-kind" value={kind()} onChange={(e) => setKind(e.currentTarget.value)}>
            <option value="">All kinds</option>
            <For each={nodeKinds}>{(k) => <option value={k}>{k}</option>}</For>
          </select>
        </div>
        <div class="field">
          <label for="graph-reltype">Filter by relation type</label>
          <select id="graph-reltype" value={relType()} onChange={(e) => setRelType(e.currentTarget.value)}>
            <option value="">All types</option>
            <For each={relationTypes.data ?? []}>
              {(rt: any) => <option value={rt.id}>{rt.name}</option>}
            </For>
          </select>
        </div>
        <label style={{ display: "flex", "align-items": "center", gap: "0.375rem", "font-size": "0.875rem" }}>
          <input
            type="checkbox"
            checked={includeMentions()}
            onChange={(e) => setIncludeMentions(e.currentTarget.checked)}
          />
          Include mentions
        </label>
      </section>

      <Show
        when={graph.data && (graph.data!.nodes.length > 0 || graph.data!.edges.length > 0)}
        fallback={
          <div class="empty-state">
            {graph.isLoading ? "Loading graph…" : "No nodes or edges match the current filters."}
          </div>
        }
      >
        <section class="panel">
          <GraphCanvas
            nodes={graph.data!.nodes}
            edges={graph.data!.edges}
            worldId={worldId()}
          />
          <p class="muted" style={{ "margin-top": "0.5rem", "font-size": "0.75rem" }}>
            {graph.data!.nodes.length} nodes · {graph.data!.edges.length} edges — click a node to open it
          </p>
        </section>
      </Show>
    </div>
  );
}
