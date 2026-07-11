import { createSignal, For, Show, createResource } from "solid-js";
import { createMutation, useQueryClient } from "@tanstack/solid-query";
import { api } from "../lib/api";

interface RelationshipEditorProps {
  worldId: string;
  nodeId: string;
  nodeKind: string;
  relationTypes: any[];
  onCreated?: () => void;
}

export function RelationshipEditor(props: RelationshipEditorProps) {
  const client = useQueryClient();
  const [targetQuery, setTargetQuery] = createSignal("");
  const [selectedTarget, setSelectedTarget] = createSignal<{ id: string; name: string } | null>(null);
  const [typeId, setTypeId] = createSignal("");
  const [note, setNote] = createSignal("");

  const [searchResults] = createResource(targetQuery, async (q) => {
    if (!q || q.length < 1) return [];
    return api.search(props.worldId, q);
  });

  const filteredTypes = () =>
    props.relationTypes.filter((rt: any) => {
      if (rt.sourceKind && rt.sourceKind !== props.nodeKind) return false;
      return true;
    });

  const targetTypeKind = () => {
    const rt = props.relationTypes.find((r: any) => r.id === typeId());
    return rt?.targetKind ?? null;
  };

  const create = createMutation(() => ({
    mutationFn: async () => {
      const target = selectedTarget();
      if (!target) throw new Error("Select a target node");
      if (!typeId()) throw new Error("Select a relation type");
      return api.createRelationship({
        sourceNodeId: props.nodeId,
        targetNodeId: target.id,
        relationTypeId: typeId(),
        note: note() || null,
      });
    },
    onSuccess: () => {
      setSelectedTarget(null);
      setTargetQuery("");
      setTypeId("");
      setNote("");
      client.invalidateQueries({ queryKey: ["node", props.nodeId] });
      props.onCreated?.();
    },
  }));

  return (
    <div style={{ display: "grid", gap: "0.75rem" }}>
      <div class="field" style={{ position: "relative" }}>
        <label>Target node</label>
        <input
          value={selectedTarget() ? selectedTarget()!.name : targetQuery()}
          onInput={(e) => {
            setSelectedTarget(null);
            setTargetQuery(e.currentTarget.value);
          }}
          placeholder="Search for a node…"
        />
        <Show when={targetQuery().length > 0 && !selectedTarget() && (searchResults()?.length ?? 0) > 0}>
          <div
            style={{
              position: "absolute",
              top: "100%",
              left: "0",
              right: "0",
              "z-index": "10",
              background: "var(--cds-layer-01,#f4f4f4)",
              border: "1px solid var(--cds-border-subtle-01,#e0e0e0)",
              "max-height": "12rem",
              overflow: "auto",
            }}
          >
            <For each={searchResults() ?? []}>
              {(node: any) => {
                const matchesTarget = () => !targetTypeKind() || targetTypeKind() === node.kind;
                return (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTarget({ id: node.id, name: node.name });
                      setTargetQuery("");
                    }}
                    style={{
                      display: "flex",
                      gap: "0.5rem",
                      width: "100%",
                      padding: "0.5rem 1rem",
                      border: "none",
                      background: matchesTarget() ? "transparent" : "var(--cds-layer-02,#ffffff)",
                      cursor: "pointer",
                      "text-align": "left",
                      font: "inherit",
                      "font-size": "0.875rem",
                      color: matchesTarget() ? "var(--cds-text-primary,#161616)" : "var(--cds-text-secondary,#525252)",
                      opacity: matchesTarget() ? "1" : "0.6",
                    }}
                  >
                    <small
                      style={{
                        color: "var(--cds-text-secondary,#525252)",
                        "font-size": "0.75rem",
                        "min-width": "4rem",
                      }}
                    >
                      {node.kind}
                    </small>
                    <span>{node.name}</span>
                  </button>
                );
              }}
            </For>
          </div>
        </Show>
      </div>

      <div class="field">
        <label>Relation type</label>
        <select value={typeId()} onChange={(e) => setTypeId(e.currentTarget.value)}>
          <option value="">Select type…</option>
          <For each={filteredTypes()}>
            {(rt: any) => (
              <option value={rt.id}>
                {rt.name}
                {rt.directed ? "" : " (undirected)"}
                {rt.targetKind ? ` → ${rt.targetKind}` : ""}
              </option>
            )}
          </For>
        </select>
      </div>

      <div class="field">
        <label>Note (optional)</label>
        <input value={note()} onInput={(e) => setNote(e.currentTarget.value)} />
      </div>

      <Show when={create.error}>
        <p style={{ color: "var(--cds-text-error,#da1e28)", "font-size": "0.875rem" }}>{String(create.error)}</p>
      </Show>

      <button
        type="button"
        onClick={() => create.mutate()}
        disabled={!selectedTarget() || !typeId()}
        style={{ "justify-self": "start" }}
      >
        Add relationship
      </button>
    </div>
  );
}
