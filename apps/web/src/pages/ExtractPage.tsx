import { useNavigate, useParams } from "@solidjs/router";
import { createQuery, createMutation, useQueryClient } from "@tanstack/solid-query";
import { createSignal, For, Show } from "solid-js";
import { nodeKinds, type NodeCreateInput } from "@worldbuilder/shared";
import { api } from "../lib/api";

type Proposal = {
  kind: string;
  name: string;
  summary: string | null;
  bodyMarkdown: string | null;
  attributes: Record<string, unknown>;
  selected: boolean;
};

export function ExtractPage() {
  const params = useParams();
  const navigate = useNavigate();
  const client = useQueryClient();
  const worldId = () => params.worldId!;

  const aiStatus = createQuery(() => ({ queryKey: ["aiStatus"], queryFn: () => api.aiStatus() }));

  const [prose, setProse] = createSignal("");
  const [proposals, setProposals] = createSignal<Proposal[]>([]);

  const extract = createMutation(() => ({
    mutationFn: () => api.extractNodes(worldId(), prose()),
    onSuccess: (data) => setProposals(data.nodes.map((node) => ({ ...node, selected: true }))),
  }));

  const createSelected = createMutation(() => ({
    mutationFn: async () => {
      const selected = proposals().filter((p) => p.selected);
      await api.createNodesBatch(
        worldId(),
        selected.map(
          (proposal): NodeCreateInput => ({
            kind: proposal.kind,
            name: proposal.name,
            summary: proposal.summary,
            bodyMarkdown: proposal.bodyMarkdown,
            attributes: proposal.attributes,
          }),
        ),
      );
    },
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["nodes", worldId()] });
      setProposals([]);
      navigate(`/w/${worldId()}/nodes`);
    },
  }));

  function updateProposal(index: number, field: string, value: unknown) {
    setProposals((prev) => prev.map((p, i) => (i === index ? { ...p, [field]: value } : p)));
  }

  return (
    <div class="page">
      <header class="page-header">
        <div>
          <div class="page-kicker">AI</div>
          <h1>Extract nodes from prose</h1>
          <p class="page-description">Paste prose and let the LLM extract structured worldbuilding nodes.</p>
        </div>
      </header>

      <Show when={!aiStatus.data?.configured}>
        <div class="panel">
          <p class="muted">Set LLM_API_KEY in the API environment to enable extraction.</p>
        </div>
      </Show>

      <Show when={aiStatus.data?.configured}>
        <div class="panel">
          <p class="muted">
            Privacy: extraction sends this prose to {aiStatus.data?.providerHost} using {aiStatus.data?.model}. Only
            continue with content you are permitted to share with that provider.
          </p>
        </div>
      </Show>

      <div class="panel">
        <textarea
          value={prose()}
          onInput={(e) => setProse(e.currentTarget.value)}
          rows={14}
          style={{ width: "100%", "font-family": "inherit", "font-size": "0.875rem" }}
          placeholder="Paste your prose here…"
          disabled={!aiStatus.data?.configured}
        />
        <div style={{ "margin-top": "0.75rem" }}>
          <button
            class="button"
            onclick={() => extract.mutate()}
            disabled={extract.isPending || !prose().trim() || !aiStatus.data?.configured}
          >
            {extract.isPending ? "Extracting…" : "Extract"}
          </button>
        </div>
        <Show when={extract.error}>
          <p style={{ color: "#da1e28", "margin-top": "0.5rem" }}>{(extract.error as Error)?.message}</p>
        </Show>
      </div>

      <Show when={proposals().length > 0}>
        <div style={{ "margin-top": "1.5rem" }}>
          <h2>Proposed nodes</h2>
          <div style={{ display: "flex", "flex-direction": "column", gap: "0.75rem", "margin-top": "0.75rem" }}>
            <For each={proposals()}>
              {(proposal, i) => (
                <div class="tile">
                  <div style={{ display: "flex", "align-items": "center", gap: "0.75rem", "margin-bottom": "0.5rem" }}>
                    <input
                      type="checkbox"
                      checked={proposal.selected}
                      onChange={(e) => updateProposal(i(), "selected", e.currentTarget.checked)}
                    />
                    <select
                      value={proposal.kind}
                      onChange={(e) => updateProposal(i(), "kind", e.currentTarget.value)}
                      style={{ "font-size": "0.8125rem" }}
                    >
                      <For each={nodeKinds}>{(k) => <option value={k}>{k}</option>}</For>
                    </select>
                    <input
                      value={proposal.name}
                      onInput={(e) => updateProposal(i(), "name", e.currentTarget.value)}
                      style={{ flex: "1", "font-size": "0.875rem" }}
                    />
                  </div>
                  <Show when={proposal.summary}>
                    <p class="muted" style={{ margin: "0.25rem 0" }}>
                      {proposal.summary}
                    </p>
                  </Show>
                  <Show when={proposal.bodyMarkdown}>
                    <p
                      class="muted"
                      style={{
                        margin: "0.25rem 0",
                        "font-size": "0.8125rem",
                        overflow: "hidden",
                        "text-overflow": "ellipsis",
                        "white-space": "nowrap",
                      }}
                    >
                      {proposal.bodyMarkdown!.slice(0, 200)}
                      {proposal.bodyMarkdown!.length > 200 ? "…" : ""}
                    </p>
                  </Show>
                </div>
              )}
            </For>
          </div>
          <div style={{ "margin-top": "1rem" }}>
            <button
              class="button"
              onclick={() => createSelected.mutate()}
              disabled={createSelected.isPending || proposals().filter((p) => p.selected).length === 0}
            >
              {createSelected.isPending ? "Creating…" : "Create selected"}
            </button>
          </div>
          <Show when={createSelected.error}>
            <p style={{ color: "#da1e28", "margin-top": "0.5rem" }}>{(createSelected.error as Error)?.message}</p>
          </Show>
        </div>
      </Show>
    </div>
  );
}
