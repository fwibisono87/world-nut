import { useParams } from "@solidjs/router";
import { createMutation, createQuery, useQueryClient } from "@tanstack/solid-query";
import { For, Show, createMemo, createSignal } from "solid-js";
import { TimelineSvg } from "../components/TimelineSvg";
import { api } from "../lib/api";

export function TimelinePage() {
  const params = useParams();
  const worldId = () => params.worldId!;
  const client = useQueryClient();
  const [name, setName] = createSignal("");
  const [selectedTimeline, setSelectedTimeline] = createSignal("");
  const [nodeId, setNodeId] = createSignal("");
  const [year, setYear] = createSignal(new Date().getFullYear());

  const calendars = createQuery(() => ({ queryKey: ["calendars", worldId()], queryFn: () => api.calendarSystems(worldId()) }));
  const timelines = createQuery(() => ({ queryKey: ["timelines", worldId()], queryFn: () => api.timelines(worldId()) }));
  const nodes = createQuery(() => ({ queryKey: ["nodes", worldId(), "timeline-picker"], queryFn: () => api.nodes(worldId(), "?limit=100") }));
  const selectedIds = createMemo(() => timelines.data?.map((timeline) => timeline.id) ?? []);
  const view = createQuery(() => ({
    queryKey: ["timeline-view", worldId(), selectedIds().join(",")],
    queryFn: () => api.timelineView(worldId(), selectedIds()),
    enabled: selectedIds().length > 0
  }));

  const createTimeline = createMutation(() => ({
    mutationFn: () =>
      api.createTimeline(worldId(), {
        name: name(),
        calendarSystemId: calendars.data?.[0]?.id,
        color: "#0f62fe"
      }),
    onSuccess: () => {
      setName("");
      client.invalidateQueries({ queryKey: ["timelines", worldId()] });
    }
  }));

  const createPlacement = createMutation(() => ({
    mutationFn: () =>
      api.createPlacement(nodeId(), {
        timelineId: selectedTimeline(),
        native: { year: Number(year()) },
        precision: "year"
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["timeline-view", worldId()] })
  }));

  return (
    <div class="page">
      <header class="page-header">
        <div>
          <div class="page-kicker">Continuity</div>
          <h1>Timelines</h1>
          <p class="page-description">Create timeline axes and place nodes on calendar-aware dates.</p>
        </div>
      </header>
      <form
        class="toolbar-panel"
        onSubmit={(event) => {
          event.preventDefault();
          createTimeline.mutate();
        }}
      >
        <div class="field">
          <label for="timeline-name">Timeline name</label>
          <input
            id="timeline-name"
            name="timeline-name"
            placeholder="Timeline name"
            value={name()}
            onInput={(event) => setName(event.currentTarget.value)}
            required
          />
        </div>
        <button type="submit" disabled={!calendars.data?.[0]}>Create timeline</button>
      </form>

      <Show when={(timelines.data ?? []).length > 0}>
        <form
          class="toolbar-panel"
          onSubmit={(event) => {
            event.preventDefault();
            createPlacement.mutate();
          }}
        >
          <div class="field">
            <label for="placement-timeline">Timeline</label>
            <select
              id="placement-timeline"
              name="placement-timeline"
              value={selectedTimeline()}
              onChange={(event) => setSelectedTimeline(event.currentTarget.value)}
              required
            >
              <option value="">Timeline</option>
              <For each={timelines.data ?? []}>{(timeline) => <option value={timeline.id}>{timeline.name}</option>}</For>
            </select>
          </div>
          <div class="field">
            <label for="placement-node">Node</label>
            <select
              id="placement-node"
              name="placement-node"
              value={nodeId()}
              onChange={(event) => setNodeId(event.currentTarget.value)}
              required
            >
              <option value="">Node</option>
              <For each={nodes.data ?? []}>{(node) => <option value={node.id}>{node.name}</option>}</For>
            </select>
          </div>
          <div class="field">
            <label for="placement-year">Year</label>
            <input
              id="placement-year"
              name="placement-year"
              type="number"
              value={year()}
              onInput={(event) => setYear(Number(event.currentTarget.value))}
            />
          </div>
          <button type="submit">Place node</button>
        </form>
        <section class="panel">
          <TimelineSvg view={view.data} />
        </section>
      </Show>
    </div>
  );
}
