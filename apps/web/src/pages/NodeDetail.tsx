import { A, useParams } from "@solidjs/router";
import { createQuery } from "@tanstack/solid-query";
import { For, Show } from "solid-js";
import { AttributesPanel } from "../components/AttributesPanel";
import { RelationshipsPanel } from "../components/RelationshipsPanel";
import { MarkdownView } from "../components/MarkdownView";
import { api } from "../lib/api";

export function NodeDetail() {
  const params = useParams();
  const worldId = () => params.worldId!;
  const nodeId = () => params.nodeId!;
  const node = createQuery(() => ({ queryKey: ["node", nodeId()], queryFn: () => api.node(nodeId()) }));

  return (
    <div class="page">
      <header class="page-header">
        <div>
          <div class="page-kicker">{node.data?.node.kind ?? "Node"}</div>
          <h1>{node.data?.node.name ?? "Node"}</h1>
          <p class="page-description">{node.data?.node.summary ?? "No summary yet."}</p>
        </div>
        <A class="button" href={`/w/${worldId()}/nodes/${nodeId()}/edit`}>Edit</A>
      </header>

      <Show when={(node.data?.tags?.length ?? 0) > 0}>
        <div style={{ display: "flex", "flex-wrap": "wrap", gap: "0.375rem" }}>
          <For each={node.data?.tags ?? []}>
            {(tag: any) => (
              <span
                style={{
                  display: "flex",
                  "align-items": "center",
                  gap: "0.25rem",
                  padding: "0.1875rem 0.5rem",
                  background: "var(--cds-layer-02, #fff)",
                  border: "1px solid var(--cds-border-subtle-01, #e0e0e0)",
                  "font-size": "0.8125rem"
                }}
              >
                <span
                  style={{
                    width: "0.5rem",
                    height: "0.5rem",
                    "border-radius": "50%",
                    background: tag.color ?? "#8d8d8d"
                  }}
                />
                {tag.name}
              </span>
            )}
          </For>
        </div>
      </Show>

      <section class="section">
        <MarkdownView
          markdown={node.data?.node.bodyMarkdown}
          worldId={worldId()}
          mentionsResolved={node.data?.mentionsResolved}
        />
      </section>

      <section class="section">
        <h2>Attributes</h2>
        <AttributesPanel
          kind={(node.data?.node.kind ?? "note") as any}
          attributes={(node.data?.node.attributes ?? {}) as Record<string, unknown>}
          worldId={worldId()}
        />
      </section>

      <Show when={(node.data?.relationships?.length ?? 0) > 0}>
        <section class="section">
          <h2>Relationships</h2>
          <RelationshipsPanel
            nodeId={nodeId()}
            relationships={node.data?.relationships ?? []}
          />
        </section>
      </Show>

      <section class="section">
        <h2>Backlinks</h2>
        <Show when={(node.data?.backlinks?.length ?? 0) > 0} fallback={<p class="muted">No backlinks yet.</p>}>
          <div class="grid">
            <For each={node.data?.backlinks ?? []}>
              {(backlink) => (
                <article class="tile">
                  <small class="meta">{backlink.label}</small>
                  <h3>
                    <A href={`/w/${worldId()}/nodes/${backlink.node.id}`}>{backlink.node.name}</A>
                  </h3>
                  <p class="muted">{backlink.via}</p>
                </article>
              )}
            </For>
          </div>
        </Show>
      </section>
    </div>
  );
}
