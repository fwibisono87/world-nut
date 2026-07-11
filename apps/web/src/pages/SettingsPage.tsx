import { useParams } from "@solidjs/router";
import { createMutation, createQuery, useQueryClient } from "@tanstack/solid-query";
import { createSignal, For, Show } from "solid-js";
import { api } from "../lib/api";

export function SettingsPage() {
  const params = useParams();
  const worldId = () => params.worldId!;

  const calendars = createQuery(() => ({
    queryKey: ["calendars", worldId()],
    queryFn: () => api.calendarSystems(worldId()),
  }));
  const relationTypes = createQuery(() => ({
    queryKey: ["relationTypes", worldId()],
    queryFn: () => api.relationTypes(worldId()),
  }));
  const worldTags = createQuery(() => ({ queryKey: ["tags", worldId()], queryFn: () => api.tags(worldId()) }));

  return (
    <div class="page">
      <header class="page-header">
        <div>
          <div class="page-kicker">World</div>
          <h1>Settings</h1>
          <p class="page-description">Manage calendars, relation types, tags, and data export/import.</p>
        </div>
      </header>

      <CalendarSection calendars={calendars.data ?? []} worldId={worldId()} />
      <RelationTypeSection types={relationTypes.data ?? []} worldId={worldId()} />
      <TagSection tags={worldTags.data ?? []} worldId={worldId()} />
      <ExportImportSection worldId={worldId()} />
    </div>
  );
}

function CalendarSection(props: { calendars: any[]; worldId: string }) {
  const client = useQueryClient();
  const [name, setName] = createSignal("");
  const [kind, setKind] = createSignal<"gregorian" | "custom">("gregorian");
  const [configJson, setConfigJson] = createSignal("{}");

  const create = createMutation(() => ({
    mutationFn: () => {
      let config = {};
      try {
        config = JSON.parse(configJson());
      } catch {
        throw new Error("Invalid JSON in config");
      }
      return api.createCalendarSystem(props.worldId, { name: name(), kind: kind(), config });
    },
    onSuccess: () => {
      setName("");
      setConfigJson("{}");
      client.invalidateQueries({ queryKey: ["calendars", props.worldId] });
    },
  }));

  return (
    <section class="panel">
      <h2>Calendar systems</h2>
      <div class="grid" style={{ "margin-bottom": "1rem" }}>
        <For each={props.calendars}>
          {(cal) => (
            <article class="tile">
              <small class="meta">{cal.kind}</small>
              <h3>{cal.name}</h3>
              <pre style={{ "font-size": "0.6875rem" }}>{JSON.stringify(cal.config, null, 2)}</pre>
            </article>
          )}
        </For>
      </div>
      <form
        class="toolbar-panel"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
      >
        <div class="field">
          <label>Name</label>
          <input value={name()} onInput={(e) => setName(e.currentTarget.value)} required />
        </div>
        <div class="field">
          <label>Kind</label>
          <select value={kind()} onChange={(e) => setKind(e.currentTarget.value as any)}>
            <option value="gregorian">Gregorian</option>
            <option value="custom">Custom</option>
          </select>
        </div>
        <Show when={kind() === "custom"}>
          <div class="field">
            <label>Config JSON</label>
            <textarea
              value={configJson()}
              onInput={(e) => setConfigJson(e.currentTarget.value)}
              style={{ "min-height": "4rem" }}
            />
          </div>
        </Show>
        <button type="submit">Add calendar</button>
      </form>
      <Show when={create.error}>
        <p style={{ color: "var(--cds-text-error,#da1e28)" }}>{String(create.error)}</p>
      </Show>
    </section>
  );
}

