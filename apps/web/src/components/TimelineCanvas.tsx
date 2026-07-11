import { createSignal, createEffect, For, Show, createMemo, onMount, onCleanup } from "solid-js";
import { toSortKey, type CalendarSystem } from "@worldbuilder/shared";

interface Placement {
  id: string;
  sortStart: string;
  sortEnd: string | null;
  native: unknown;
  precision: string;
  labelOverride: string | null;
  node: { id: string; name: string; kind: string };
  formattedDate: string;
  timelineId: string;
}

interface TimelineInfo {
  id: string;
  name: string;
  color: string | null;
}

interface TimelineCanvasProps {
  placements: Placement[];
  timelines: TimelineInfo[];
  calendarSystem: CalendarSystem;
  worldId: string;
  onPlacementClick?: (placement: Placement) => void;
}

export function TimelineCanvas(props: TimelineCanvasProps) {
  let containerRef!: HTMLDivElement;
  const [viewStart, setViewStart] = createSignal(0);
  const [viewEnd, setViewEnd] = createSignal(1);
  const [hovered, setHovered] = createSignal<Placement | null>(null);
  const [tooltipPos, setTooltipPos] = createSignal({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = createSignal(false);
  const [dragStartX, setDragStartX] = createSignal(0);
  const [dragStartView, setDragStartView] = createSignal({ start: 0, end: 1 });

  const allSorts = createMemo(() => {
    const vals: number[] = [];
    for (const p of props.placements) {
      vals.push(Number(p.sortStart));
      if (p.sortEnd) vals.push(Number(p.sortEnd));
    }
    return vals;
  });

  createEffect(() => {
    const sorts = allSorts();
    if (sorts.length === 0) {
      setViewStart(0);
      setViewEnd(1);
      return;
    }
    const min = Math.min(...sorts);
    const max = Math.max(...sorts);
    const pad = Math.max((max - min) * 0.05, 1);
    setViewStart(min - pad);
    setViewEnd(max + pad);
  });

  const [width, setWidth] = createSignal(0);
  onMount(() => {
    const measure = () => setWidth(containerRef?.getBoundingClientRect().width ?? 0);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(containerRef);
    onCleanup(() => ro.disconnect());
  });
  const height = 360;
  const axisY = height - 40;
  const margin = { left: 20, right: 20 };

  const xScale = (value: number) => {
    const vs = viewStart();
    const ve = viewEnd();
    return margin.left + ((value - vs) / (ve - vs)) * (width() - margin.left - margin.right);
  };

  const inverseX = (px: number) => {
    const vs = viewStart();
    const ve = viewEnd();
    return vs + ((px - margin.left) / (width() - margin.left - margin.right)) * (ve - vs);
  };

  const timelineColor = (timelineId: string) => {
    const t = props.timelines.find((tl) => tl.id === timelineId);
    return t?.color ?? "var(--cds-interactive, #0f62fe)";
  };

  const laneMap = createMemo(() => {
    const map = new Map<string, number>();
    props.timelines.forEach((t, i) => map.set(t.id, i));
    return map;
  });

  function laneY(timelineId: string) {
    const lane = laneMap().get(timelineId) ?? 0;
    const totalLanes = Math.max(props.timelines.length, 1);
    const laneHeight = (height - 80) / totalLanes;
    return 40 + lane * laneHeight + laneHeight / 2;
  }

  function handleWheel(e: WheelEvent) {
    e.preventDefault();
    const rect = containerRef.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const focus = inverseX(mouseX);
    const factor = e.deltaY > 0 ? 1.15 : 1 / 1.15;
    const vs = viewStart();
    const ve = viewEnd();
    const newStart = focus - (focus - vs) * factor;
    const newEnd = focus + (ve - focus) * factor;
    setViewStart(newStart);
    setViewEnd(newEnd);
  }

  function handleMouseDown(e: MouseEvent) {
    if (e.button !== 0) return;
    setIsDragging(true);
    setDragStartX(e.clientX);
    setDragStartView({ start: viewStart(), end: viewEnd() });
  }

  function handleMouseMove(e: MouseEvent) {
    if (!isDragging()) return;
    const dx = e.clientX - dragStartX();
    const range = dragStartView().end - dragStartView().start;
    const shift = -(dx / (width() - margin.left - margin.right)) * range;
    setViewStart(dragStartView().start + shift);
    setViewEnd(dragStartView().end + shift);
  }

  function handleMouseUp() {
    setIsDragging(false);
  }

  function handleClick(_e: MouseEvent, placement: Placement) {
    if (props.onPlacementClick) {
      props.onPlacementClick(placement);
    } else {
      window.open(`/w/${props.worldId}/nodes/${placement.node.id}`, "_blank");
    }
  }

  const axisTicks = createMemo(() => {
    if (props.placements.length === 0) return [];
    const vs = viewStart();
    const ve = viewEnd();
    const range = ve - vs;
    const rawStep = range / 8;
    const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
    let step = magnitude;
    if (rawStep / magnitude > 5) step = magnitude * 5;
    else if (rawStep / magnitude > 2) step = magnitude * 2;

    const ticks: number[] = [];
    let tick = Math.ceil(vs / step) * step;
    while (tick <= ve) {
      ticks.push(tick);
      tick += step;
    }
    return ticks;
  });

  const eraBands = createMemo(() => {
    const sys = props.calendarSystem;
    if (sys.kind !== "custom" || !sys.config?.eras) return [];
    return sys.config.eras
      .filter((era: any) => era.endYear != null)
      .map((era: any) => {
        const startSort = toSortKey({ year: era.startYear }, sys, "year");
        const endSort = toSortKey({ year: era.endYear }, sys, "year");
        return { ...era, sortStart: Number(startSort.start), sortEnd: Number(endSort.end) };
      });
  });

  return (
    <div
      ref={containerRef}
      style={{
        position: "relative",
        width: "100%",
        height: `${height}px`,
        border: "1px solid var(--cds-border-subtle-01, #e0e0e0)",
        background: "var(--cds-layer-01, #f4f4f4)",
        overflow: "hidden",
        cursor: isDragging() ? "grabbing" : "grab",
      }}
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      <svg width="100%" height={height} style={{ "user-select": "none" }}>
        <Show when={width() > 0}>
          <For each={eraBands()}>
            {(era) => {
              const x1 = xScale(era.sortStart);
              const x2 = xScale(era.sortEnd);
              if (x2 < 0 || x1 > width()) return null;
              return (
                <g>
                  <rect
                    x={Math.max(0, x1)}
                    y={0}
                    width={Math.min(x2, width()) - Math.max(0, x1)}
                    height={height}
                    fill="var(--cds-layer-02, #ffffff)"
                    opacity="0.5"
                  />
                  <text
                    x={Math.max(0, x1) + 4}
                    y={16}
                    font-size="10"
                    fill="var(--cds-text-secondary, #525252)"
                    style={{ "pointer-events": "none" }}
                  >
                    {era.name}
                  </text>
                </g>
              );
            }}
          </For>

          <line
            x1={margin.left}
            y1={axisY}
            x2={width() - margin.right}
            y2={axisY}
            stroke="var(--cds-border-strong-01, #8d8d8d)"
            stroke-width="1"
          />

          <For each={axisTicks()}>
            {(tick) => {
              const x = xScale(tick);
              return (
                <g>
                  <line
                    x1={x}
                    y1={axisY}
                    x2={x}
                    y2={axisY + 6}
                    stroke="var(--cds-border-strong-01, #8d8d8d)"
                    stroke-width="1"
                  />
                  <text
                    x={x}
                    y={axisY + 20}
                    text-anchor="middle"
                    font-size="11"
                    fill="var(--cds-text-secondary, #525252)"
                    font-family="IBM Plex Mono, monospace"
                  >
                    {formatTickLabel(tick, props.calendarSystem)}
                  </text>
                </g>
              );
            }}
          </For>

          <For each={props.placements}>
            {(placement) => {
              const start = xScale(Number(placement.sortStart));
              const end = placement.sortEnd ? xScale(Number(placement.sortEnd)) : start;
              const isSpan = end > start + 1;
              const y = laneY(placement.timelineId);
              const color = timelineColor(placement.timelineId);
              const isEra = placement.node.kind === "era";

              if (start > width() + 50 || end < -50) return null;

              return (
                <g>
                  {isEra && isSpan ? (
                    <rect
                      x={start}
                      y={20}
                      width={Math.max(end - start, 2)}
                      height={height - 60}
                      fill={color}
                      opacity="0.1"
                    />
                  ) : isSpan ? (
                    <rect
                      x={start}
                      y={y - 8}
                      width={Math.max(end - start, 3)}
                      height="16"
                      fill={color}
                      opacity="0.7"
                      rx="2"
                      onMouseEnter={(e) => {
                        setHovered(placement);
                        setTooltipPos({ x: e.clientX, y: e.clientY });
                      }}
                      onMouseLeave={() => setHovered(null)}
                      onClick={(e) => handleClick(e, placement)}
                      style={{ cursor: "pointer" }}
                    />
                  ) : (
                    <circle
                      cx={start}
                      cy={y}
                      r="6"
                      fill={color}
                      onMouseEnter={(e) => {
                        setHovered(placement);
                        setTooltipPos({ x: e.clientX, y: e.clientY });
                      }}
                      onMouseLeave={() => setHovered(null)}
                      onClick={(e) => handleClick(e, placement)}
                      style={{ cursor: "pointer" }}
                    />
                  )}
                  <line x1={start} y1={y} x2={start} y2={axisY} stroke={color} stroke-opacity="0.2" stroke-width="1" />
                  <text
                    x={isSpan ? (start + end) / 2 : start + 10}
                    y={y - 12}
                    text-anchor={isSpan ? "middle" : "start"}
                    font-size="11"
                    fill="var(--cds-text-primary, #161616)"
                    style={{ "pointer-events": "none" }}
                  >
                    {placement.node.name}
                  </text>
                </g>
              );
            }}
          </For>
        </Show>
      </svg>

      <Show when={hovered()}>
        <div
          style={{
            position: "fixed",
            left: `${tooltipPos().x + 12}px`,
            top: `${tooltipPos().y - 8}px`,
            "z-index": "50",
            background: "var(--cds-layer-01, #f4f4f4)",
            border: "1px solid var(--cds-border-subtle-01, #e0e0e0)",
            padding: "0.5rem 0.75rem",
            "font-size": "0.8125rem",
            "pointer-events": "none",
            "max-width": "20rem",
          }}
        >
          <div style={{ "font-weight": "600" }}>{hovered()!.node.name}</div>
          <div style={{ color: "var(--cds-text-secondary, #525252)" }}>{hovered()!.formattedDate}</div>
          <div style={{ color: "var(--cds-text-secondary, #525252)", "font-size": "0.75rem" }}>
            {hovered()!.node.kind}
          </div>
        </div>
      </Show>

      <div
        style={{
          position: "absolute",
          bottom: "8px",
          right: "8px",
          display: "flex",
          gap: "0.25rem",
          "font-size": "0.75rem",
          color: "var(--cds-text-secondary, #525252)",
        }}
      >
        Scroll to zoom · Drag to pan · Click node to open
      </div>
    </div>
  );
}

function formatTickLabel(value: number, system: CalendarSystem): string {
  if (system.kind === "gregorian") {
    const year = 1970 + value / 365.25;
    return Math.round(year).toString();
  }
  return Math.round(value).toString();
}
