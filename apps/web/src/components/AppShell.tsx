import { A, useParams } from "@solidjs/router";
import type { ParentProps } from "solid-js";

export function AppShell(props: ParentProps) {
  const params = useParams();

  return (
    <div class="app">
      <header class="shell-header">
        <A class="shell-brand" href="/">Worldbuilder</A>
        <span class="shell-title">Story bible and timeline</span>
      </header>
      <div class="layout">
        <nav class="side-nav" aria-label="Primary">
          <A href="/">Worlds</A>
          {params.worldId && (
            <>
              <A href={`/w/${params.worldId}`}>Dashboard</A>
              <A href={`/w/${params.worldId}/nodes`}>Nodes</A>
              <A href={`/w/${params.worldId}/graph`}>Graph</A>
              <A href={`/w/${params.worldId}/timelines`}>Timelines</A>
              <A href={`/w/${params.worldId}/settings`}>Settings</A>
            </>
          )}
        </nav>
        <main class="main">{props.children}</main>
      </div>
    </div>
  );
}
