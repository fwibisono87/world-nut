import { A, useParams } from "@solidjs/router";
import type { ParentProps } from "solid-js";
import { QuickJump } from "./QuickJump";

export function AppShell(props: ParentProps) {
  const params = useParams();

  return (
    <div class="app">
      <header class="shell-header">
        <A class="shell-brand" href="/">Worldbuilder</A>
        <span class="shell-title">Story bible and timeline</span>
        {params.worldId && (
          <span style={{ "margin-left": "auto", "padding-right": "1rem", "font-size": "0.75rem", color: "#c6c6c6" }}>
            ⌘K to jump
          </span>
        )}
      </header>
      <div class="layout">
        <nav class="side-nav" aria-label="Primary">
          <A href="/">Worlds</A>
          {params.worldId && (
            <>
              <A href={`/w/${params.worldId}`}>Dashboard</A>
              <A href={`/w/${params.worldId}/nodes`}>Nodes</A>
              <A href={`/w/${params.worldId}/search`}>Search</A>
              <A href={`/w/${params.worldId}/graph`}>Graph</A>
              <A href={`/w/${params.worldId}/timelines`}>Timelines</A>
              <A href={`/w/${params.worldId}/settings`}>Settings</A>
            </>
          )}
        </nav>
        <main class="main">{props.children}</main>
      </div>
      <QuickJump />
    </div>
  );
}
