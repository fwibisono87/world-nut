import { createSignal, For, Show, createEffect } from "solid-js";
import { createMutation, useQueryClient } from "@tanstack/solid-query";
import type { CalendarSystem, CalendarSubdivision, Precision } from "@worldbuilder/shared";
import { api } from "../lib/api";

interface PlacementEditorProps {
  worldId: string;
  nodeId: string;
  timelines: any[];
  calendarSystem: CalendarSystem | null;
  onSaved?: () => void;
  existingPlacement?: {
    id: string;
    timelineId: string;
    native: Record<string, number>;
    precision: Precision;
    labelOverride: string | null;
  } | null;
}

export function PlacementEditor(props: PlacementEditorProps) {
  const client = useQueryClient();
  const [timelineId, setTimelineId] = createSignal(props.existingPlacement?.timelineId ?? "");
  const [precision, setPrecision] = createSignal<Precision>(props.existingPlacement?.precision ?? "year");
  const [labelOverride, setLabelOverride] = createSignal(props.existingPlacement?.labelOverride ?? "");
  const [native, setNative] = createSignal<Record<string, number>>(props.existingPlacement?.native ?? {});

  createEffect(() => {
    if (props.existingPlacement) {
      setTimelineId(props.existingPlacement.timelineId);
      setPrecision(props.existingPlacement.precision);
      setLabelOverride(props.existingPlacement.labelOverride ?? "");
      setNative(props.existingPlacement.native ?? {});
    } else {
      setTimelineId("");
      setPrecision("year");
      setLabelOverride("");
      setNative({});
    }
  });

  const subdivisions = () => props.calendarSystem?.config?.subdivisions ?? [];
  const isGregorian = () => props.calendarSystem?.kind === "gregorian";

  function setNativeField(key: string, value: number | undefined) {
    setNative((prev) => {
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
        timelineId: timelineId(),
        native: native(),
        precision: precision(),
        labelOverride: labelOverride() || null,
      };
      if (props.existingPlacement) {
        return api.updatePlacement(props.existingPlacement.id, payload);
      }
      return api.createPlacement(props.nodeId, payload);
    },
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["timeline-view", props.worldId] });
      client.invalidateQueries({ queryKey: ["node", props.nodeId] });
      props.onSaved?.();
    },
  }));

  const deletePlacement = createMutation(() => ({
    mutationFn: () => api.deletePlacement(props.existingPlacement!.id),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["timeline-view", props.worldId] });
      client.invalidateQueries({ queryKey: ["node", props.nodeId] });
      props.onSaved?.();
    },
  }));

  return (
    <div class="panel" style={{ display: "grid", gap: "0.75rem", "max-width": "28rem" }}>
      <h3 style={{ "font-size": "1rem", "font-weight": "600", margin: "0" }}>
        {props.existingPlacement ? "Edit placement" : "Place on timeline"}
      </h3>

      <div class="field">
        <label>Timeline</label>
        <select value={timelineId()} onChange={(e) => setTimelineId(e.currentTarget.value)}>
          <option value="">Select…</option>
          <For each={props.timelines}>{(tl: any) => <option value={tl.id}>{tl.name}</option>}</For>
        </select>
      </div>

      <div class="field">
        <label>Precision</label>
        <select value={precision()} onChange={(e) => setPrecision(e.currentTarget.value as Precision)}>
          <option value="year">Year</option>
          <option value="month">Month</option>
          <option value="day">Day</option>
          <option value="exact">Exact</option>
        </select>
      </div>

      <Show
        when={isGregorian()}
        fallback={
          <CustomCalendarFields
            subdivisions={subdivisions()}
            native={native()}
            onChange={setNativeField}
            precision={precision()}
          />
        }
      >
        <GregorianFields native={native()} onChange={setNativeField} precision={precision()} />
      </Show>

      <div class="field">
        <label>Label override (optional)</label>
        <input
          value={labelOverride()}
          onInput={(e) => setLabelOverride(e.currentTarget.value)}
          placeholder="e.g. The Great War"
        />
      </div>

      <Show when={save.error}>
        <p style={{ color: "var(--cds-text-error,#da1e28)", "font-size": "0.875rem" }}>{String(save.error)}</p>
      </Show>

      <div style={{ display: "flex", gap: "0.5rem" }}>
        <button type="button" onClick={() => save.mutate()} disabled={!timelineId()}>
          {props.existingPlacement ? "Update" : "Place node"}
        </button>
        <Show when={props.existingPlacement}>
          <button
            type="button"
            class="button-ghost"
            onClick={() => deletePlacement.mutate()}
            style={{ color: "var(--cds-text-error,#da1e28)" }}
          >
            Remove
          </button>
        </Show>
      </div>
    </div>
  );
}

function GregorianFields(props: {
  native: Record<string, number>;
  onChange: (key: string, value: number | undefined) => void;
  precision: string;
}) {
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  return (
    <div style={{ display: "grid", gap: "0.75rem" }}>
      <div class="field">
        <label>Year</label>
        <input
          type="number"
          value={props.native.year ?? ""}
          onInput={(e) => props.onChange("year", e.currentTarget.value ? Number(e.currentTarget.value) : undefined)}
        />
      </div>
      <Show when={props.precision === "month" || props.precision === "day" || props.precision === "exact"}>
        <div class="field">
          <label>Month</label>
          <select
            value={String(props.native.month ?? "")}
            onChange={(e) => props.onChange("month", e.currentTarget.value ? Number(e.currentTarget.value) : undefined)}
          >
            <option value="">—</option>
            <For each={months}>{(name, i) => <option value={i() + 1}>{name}</option>}</For>
          </select>
        </div>
      </Show>
      <Show when={props.precision === "day" || props.precision === "exact"}>
        <div class="field">
          <label>Day</label>
          <input
            type="number"
            min="1"
            max="31"
            value={props.native.day ?? ""}
            onInput={(e) => props.onChange("day", e.currentTarget.value ? Number(e.currentTarget.value) : undefined)}
          />
        </div>
      </Show>
    </div>
  );
}

function CustomCalendarFields(props: {
  subdivisions: CalendarSubdivision[];
  native: Record<string, number>;
  onChange: (key: string, value: number | undefined) => void;
  precision: string;
}) {
  const visibleSubs = () => {
    if (props.precision === "year") return [];
    if (props.precision === "month") return props.subdivisions.slice(0, 1);
    return props.subdivisions;
  };

  return (
    <div style={{ display: "grid", gap: "0.75rem" }}>
      <div class="field">
        <label>Year</label>
        <input
          type="number"
          value={props.native.year ?? ""}
          onInput={(e) => props.onChange("year", e.currentTarget.value ? Number(e.currentTarget.value) : undefined)}
        />
      </div>
      <For each={visibleSubs()}>
        {(sub) => (
          <div class="field">
            <label>{sub.name}</label>
            <Show
              when={sub.names && sub.names.length > 0}
              fallback={
                <input
                  type="number"
                  min="1"
                  max={sub.count}
                  value={props.native[sub.name] ?? ""}
                  onInput={(e) =>
                    props.onChange(sub.name, e.currentTarget.value ? Number(e.currentTarget.value) : undefined)
                  }
                />
              }
            >
              <select
                value={String(props.native[sub.name] ?? "")}
                onChange={(e) =>
                  props.onChange(sub.name, e.currentTarget.value ? Number(e.currentTarget.value) : undefined)
                }
              >
                <option value="">—</option>
                <For each={sub.names!}>{(label, i) => <option value={i() + 1}>{label}</option>}</For>
              </select>
            </Show>
          </div>
        )}
      </For>
    </div>
  );
}