function RelationTypeSection(props: { types: any[]; worldId: string }) {
  const client = useQueryClient();
  const [name, setName] = createSignal("");
  const [inverseName, setInverseName] = createSignal("");
  const [directed, setDirected] = createSignal(true);

  const create = createMutation(() => ({
    mutationFn: () =>
      api.createRelationType(props.worldId, { name: name(), inverseName: inverseName(), directed: directed() }),
    onSuccess: () => {
      setName("");
      setInverseName("");
      client.invalidateQueries({ queryKey: ["relationTypes", props.worldId] });
    },
  }));

  return (
    <section class="panel">
      <h2>Relation types</h2>
      <div style={{ display: "grid", gap: "0.5rem", "margin-bottom": "1rem" }}>
        <For each={props.types}>
          {(rt) => (
            <div
              style={{
                display: "flex",
                gap: "0.5rem",
                "align-items": "center",
                padding: "0.375rem 0",
                "border-bottom": "1px solid var(--cds-border-subtle-01,#e0e0e0)",
              }}
            >
              <span style={{ flex: "1", "font-size": "0.875rem" }}>
                {rt.name} → {rt.inverseName}
              </span>
              <small class="meta">{rt.directed ? "directed" : "undirected"}</small>
              <Show when={rt.worldId}>
                <button
                  type="button"
                  class="button-ghost"
                  onClick={() =>
                    api
                      .deleteRelationType(rt.id)
                      .then(() => client.invalidateQueries({ queryKey: ["relationTypes", props.worldId] }))
                  }
                  style={{ color: "var(--cds-text-error,#da1e28)" }}
                >
                  ✕
                </button>
              </Show>
            </div>
          )}
        </For>
      </div>
      <form
        class="toolbar-panel"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
      >
        <div class="field">
          <label>Name</label>
          <input value={name()} onInput={(e) => setName(e.currentTarget.value)} required />
        </div>
        <div class="field">
          <label>Inverse name</label>
          <input value={inverseName()} onInput={(e) => setInverseName(e.currentTarget.value)} required />
        </div>
        <label style={{ display: "flex", "align-items": "center", gap: "0.375rem", "font-size": "0.875rem" }}>
          <input type="checkbox" checked={directed()} onChange={(e) => setDirected(e.currentTarget.checked)} /> Directed
        </label>
        <button type="submit">Add type</button>
      </form>
    </section>
  );
}

function TagSection(props: { tags: any[]; worldId: string }) {
  const client = useQueryClient();
  const [name, setName] = createSignal("");
  const [color, setColor] = createSignal("#0f62fe");

  const create = createMutation(() => ({
    mutationFn: () => api.createTag(props.worldId, { name: name(), color: color() }),
    onSuccess: () => {
      setName("");
      client.invalidateQueries({ queryKey: ["tags", props.worldId] });
    },
  }));

  return (
    <section class="panel">
      <h2>Tags</h2>
      <div style={{ display: "flex", "flex-wrap": "wrap", gap: "0.5rem", "margin-bottom": "1rem" }}>
        <For each={props.tags}>
          {(tag) => (
            <span
              style={{
                display: "flex",
                "align-items": "center",
                gap: "0.375rem",
                padding: "0.25rem 0.5rem",
                background: "var(--cds-layer-02,#fff)",
                border: "1px solid var(--cds-border-subtle-01,#e0e0e0)",
                "font-size": "0.8125rem",
              }}
            >
              <span
                style={{
                  width: "0.625rem",
                  height: "0.625rem",
                  "border-radius": "50%",
                  background: tag.color ?? "#8d8d8d",
                }}
              />
              {tag.name}
              <button
                type="button"
                class="button-ghost"
                onClick={() =>
                  api.deleteTag(tag.id).then(() => client.invalidateQueries({ queryKey: ["tags", props.worldId] }))
                }
                style={{
                  "min-width": "1rem",
                  padding: "0",
                  color: "var(--cds-text-error,#da1e28)",
                  "font-size": "0.75rem",
                }}
              >
                ✕
              </button>
            </span>
          )}
        </For>
      </div>
      <form
        class="toolbar-panel"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
      >
        <div class="field">
          <label>Tag name</label>
          <input value={name()} onInput={(e) => setName(e.currentTarget.value)} required />
        </div>
        <div class="field">
          <label>Color</label>
          <input type="color" value={color()} onInput={(e) => setColor(e.currentTarget.value)} />
        </div>
        <button type="submit">Add tag</button>
      </form>
    </section>
  );
}

function ExportImportSection(props: { worldId: string }) {
  const [importing, setImporting] = createSignal(false);
  const [importError, setImportError] = createSignal("");

  async function handleExport() {
    const bundle = await api.exportWorld(props.worldId);
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `world-${props.worldId}-export.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImport(e: Event) {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportError("");
    try {
      const text = await file.text();
      const bundle = JSON.parse(text);
      const world = (await api.importWorld(bundle)) as any;
      window.location.href = `/w/${world.id}`;
    } catch (err) {
      setImportError(String(err));
    } finally {
      setImporting(false);
    }
  }

  return (
    <section class="panel">
      <h2>Export / Import</h2>
      <div style={{ display: "flex", gap: "1rem", "align-items": "center" }}>
        <button type="button" onClick={handleExport}>
          Export world as JSON
        </button>
        <label class="button button-secondary" style={{ cursor: "pointer" }}>
          {importing() ? "Importing…" : "Import world from JSON"}
          <input type="file" accept=".json" onChange={handleImport} style={{ display: "none" }} />
        </label>
      </div>
      <Show when={importError()}>
        <p style={{ color: "var(--cds-text-error,#da1e28)", "margin-top": "0.5rem" }}>{importError()}</p>
      </Show>
    </section>
  );
}
