import { createQuery, createMutation, useQueryClient } from "@tanstack/solid-query";
import { For, Show } from "solid-js";
import { api } from "../lib/api";

interface TagPickerProps {
  worldId: string;
  nodeId: string;
  selectedTags: Array<{ id: string; name: string; color: string | null }>;
}

export function TagPicker(props: TagPickerProps) {
  const client = useQueryClient();
  const allTags = createQuery(() => ({
    queryKey: ["tags", props.worldId],
    queryFn: () => api.tags(props.worldId),
  }));

  const selectedIds = () => new Set(props.selectedTags.map((t) => t.id));
  const available = () => (allTags.data ?? []).filter((t: any) => !selectedIds().has(t.id));

  const add = createMutation(() => ({
    mutationFn: (tagId: string) => api.addNodeTag(props.nodeId, tagId),
    onSuccess: () => client.invalidateQueries({ queryKey: ["node", props.nodeId] }),
  }));

  const remove = createMutation(() => ({
    mutationFn: (tagId: string) => api.removeNodeTag(props.nodeId, tagId),
    onSuccess: () => client.invalidateQueries({ queryKey: ["node", props.nodeId] }),
  }));

  return (
    <div style={{ display: "flex", "flex-wrap": "wrap", gap: "0.375rem" }}>
      <For each={props.selectedTags}>
        {(tag) => (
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
            <button
              type="button"
              class="button-ghost"
              onClick={() => remove.mutate(tag.id)}
              style={{
                "min-width": "1rem",
                padding: "0",
                color: "var(--cds-text-error,#da1e28)",
                "font-size": "0.6875rem",
              }}
            >
              ✕
            </button>
          </span>
        )}
      </For>
      <Show when={available().length > 0}>
        <select
          value=""
          onChange={(e) => {
            if (e.currentTarget.value) add.mutate(e.currentTarget.value);
            e.currentTarget.value = "";
          }}
          style={{ "font-size": "0.8125rem", "min-height": "1.5rem", padding: "0 0.375rem" }}
        >
          <option value="">+ Add tag</option>
          <For each={available()}>{(tag: any) => <option value={tag.id}>{tag.name}</option>}</For>
        </select>
      </Show>
    </div>
  );
}
