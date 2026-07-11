import { A, useParams } from "@solidjs/router";
import type { ParentProps } from "solid-js";
import { QuickJump } from "./QuickJump";

export function AppShell(props: ParentProps) {
  const params = useParams();

  return (
    <div class="min-h-screen bg-cds-background">
      <header class="sticky top-0 z-10 flex items-center h-12 bg-[var(--cds-background-inverse,#161616)] text-[var(--cds-text-inverse,#ffffff)]">
        <A
          class="flex items-center h-12 px-4 text-sm font-semibold tracking-normal text-[var(--cds-text-inverse,#ffffff)] hover:no-underline hover:bg-[#393939]"
          href="/"
        >
          Worldbuilder
        </A>
        <span class="px-4 text-sm text-[#c6c6c6]">Story bible and timeline</span>
        {params.worldId && <span class="ml-auto pr-4 text-xs text-[#c6c6c6]">⌘K to jump</span>}
      </header>
      <div class="grid grid-cols-[16rem_minmax(0,1fr)] min-h-[calc(100vh-3rem)] max-md:block">
        <nav
          class="bg-cds-layer-01 border-r border-cds-border-subtle py-4 max-md:flex max-md:overflow-x-auto max-md:h-12 max-md:py-0 max-md:border-r-0 max-md:border-b"
          aria-label="Primary"
        >
          <A
            href="/"
            class="flex items-center min-h-8 px-4 text-sm text-cds-text-secondary no-underline hover:bg-cds-layer-hover hover:text-cds-text-primary max-md:min-h-12 max-md:whitespace-nowrap"
          >
            Worlds
          </A>
          {params.worldId && (
            <>
              <A
                href={`/w/${params.worldId}`}
                class="flex items-center min-h-8 px-4 text-sm text-cds-text-secondary no-underline hover:bg-cds-layer-hover hover:text-cds-text-primary max-md:min-h-12 max-md:whitespace-nowrap"
              >
                Dashboard
              </A>
              <A
                href={`/w/${params.worldId}/nodes`}
                class="flex items-center min-h-8 px-4 text-sm text-cds-text-secondary no-underline hover:bg-cds-layer-hover hover:text-cds-text-primary max-md:min-h-12 max-md:whitespace-nowrap"
              >
                Nodes
              </A>
              <A
                href={`/w/${params.worldId}/search`}
                class="flex items-center min-h-8 px-4 text-sm text-cds-text-secondary no-underline hover:bg-cds-layer-hover hover:text-cds-text-primary max-md:min-h-12 max-md:whitespace-nowrap"
              >
                Search
              </A>
              <A
                href={`/w/${params.worldId}/graph`}
                class="flex items-center min-h-8 px-4 text-sm text-cds-text-secondary no-underline hover:bg-cds-layer-hover hover:text-cds-text-primary max-md:min-h-12 max-md:whitespace-nowrap"
              >
                Graph
              </A>
              <A
                href={`/w/${params.worldId}/timelines`}
                class="flex items-center min-h-8 px-4 text-sm text-cds-text-secondary no-underline hover:bg-cds-layer-hover hover:text-cds-text-primary max-md:min-h-12 max-md:whitespace-nowrap"
              >
                Timelines
              </A>
              <A
                href={`/w/${params.worldId}/settings`}
                class="flex items-center min-h-8 px-4 text-sm text-cds-text-secondary no-underline hover:bg-cds-layer-hover hover:text-cds-text-primary max-md:min-h-12 max-md:whitespace-nowrap"
              >
                Settings
              </A>
            </>
          )}
        </nav>
        <main class="min-w-0 p-8 max-md:p-4">{props.children}</main>
      </div>
      <QuickJump />
    </div>
  );
}
