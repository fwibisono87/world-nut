import { useParams } from "@solidjs/router";
import { createMutation, createQuery, useQueryClient } from "@tanstack/solid-query";
import { For, Show, createMemo, createResource, createSignal } from "solid-js";
import type { CalendarSystem } from "@worldbuilder/shared";
import { PlacementEditor } from "../components/PlacementEditor";
import { TimelineCanvas } from "../components/TimelineCanvas";
import { api } from "../lib/api";

export function TimelinePage() {
  const params = useParams();
  const worldId = () => params.worldId!;
  const client = useQueryClient();
  const [name, setName] = createSignal("");
  const [selectedTimelineIds, setSelectedTimelineIds] = createSignal<string[]>([]);
  const [editingPlacement, setEditingPlacement] = createSignal<any>(null);
  const [nodeQuery, setNodeQuery] = createSignal("");
  const [selectedNodeId, setSelectedNodeId] = createSignal("");

  const calendars = createQuery(() => ({
    queryKey: ["calendars", worldId()],
    queryFn: () => api.calendarSystems(worldId()),
  }));
  const timelines = createQuery(() => ({
    queryKey: ["timelines", worldId()],
    queryFn: () => api.timelines(worldId()),
  }));

  const [searchResults] = createResource(nodeQuery, async (q: string) => {
    if (!q || q.length < 1) return [];
    return api.search(worldId(), q);
  });

  const activeCalendar = createMemo(() => {
    const tids = selectedTimelineIds();
    if (tids.length === 0) return calendars.data?.[0] ?? null;
    const tl = timelines.data?.find((t: any) => t.id === tids[0]);
    if (!tl) return null;
    return calendars.data?.find((c: any) => c.id === tl.calendarSystemId) ?? null;
  });

  const compatibleTimelines = createMemo(() => {
    const cal = activeCalendar();
    if (!cal) return timelines.data ?? [];
    return (timelines.data ?? []).filter((t: any) => t.calendarSystemId === cal.id);
  });

  const incompatibleTimelines = createMemo(() => {
    const cal = activeCalendar();
    if (!cal) return [];
    return (timelines.data ?? []).filter((t: any) => t.calendarSystemId !== cal.id);
  });

  const viewEnabled = createMemo(() => selectedTimelineIds().length > 0);
  const view = createQuery(() => ({
    queryKey: ["timeline-view", worldId(), selectedTimelineIds().join(",")],
    queryFn: () => api.timelineView(worldId(), selectedTimelineIds()),
    enabled: viewEnabled(),
  }));

  function toggleTimeline(id: string) {
    setSelectedTimelineIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  const createTimeline = createMutation(() => ({
    mutationFn: () => {
      const calendarSystemId = calendars.data?.[0]?.id;
      if (!calendarSystemId) throw new Error("Create a calendar system first");
      return api.createTimeline(worldId(), {
        name: name(),
        calendarSystemId,
        color: "#0f62fe",
      });
    },
    onSuccess: () => {
      setName("");
      client.invalidateQueries({ queryKey: ["timelines", worldId()] });
    },
  }));

  const calendarSystem = createMemo<CalendarSystem | null>(() => {
    const sys = view.data?.calendarSystem;
    if (!sys) return null;
    return {
      id: sys.id,
      name: sys.name,
      kind: sys.kind as "gregorian" | "custom",
      config: sys.config as CalendarSystem["config"],
    };
  });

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
            placeholder="Timeline name"
            value={name()}
            onInput={(event) => setName(event.currentTarget.value)}
            required
          />
        </div>
        <button type="submit" disabled={!calendars.data?.[0]}>
          Create timeline
        </button>
      </form>

      <Show when={(timelines.data ?? []).length > 0}>
        <section class="panel">
          <h2 style={{ "font-size": "1rem", "font-weight": "600", margin: "0 0 0.75rem" }}>Overlay</h2>
          <div style={{ display: "flex", "flex-wrap": "wrap", gap: "0.5rem" }}>
            <For each={compatibleTimelines()}>
              {(tl: any) => (
                <label
                  style={{
                    display: "flex",
                    "align-items": "center",
                    gap: "0.375rem",
                    padding: "0.375rem 0.75rem",
                    border: selectedTimelineIds().includes(tl.id)
                      ? `2px solid ${tl.color ?? "var(--cds-interactive,#0f62fe)"}`
                      : "1px solid var(--cds-border-subtle-01,#e0e0e0)",
                    background: selectedTimelineIds().includes(tl.id) ? "var(--cds-layer-02,#ffffff)" : "transparent",
                    cursor: "pointer",
                    "font-size": "0.875rem",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={selectedTimelineIds().includes(tl.id)}
                    onChange={() => toggleTimeline(tl.id)}
                    style={{ "accent-color": tl.color ?? "var(--cds-interactive,#0f62fe)" }}
                  />
                  <span
                    style={{
                      width: "0.75rem",
                      height: "0.75rem",
                      "border-radius": "50%",
                      background: tl.color ?? "var(--cds-interactive,#0f62fe)",
                    }}
                  />
                  {tl.name}
                </label>
              )}
            </For>
            <For each={incompatibleTimelines()}>
              {(tl: any) => (
                <label
                  style={{
                    display: "flex",
                    "align-items": "center",
                    gap: "0.375rem",
                    padding: "0.375rem 0.75rem",
                    border: "1px solid var(--cds-border-subtle-01,#e0e0e0)",
                    opacity: "0.45",
                    cursor: "not-allowed",
                    "font-size": "0.875rem",
                  }}
                  title="Different calendar system — cannot overlay"
                >
                  <input type="checkbox" disabled />
                  <span
                    style={{
                      width: "0.75rem",
                      height: "0.75rem",
                      "border-radius": "50%",
                      background: tl.color ?? "#8d8d8d",
                    }}
                  />
                  {tl.name}
                </label>
              )}
            </For>
          </div>
        </section>

        <Show when={viewEnabled() && view.data}>
          <section class="panel">
            <TimelineCanvas
              placements={view.data!.placements ?? []}
              timelines={view.data!.timelines ?? []}
              calendarSystem={calendarSystem()!}
              worldId={worldId()}
              onPlacementClick={(placement) => {
                setSelectedNodeId(placement.node.id);
                setEditingPlacement({
                  id: placement.id,
                  timelineId: placement.timelineId,
                  native: placement.native as Record<string, number>,
                  precision: placement.precision,
                  labelOverride: placement.labelOverride,
                });
              }}
            />
          </section>
        </Show>

        <section class="panel">
          <h2 style={{ "font-size": "1rem", "font-weight": "600", margin: "0 0 0.75rem" }}>Place a node</h2>
          <div style={{ display: "grid", gap: "0.75rem" }}>
            <div class="field" style={{ position: "relative" }}>
              <label>Node</label>
              <input
                value={
                  selectedNodeId()
                    ? (searchResults()?.find((n: any) => n.id === selectedNodeId())?.name ?? nodeQuery())
                    : nodeQuery()
                }
                onInput={(e) => {
                  setSelectedNodeId("");
                  setEditingPlacement(null);
                  setNodeQuery(e.currentTarget.value);
                }}
                placeholder="Search for a node…"
              />
              <Show when={nodeQuery().length > 0 && !selectedNodeId() && (searchResults()?.length ?? 0) > 0}>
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
                    {(node: any) => (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedNodeId(node.id);
                          setNodeQuery("");
                        }}
                        style={{
                          display: "flex",
                          gap: "0.5rem",
                          width: "100%",
                          padding: "0.5rem 1rem",
                          border: "none",
                          background: "transparent",
                          cursor: "pointer",
                          "text-align": "left",
                          font: "inherit",
                          "font-size": "0.875rem",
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
                    )}
                  </For>
                </div>
              </Show>
            </div>
            <Show when={selectedNodeId()}>
              <Show when={editingPlacement()}>
                <p style={{ "font-size": "0.875rem", color: "var(--cds-text-secondary,#525252)", margin: "0" }}>
                  Editing placement for{" "}
                  <strong>
                    {searchResults()?.find((n: any) => n.id === selectedNodeId())?.name ??
                      view.data?.placements?.find((p: any) => p.id === editingPlacement()?.id)?.node?.name ??
                      "node"}
                  </strong>
                </p>
              </Show>
              <PlacementEditor
                worldId={worldId()}
                nodeId={selectedNodeId()}
                timelines={compatibleTimelines()}
                calendarSystem={calendarSystem() ?? (calendars.data?.[0] as any) ?? null}
                existingPlacement={editingPlacement()}
                onSaved={() => {
                  setEditingPlacement(null);
                  setSelectedNodeId("");
                }}
              />
            </Show>
          </div>
        </section>
      </Show>
    </div>
  );
}
