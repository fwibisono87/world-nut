import { treaty } from "@elysiajs/eden";
import type { App } from "@worldbuilder/api";

const baseUrl = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000";
const c = treaty<App>(baseUrl);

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
  importWorld: async (body: Record<string, unknown>) =>
    unwrap(await c.worlds.import.post(body as any)),
  nodes: async (worldId: string, query?: Record<string, string>) =>
    unwrap(await c.worlds({ worldId }).nodes.get({ query: query ?? {} })),
  createNode: async (worldId: string, body: Record<string, unknown>) =>
    unwrap(await c.worlds({ worldId }).nodes.post(body as any)),
  node: async (id: string) => unwrap(await c.nodes({ id }).get()),
  updateNode: async (id: string, body: Record<string, unknown>) =>
    unwrap(await c.nodes({ id }).patch(body as any)),
  deleteNode: async (id: string) => unwrap(await c.nodes({ id }).delete()),
  search: async (worldId: string, q: string) =>
    unwrap(await c.worlds({ worldId }).search.get({ query: { q } })),
  relationTypes: async (worldId: string) =>
    unwrap(await c.worlds({ worldId })["relation-types"].get()),
  createRelationType: async (worldId: string, body: Record<string, unknown>) =>
    unwrap(await c.worlds({ worldId })["relation-types"].post(body as any)),
  deleteRelationType: async (id: string) => unwrap(await c["relation-types"]({ id }).delete()),
  relationships: async (id: string) => unwrap(await c.nodes({ id }).relationships.get()),
  createRelationship: async (body: Record<string, unknown>) =>
    unwrap(await c.relationships.post(body as any)),
  deleteRelationship: async (id: string) => unwrap(await c.relationships({ id }).delete()),
  calendarSystems: async (worldId: string) =>
    unwrap(await c.worlds({ worldId })["calendar-systems"].get()),
  createCalendarSystem: async (worldId: string, body: Record<string, unknown>) =>
    unwrap(await c.worlds({ worldId })["calendar-systems"].post(body as any)),
  timelines: async (worldId: string) => unwrap(await c.worlds({ worldId }).timelines.get()),
  createTimeline: async (worldId: string, body: Record<string, unknown>) =>
    unwrap(await c.worlds({ worldId }).timelines.post(body as any)),
  timelineView: async (worldId: string, timelineIds: string[]) =>
    unwrap(await c.worlds({ worldId })["timeline-view"].get({ query: { timelineIds: timelineIds.join(",") } })),
  createPlacement: async (id: string, body: Record<string, unknown>) =>
    unwrap(await c.nodes({ id }).placements.post(body as any)),
  updatePlacement: async (id: string, body: Record<string, unknown>) =>
    unwrap(await c.placements({ id }).patch(body as any)),
  deletePlacement: async (id: string) => unwrap(await c.placements({ id }).delete()),
  graph: async (worldId: string, query?: Record<string, string>) =>
    unwrap(await c.worlds({ worldId }).graph.get({ query: query ?? {} })),
  tags: async (worldId: string) => unwrap(await c.worlds({ worldId }).tags.get()),
  createTag: async (worldId: string, body: Record<string, unknown>) =>
    unwrap(await c.worlds({ worldId }).tags.post(body as any)),
  deleteTag: async (id: string) => unwrap(await c.tags({ id }).delete()),
  addNodeTag: async (id: string, tagId: string) =>
    unwrap(await c.nodes({ id }).tags.post({ tagId })),
  removeNodeTag: async (id: string, tagId: string) =>
    unwrap(await c.nodes({ id }).tags({ tagId }).delete())
};
