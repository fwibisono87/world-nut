import { A } from "@solidjs/router";
import { createMutation, useQueryClient } from "@tanstack/solid-query";
import { For, Show } from "solid-js";
import { api } from "../lib/api";

interface RelationshipsPanelProps {
  nodeId: string;
  relationships: Array<{ relationship: any; type: any; target?: { id: string; name: string; kind: string } }>;
}

export function RelationshipsPanel(props: RelationshipsPanelProps) {
  const client = useQueryClient();

  const deleteRel = createMutation(() => ({
    mutationFn: (id: string) => api.deleteRelationship(id),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["node", props.nodeId] });
    },
  }));

  const grouped = () => {
    const map = new Map<
      string,
      Array<{ relationship: any; type: any; target?: { id: string; name: string; kind: string } }>
    >();
    for (const item of props.relationships) {
      const label = item.type.name;
      const existing = map.get(label) ?? [];
      existing.push(item);
      map.set(label, existing);
    }
    return map;
  };

  return (
    <Show when={props.relationships.length > 0} fallback={<p class="muted">No outgoing relationships.</p>}>
      <div style={{ display: "grid", gap: "1rem" }}>
        <For each={[...grouped().entries()]}>
          {([label, items]) => (
            <div>
              <h3 style={{ "font-size": "0.875rem", "font-weight": "600", margin: "0 0 0.375rem" }}>{label}</h3>
              <For each={items}>
                {(item) => (
                  <div
                    style={{
                      display: "flex",
                      "align-items": "center",
                      gap: "0.5rem",
                      padding: "0.375rem 0",
                      "border-bottom": "1px solid var(--cds-border-subtle-01,#e0e0e0)",
                    }}
                  >
                    <A
                      href={`/w/${item.relationship.worldId}/nodes/${item.relationship.targetNodeId}`}
                      style={{ flex: "1", "font-size": "0.875rem" }}
                    >
                      {item.target?.name ?? item.relationship.targetNodeId}
                    </A>
                    <Show when={item.target}>
                      <small class="meta" style={{ "font-size": "0.6875rem" }}>
                        {item.target!.kind}
                      </small>
                    </Show>
                    <Show when={item.relationship.note}>
                      <span class="muted" style={{ "font-size": "0.75rem" }}>
                        {item.relationship.note}
                      </span>
                    </Show>
                    <button
                      type="button"
                      class="button-ghost"
                      onClick={() => deleteRel.mutate(item.relationship.id)}
                      style={{ "min-width": "2rem", padding: "0.25rem", color: "var(--cds-text-error,#da1e28)" }}
                    >
                      ✕
                    </button>
                  </div>
                )}
              </For>
            </div>
          )}
        </For>
      </div>
    </Show>
  );
}
