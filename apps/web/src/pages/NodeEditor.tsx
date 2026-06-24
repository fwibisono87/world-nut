import { useNavigate, useParams } from "@solidjs/router";
import { createMutation, createQuery, useQueryClient } from "@tanstack/solid-query";
import { For, Show, createEffect, createSignal } from "solid-js";
import { nodeKinds, type NodeKind } from "@worldbuilder/shared";
import { AttributesForm } from "../components/AttributesForm";
import { RelationshipEditor } from "../components/RelationshipEditor";
import { TagPicker } from "../components/TagPicker";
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

  const relationTypes = createQuery(() => ({
    queryKey: ["relationTypes", worldId()],
    queryFn: () => api.relationTypes(worldId())
  }));

  const [kind, setKind] = createSignal<NodeKind>("note");
  const [name, setName] = createSignal("");
  const [summary, setSummary] = createSignal("");
  const [bodyMarkdown, setBodyMarkdown] = createSignal("");
  const [attributes, setAttributes] = createSignal<Record<string, unknown>>({});

  createEffect(() => {
    const node = existing.data?.node;
    if (!node) return;
    setKind(node.kind as NodeKind);
    setName(node.name);
    setSummary(node.summary ?? "");
    setBodyMarkdown(node.bodyMarkdown ?? "");
    setAttributes((node.attributes ?? {}) as Record<string, unknown>);
  });

  function setAttr(key: string, value: unknown) {
    setAttributes((prev) => {
      const next = { ...prev };
      if (value === undefined) {
        delete next[key];
      } else {
        next[key] = value;
      }
      return next;
    });
  }

  const save = createMutation(() => ({
    mutationFn: async () => {
      const payload = {
        kind: kind(),
        name: name(),
        summary: summary() || null,
        bodyMarkdown: bodyMarkdown() || null,
        attributes: attributes()
      };
      return isEditing() ? api.updateNode(nodeId(), payload) : api.createNode(worldId(), payload);
    },
    onSuccess: (node) => {
      client.invalidateQueries({ queryKey: ["nodes", worldId()] });
      client.invalidateQueries({ queryKey: ["node", node.id] });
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
          <select id="node-kind" value={kind()} onChange={(event) => setKind(event.currentTarget.value as NodeKind)}>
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
          <label>Attributes</label>
          <AttributesForm kind={kind()} attributes={attributes()} onChange={setAttr} />
        </div>
        <Show when={isEditing()}>
          <div class="field">
            <label>Tags</label>
            <TagPicker
              worldId={worldId()}
              nodeId={nodeId()}
              selectedTags={existing.data?.tags ?? []}
            />
          </div>
        </Show>
        <div>
          <button type="submit">Save node</button>
        </div>
      </form>
      <Show when={isEditing() && existing.data?.node}>
        <section class="section" style={{ "margin-top": "2rem" }}>
          <h2>Relationships</h2>
          <RelationshipEditor
            worldId={worldId()}
            nodeId={nodeId()}
            nodeKind={existing.data!.node.kind}
            relationTypes={relationTypes.data ?? []}
            onCreated={() => client.invalidateQueries({ queryKey: ["node", nodeId()] })}
          />
        </section>
      </Show>
    </div>
  );
}
