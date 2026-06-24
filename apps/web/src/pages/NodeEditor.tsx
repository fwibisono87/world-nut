import { useNavigate, useParams } from "@solidjs/router";
import { createMutation, createQuery, useQueryClient } from "@tanstack/solid-query";
import { For, Show, createEffect, createSignal } from "solid-js";
import { nodeKinds } from "@worldbuilder/shared";
import { TipTapEditor } from "../components/TipTapEditor";
import { api } from "../lib/api";

export function NodeEditor() {
  const params = useParams();
  const worldId = () => params.worldId!;
  const nodeId = () => params.nodeId!;
  const navigate = useNavigate();
  const client = useQueryClient();
  const isEditing = () => Boolean(params.nodeId);
  const existing = createQuery(() => ({
    queryKey: ["node", nodeId()],
    queryFn: () => api.node(nodeId()),
    enabled: isEditing()
  }));

  const [kind, setKind] = createSignal("note");
  const [name, setName] = createSignal("");
  const [summary, setSummary] = createSignal("");
  const [bodyMarkdown, setBodyMarkdown] = createSignal("");
  const [attributes, setAttributes] = createSignal("{}");

  createEffect(() => {
    const node = existing.data?.node;
    if (!node) return;
    setKind(node.kind);
    setName(node.name);
    setSummary(node.summary ?? "");
    setBodyMarkdown(node.bodyMarkdown ?? "");
    setAttributes(JSON.stringify(node.attributes ?? {}, null, 2));
  });

  const save = createMutation(() => ({
    mutationFn: async () => {
      const payload = {
        kind: kind(),
        name: name(),
        summary: summary() || null,
        bodyMarkdown: bodyMarkdown() || null,
        attributes: JSON.parse(attributes() || "{}")
      };
      return isEditing() ? api.updateNode(nodeId(), payload) : api.createNode(worldId(), payload);
    },
    onSuccess: (node) => {
      client.invalidateQueries({ queryKey: ["nodes", worldId()] });
      navigate(`/w/${worldId()}/nodes/${node.id}`);
    }
  }));

  const searchNodes = (query: string) => api.search(worldId(), query);

  return (
    <div class="page">
      <header class="page-header">
        <div>
          <div class="page-kicker">Editor</div>
          <h1>{isEditing() ? "Edit node" : "New node"}</h1>
          <p class="page-description">Update node identity, markdown body, and structured attributes.</p>
        </div>
      </header>
      <Show when={save.error}>
        <p class="empty-state">{String(save.error)}</p>
      </Show>
      <form
        class="form"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <div class="field">
          <label for="node-kind">Kind</label>
          <select id="node-kind" value={kind()} onChange={(event) => setKind(event.currentTarget.value)}>
            <For each={nodeKinds}>{(item) => <option value={item}>{item}</option>}</For>
          </select>
        </div>
        <div class="field">
          <label for="node-name">Name</label>
          <input id="node-name" value={name()} onInput={(event) => setName(event.currentTarget.value)} required />
        </div>
        <div class="field">
          <label for="node-summary">Summary</label>
          <input id="node-summary" value={summary()} onInput={(event) => setSummary(event.currentTarget.value)} />
        </div>
        <div class="field">
          <label>Body</label>
          <TipTapEditor
            value={bodyMarkdown()}
            onChange={setBodyMarkdown}
            searchFn={searchNodes}
            onCreateNode={async (newName) => {
              const node = await api.createNode(worldId(), { kind: "note", name: newName });
              client.invalidateQueries({ queryKey: ["nodes", worldId()] });
              return { id: node.id, name: node.name, slug: node.slug, kind: node.kind };
            }}
            placeholder="Write here… use [[ to link nodes"
          />
        </div>
        <div class="field">
          <label for="node-attributes">Attributes JSON</label>
          <textarea id="node-attributes" value={attributes()} onInput={(event) => setAttributes(event.currentTarget.value)} />
        </div>
        <div>
          <button type="submit">Save node</button>
        </div>
      </form>
    </div>
  );
}
