const baseUrl = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...init?.headers
    }
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error ?? response.statusText);
  }

  return response.json() as Promise<T>;
}

export const api = {
  worlds: () => request<any[]>("/worlds/"),
  createWorld: (body: Record<string, unknown>) => request<any>("/worlds/", { method: "POST", body: JSON.stringify(body) }),
  world: (worldId: string) => request<any>(`/worlds/${worldId}`),
  exportWorld: (worldId: string) => request<any>(`/worlds/${worldId}/export`),
  importWorld: (body: Record<string, unknown>) => request<any>("/worlds/import", { method: "POST", body: JSON.stringify(body) }),
  nodes: (worldId: string, query = "") => request<any[]>(`/worlds/${worldId}/nodes${query}`),
  createNode: (worldId: string, body: Record<string, unknown>) =>
    request<any>(`/worlds/${worldId}/nodes`, { method: "POST", body: JSON.stringify(body) }),
  node: (nodeId: string) => request<any>(`/nodes/${nodeId}`),
  updateNode: (nodeId: string, body: Record<string, unknown>) =>
    request<any>(`/nodes/${nodeId}`, { method: "PATCH", body: JSON.stringify(body) }),
  deleteNode: (nodeId: string) =>
    request<{ ok: boolean }>(`/nodes/${nodeId}`, { method: "DELETE" }),
  search: (worldId: string, q: string) => request<any[]>(`/worlds/${worldId}/search?q=${encodeURIComponent(q)}`),
  relationTypes: (worldId: string) => request<any[]>(`/worlds/${worldId}/relation-types`),
  createRelationType: (worldId: string, body: Record<string, unknown>) =>
    request<any>(`/worlds/${worldId}/relation-types`, { method: "POST", body: JSON.stringify(body) }),
  deleteRelationType: (id: string) =>
    request<{ ok: boolean }>(`/relation-types/${id}`, { method: "DELETE" }),
  relationships: (nodeId: string) => request<any[]>(`/nodes/${nodeId}/relationships`),
  createRelationship: (body: Record<string, unknown>) =>
    request<any>("/relationships", { method: "POST", body: JSON.stringify(body) }),
  deleteRelationship: (id: string) =>
    request<{ ok: boolean }>(`/relationships/${id}`, { method: "DELETE" }),
  calendarSystems: (worldId: string) => request<any[]>(`/worlds/${worldId}/calendar-systems`),
  createCalendarSystem: (worldId: string, body: Record<string, unknown>) =>
    request<any>(`/worlds/${worldId}/calendar-systems`, { method: "POST", body: JSON.stringify(body) }),
  timelines: (worldId: string) => request<any[]>(`/worlds/${worldId}/timelines`),
  createTimeline: (worldId: string, body: Record<string, unknown>) =>
    request<any>(`/worlds/${worldId}/timelines`, { method: "POST", body: JSON.stringify(body) }),
  timelineView: (worldId: string, timelineIds: string[]) =>
    request<any>(`/worlds/${worldId}/timeline-view?timelineIds=${timelineIds.join(",")}`),
  createPlacement: (nodeId: string, body: Record<string, unknown>) =>
    request<any>(`/nodes/${nodeId}/placements`, { method: "POST", body: JSON.stringify(body) }),
  updatePlacement: (id: string, body: Record<string, unknown>) =>
    request<any>(`/placements/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  deletePlacement: (id: string) =>
    request<{ ok: boolean }>(`/placements/${id}`, { method: "DELETE" }),
  graph: (worldId: string, query = "") =>
    request<{ nodes: any[]; edges: any[] }>(`/worlds/${worldId}/graph${query}`),
  tags: (worldId: string) => request<any[]>(`/worlds/${worldId}/tags`),
  createTag: (worldId: string, body: Record<string, unknown>) =>
    request<any>(`/worlds/${worldId}/tags`, { method: "POST", body: JSON.stringify(body) }),
  deleteTag: (id: string) => request<{ ok: boolean }>(`/tags/${id}`, { method: "DELETE" }),
  addNodeTag: (nodeId: string, tagId: string) =>
    request<any>(`/nodes/${nodeId}/tags`, { method: "POST", body: JSON.stringify({ tagId }) }),
  removeNodeTag: (nodeId: string, tagId: string) =>
    request<{ ok: boolean }>(`/nodes/${nodeId}/tags/${tagId}`, { method: "DELETE" })
};
