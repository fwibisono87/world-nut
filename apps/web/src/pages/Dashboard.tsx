import { A, useParams } from "@solidjs/router";
import { createQuery } from "@tanstack/solid-query";
import { api } from "../lib/api";

export function Dashboard() {
  const params = useParams();
  const worldId = () => params.worldId!;
  const world = createQuery(() => ({ queryKey: ["world", worldId()], queryFn: () => api.world(worldId()) }));
  const nodes = createQuery(() => ({
    queryKey: ["nodes", worldId()],
    queryFn: () => api.nodes(worldId(), { limit: "8" }),
  }));

  return (
    <div class="page">
      <header class="page-header">
        <div>
          <div class="page-kicker">World</div>
          <h1>{world.data?.name ?? "World"}</h1>
          <p class="page-description">
            {world.data?.summary ?? "Build out the story bible from nodes, relationships, and timelines."}
          </p>
        </div>
        <div class="toolbar">
          <A class="button" href={`/w/${worldId()}/nodes/new`}>
            Create node
          </A>
          <A class="button button-secondary" href={`/w/${worldId()}/timelines`}>
            Open timelines
          </A>
        </div>
      </header>
      <section class="section">
        <div class="section-header">
          <h2>Recently edited</h2>
        </div>
        <div class="grid">
          {(nodes.data ?? []).map((node) => (
            <article class="tile">
              <small class="meta">{node.kind}</small>
              <h3>
                <A href={`/w/${worldId()}/nodes/${node.id}`}>{node.name}</A>
              </h3>
              <p class="muted">{node.summary ?? "No summary yet."}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
