import { createEffect, onCleanup, onMount } from "solid-js";
import cytoscape from "cytoscape";

interface GraphCanvasProps {
  nodes: Array<{ id: string; name: string; kind: string }>;
  edges: Array<{ source: string; target: string; label: string; type: string; directed: boolean }>;
  worldId: string;
}

const KIND_COLORS: Record<string, string> = {
  character: "#0f62fe",
  location: "#42be65",
  event: "#ff832b",
  faction: "#a56eff",
  species: "#3dbb8f",
  technology: "#6929c4",
  artifact: "#ee538b",
  "magic-system": "#0072c3",
  language: "#a2191f",
  religion: "#d4a60b",
  era: "#8d8d8d",
  note: "#525252",
  custom: "#393939",
};

export function GraphCanvas(props: GraphCanvasProps) {
  let containerRef!: HTMLDivElement;
  let cy: cytoscape.Core | null = null;

  function buildElements() {
    const cyNodes = props.nodes.map((n) => ({
      data: { id: n.id, label: n.name, kind: n.kind },
    }));
    const cyEdges = props.edges.map((e, i) => ({
      data: {
        id: `e${i}`,
        source: e.source,
        target: e.target,
        label: e.label,
        edgeType: e.type,
        directed: e.directed,
      },
    }));
    return [...cyNodes, ...cyEdges];
  }

  onMount(() => {
    cy = cytoscape({
      container: containerRef,
      elements: buildElements(),
      style: [
        {
          selector: "node",
          style: {
            label: "data(label)",
            "background-color": (ele: any) => KIND_COLORS[ele.data("kind")] ?? "#525252",
            color: "#161616",
            "font-size": 11,
            "text-valign": "bottom",
            "text-margin-y": 6,
            width: 18,
            height: 18,
            "border-width": 2,
            "border-color": (ele: any) => KIND_COLORS[ele.data("kind")] ?? "#525252",
          } as any,
        },
        {
          selector: "edge",
          style: {
            width: 2,
            "line-color": "#c6c6c6",
            "target-arrow-color": "#c6c6c6",
            "target-arrow-shape": (ele: any) => (ele.data("directed") ? "triangle" : "none"),
            "curve-style": "bezier",
            label: "data(label)",
            "font-size": 9,
            color: "#8d8d8d",
            "text-rotation": "autorotate",
            "text-margin-y": -8,
          } as any,
        },
        {
          selector: 'edge[edgeType="mention"]',
          style: {
            "line-style": "dashed",
            "line-color": "#c6c6c6",
            "target-arrow-color": "#c6c6c6",
            opacity: 0.5,
          } as any,
        },
      ],
      layout: {
        name: "cose",
        animate: false,
        nodeRepulsion: () => 8000,
        idealEdgeLength: () => 120,
        gravity: 0.25,
      } as any,
      userZoomingEnabled: true,
      userPanningEnabled: true,
      boxSelectionEnabled: false,
    });

    cy.on("tap", "node", (event) => {
      const nodeId = event.target.data("id");
      window.open(`/w/${props.worldId}/nodes/${nodeId}`, "_blank");
    });
  });

  createEffect(() => {
    if (!cy) return;
    cy.elements().remove();
    cy.add(buildElements());
    cy.layout({
      name: "cose",
      animate: false,
      nodeRepulsion: () => 8000,
      idealEdgeLength: () => 120,
      gravity: 0.25,
    } as any).run();
    cy.fit(undefined, 30);
  });

  onCleanup(() => {
    cy?.destroy();
  });

  return (
    <div
      ref={containerRef}
      style={{
        width: "100%",
        height: "480px",
        border: "1px solid var(--cds-border-subtle-01, #e0e0e0)",
        background: "var(--cds-layer-01, #f4f4f4)",
      }}
    />
  );
}
