import { A, useParams } from "@solidjs/router";
import { createQuery } from "@tanstack/solid-query";
import { For } from "solid-js";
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
      <section class="section">
        <MarkdownView markdown={node.data?.node.bodyMarkdown} worldId={worldId()} />
      </section>
      <section class="section">
        <h2>Attributes</h2>
        <pre>{JSON.stringify(node.data?.node.attributes ?? {}, null, 2)}</pre>
      </section>
      <section class="section">
        <h2>Backlinks</h2>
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
      </section>
    </div>
  );
}
