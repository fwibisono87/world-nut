import { A, useParams } from "@solidjs/router";
import { createQuery, createMutation, useQueryClient } from "@tanstack/solid-query";
import { createSignal, For, Show } from "solid-js";
import { AttributesPanel } from "../components/AttributesPanel";
import { RelationshipsPanel } from "../components/RelationshipsPanel";
import { MarkdownView } from "../components/MarkdownView";
import { api } from "../lib/api";

export function NodeDetail() {
  const params = useParams();
  const client = useQueryClient();
  const worldId = () => params.worldId!;
  const nodeId = () => params.nodeId!;
  const node = createQuery(() => ({ queryKey: ["node", nodeId()], queryFn: () => api.node(nodeId()) }));

  const aiStatus = createQuery(() => ({ queryKey: ["aiStatus"], queryFn: () => api.aiStatus() }));

  const [showWiki, setShowWiki] = createSignal(false);
  const [wikiMarkdown, setWikiMarkdown] = createSignal("");

  const genWiki = createMutation(() => ({
    mutationFn: (useLlm: boolean) => api.generateWikipedia(nodeId(), useLlm),
    onSuccess: (data: { markdown: string }) => setWikiMarkdown(data.markdown),
  }));

  const saveBody = createMutation(() => ({
    mutationFn: () => api.updateNode(nodeId(), { bodyMarkdown: wikiMarkdown() }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["node", nodeId()] });
      setShowWiki(false);
    },
  }));

  return (
    <div class="page">
      <header class="page-header">
        <div>
          <div class="page-kicker">{node.data?.node.kind ?? "Node"}</div>
          <h1>{node.data?.node.name ?? "Node"}</h1>
          <p class="page-description">{node.data?.node.summary ?? "No summary yet."}</p>
        </div>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button
            class="button"
            onclick={() => {
              setShowWiki(true);
              if (!wikiMarkdown()) genWiki.mutate(false);
            }}
          >
            Wikipedia article
          </button>
          <A class="button" href={`/w/${worldId()}/nodes/${nodeId()}/edit`}>
            Edit
          </A>
        </div>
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
                  "font-size": "0.8125rem",
                }}
              >
                <span
                  style={{
                    width: "0.5rem",
                    height: "0.5rem",
                    "border-radius": "50%",
                    background: tag.color ?? "#8d8d8d",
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

      <Show when={(node.data?.placements?.length ?? 0) > 0}>
        <section class="section">
          <h2>Appears on</h2>
          <div style={{ display: "flex", "flex-wrap": "wrap", gap: "0.5rem" }}>
            <For each={node.data?.placements ?? []}>
              {(p: any) => (
                <A
                  href={`/w/${worldId()}/timelines`}
                  style={{
                    display: "flex",
                    "align-items": "center",
                    gap: "0.375rem",
                    padding: "0.25rem 0.625rem",
                    background: "var(--cds-layer-02, #fff)",
                    border: "1px solid var(--cds-border-subtle-01, #e0e0e0)",
                    "font-size": "0.8125rem",
                    "text-decoration": "none",
                  }}
                >
                  <span
                    style={{
                      width: "0.5rem",
                      height: "0.5rem",
                      "border-radius": "50%",
                      background: p.timeline?.color ?? "#8d8d8d",
                    }}
                  />
                  {p.timeline?.name} · {p.formattedDate}
                </A>
              )}
            </For>
          </div>
        </section>
      </Show>

      <Show when={(node.data?.relationships?.length ?? 0) > 0}>
        <section class="section">
          <h2>Relationships</h2>
          <RelationshipsPanel nodeId={nodeId()} relationships={node.data?.relationships ?? []} />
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

      <Show when={showWiki()}>
        <div
          style={{
            position: "fixed",
            inset: "0",
            background: "rgba(0,0,0,0.4)",
            display: "flex",
            "align-items": "flex-start",
            "justify-content": "center",
            "z-index": "50",
            padding: "2rem",
            overflow: "auto",
          }}
          onclick={(e) => {
            if (e.target === e.currentTarget) setShowWiki(false);
          }}
        >
          <div class="panel" style={{ "max-width": "760px", width: "100%", background: "#fff" }}>
            <div
              style={{
                display: "flex",
                "justify-content": "space-between",
                "align-items": "center",
                "margin-bottom": "1rem",
              }}
            >
              <h2>Wikipedia article</h2>
              <button class="button" onclick={() => setShowWiki(false)}>
                Close
              </button>
            </div>
            <div style={{ display: "flex", gap: "0.5rem", "margin-bottom": "1rem" }}>
              <button class="button" onclick={() => genWiki.mutate(false)}>
                Regenerate template
              </button>
              <Show when={aiStatus.data?.configured}>
                <button class="button" onclick={() => genWiki.mutate(true)} disabled={genWiki.isPending}>
                  {genWiki.isPending ? "Generating…" : "Fill with AI"}
                </button>
              </Show>
              <button class="button" onclick={() => saveBody.mutate()} disabled={!wikiMarkdown()}>
                Save as page body
              </button>
            </div>
            <Show when={!aiStatus.data?.configured}>
              <p class="muted">Set LLM_API_KEY to enable AI generation.</p>
            </Show>
            <Show when={aiStatus.data?.configured}>
              <p class="muted">
                Privacy: “Fill with AI” sends this node’s content and linked context to {aiStatus.data?.providerHost}
                using {aiStatus.data?.model}.
              </p>
            </Show>
            <Show when={genWiki.isPending}>
              <p class="muted">Working…</p>
            </Show>
            <Show when={genWiki.error}>
              <p style={{ color: "#da1e28" }}>{(genWiki.error as Error)?.message}</p>
            </Show>
            <MarkdownView markdown={wikiMarkdown()} worldId={worldId()} />
          </div>
        </div>
      </Show>
    </div>
  );
}
