import { treaty } from "@elysiajs/eden";
import type { App } from "@worldbuilder/api";
import type { ExportBundle, NodeCreateInput, NodeKind, Precision } from "@worldbuilder/shared";

const configured = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000";
const baseUrl =
  configured.startsWith("/") && typeof window !== "undefined" ? `${window.location.origin}${configured}` : configured;
const c = treaty<App>(baseUrl);

type RelationTypeInput = {
  name: string;
  inverseName: string;
  directed: boolean;
  sourceKind?: NodeKind | null;
  targetKind?: NodeKind | null;
};
type RelationshipInput = { sourceNodeId: string; targetNodeId: string; relationTypeId: string; note?: string | null };
type CalendarInput = { name: string; kind: "gregorian" | "custom"; config?: Record<string, unknown> };
type TimelineInput = {
  calendarSystemId: string;
  name: string;
  description?: string | null;
  color?: string | null;
  position?: number;
};
type PlacementInput = {
  timelineId: string;
  native: Record<string, number>;
  precision: Precision;
  labelOverride?: string | null;
};
type TagInput = { name: string; color?: string | null };

function unwrap<T>(result: { data: T | null; error: any }): T {
  if (result.error) {
    const msg = result.error?.value?.error ?? result.error?.message ?? "Request failed";
    throw new Error(typeof msg === "string" ? msg : JSON.stringify(msg));
  }
  return result.data as T;
}

export const api = {
  worlds: async () => unwrap(await c.worlds.get()),
  createWorld: async (body: { name: string; summary?: string; bodyMarkdown?: string }) =>
    unwrap(await c.worlds.post(body)),
  world: async (worldId: string) => unwrap(await c.worlds({ worldId }).get()),
  exportWorld: async (worldId: string) => unwrap(await c.worlds({ worldId }).export.get()),
  importWorld: async (body: ExportBundle) => unwrap(await c.worlds.import.post(body)),
  nodes: async (worldId: string, query?: Record<string, string>) =>
    unwrap(await c.worlds({ worldId }).nodes.get({ query: query ?? {} })),
  createNode: async (worldId: string, body: NodeCreateInput) => unwrap(await c.worlds({ worldId }).nodes.post(body)),
  createNodesBatch: async (worldId: string, nodes: NodeCreateInput[]) =>
    unwrap(await c.worlds({ worldId }).nodes.batch.post({ nodes })),
  node: async (id: string) => unwrap(await c.nodes({ id }).get()),
  updateNode: async (id: string, body: Partial<NodeCreateInput>) => unwrap(await c.nodes({ id }).patch(body)),
  deleteNode: async (id: string) => unwrap(await c.nodes({ id }).delete()),
  search: async (worldId: string, q: string) => unwrap(await c.worlds({ worldId }).search.get({ query: { q } })),
  relationTypes: async (worldId: string) => unwrap(await c.worlds({ worldId })["relation-types"].get()),
  createRelationType: async (worldId: string, body: RelationTypeInput) =>
    unwrap(await c.worlds({ worldId })["relation-types"].post(body)),
  deleteRelationType: async (id: string) => unwrap(await c["relation-types"]({ id }).delete()),
  relationships: async (id: string) => unwrap(await c.nodes({ id }).relationships.get()),
  createRelationship: async (body: RelationshipInput) => unwrap(await c.relationships.post(body)),
  deleteRelationship: async (id: string) => unwrap(await c.relationships({ id }).delete()),
  calendarSystems: async (worldId: string) => unwrap(await c.worlds({ worldId })["calendar-systems"].get()),
  createCalendarSystem: async (worldId: string, body: CalendarInput) =>
    unwrap(await c.worlds({ worldId })["calendar-systems"].post(body)),
  timelines: async (worldId: string) => unwrap(await c.worlds({ worldId }).timelines.get()),
  createTimeline: async (worldId: string, body: TimelineInput) =>
    unwrap(await c.worlds({ worldId }).timelines.post(body)),
  timelineView: async (worldId: string, timelineIds: string[]) =>
    unwrap(await c.worlds({ worldId })["timeline-view"].get({ query: { timelineIds: timelineIds.join(",") } })),
  createPlacement: async (id: string, body: PlacementInput) => unwrap(await c.nodes({ id }).placements.post(body)),
  updatePlacement: async (id: string, body: Partial<Omit<PlacementInput, "timelineId">>) =>
    unwrap(await c.placements({ id }).patch(body)),
  deletePlacement: async (id: string) => unwrap(await c.placements({ id }).delete()),
  graph: async (worldId: string, query?: Record<string, string>) =>
    unwrap(await c.worlds({ worldId }).graph.get({ query: query ?? {} })),
  tags: async (worldId: string) => unwrap(await c.worlds({ worldId }).tags.get()),
  createTag: async (worldId: string, body: TagInput) => unwrap(await c.worlds({ worldId }).tags.post(body)),
  deleteTag: async (id: string) => unwrap(await c.tags({ id }).delete()),
  addNodeTag: async (id: string, tagId: string) => unwrap(await c.nodes({ id }).tags.post({ tagId })),
  removeNodeTag: async (id: string, tagId: string) => unwrap(await c.nodes({ id }).tags({ tagId }).delete()),
  aiStatus: async () => unwrap(await c.ai.status.get()),
  generateWikipedia: async (nodeId: string, useLlm: boolean) =>
    unwrap(await c.nodes({ id: nodeId }).wikipedia.post({ useLlm })),
  extractNodes: async (worldId: string, prose: string) => unwrap(await c.worlds({ worldId }).extract.post({ prose })),
};
