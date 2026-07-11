import { A, useNavigate } from "@solidjs/router";
import { createMutation, createQuery, useQueryClient } from "@tanstack/solid-query";
import { For, createSignal } from "solid-js";
import { api } from "../lib/api";

export function WorldsPage() {
  const [name, setName] = createSignal("");
  const navigate = useNavigate();
  const client = useQueryClient();
  const worlds = createQuery(() => ({ queryKey: ["worlds"], queryFn: api.worlds }));
  const create = createMutation(() => ({
    mutationFn: api.createWorld,
    onSuccess: (world) => {
      client.invalidateQueries({ queryKey: ["worlds"] });
      navigate(`/w/${world.id}`);
    },
  }));

  return (
    <div class="page">
      <header class="page-header">
        <div>
          <div class="page-kicker">Workspace</div>
          <h1>Worlds</h1>
          <p class="page-description">Create and open story worlds.</p>
        </div>
      </header>
      <form
        class="toolbar-panel"
        onSubmit={(event) => {
          event.preventDefault();
          create.mutate({ name: name() });
        }}
      >
        <div class="field">
          <label for="world-name">Name</label>
          <input id="world-name" value={name()} onInput={(event) => setName(event.currentTarget.value)} required />
        </div>
        <button type="submit">Create world</button>
      </form>
      <div class="grid">
        <For each={worlds.data ?? []}>
          {(world) => (
            <article class="tile">
              <h2>
                <A href={`/w/${world.id}`}>{world.name}</A>
              </h2>
              <p class="muted">{world.summary ?? "No summary yet."}</p>
            </article>
          )}
        </For>
      </div>
    </div>
  );
}
