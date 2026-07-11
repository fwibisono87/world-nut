import { expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { app } from "./app";
import { db, sql } from "./db/client";
import { worlds } from "./db/schema";

const integrationTest = process.env.RUN_INTEGRATION === "1" ? test : test.skip;

async function api(path: string, init: RequestInit = {}) {
  const response = await app.handle(
    new Request(`http://localhost${path}`, {
      ...init,
      headers: { "content-type": "application/json", ...init.headers },
    }),
  );
  return { response, body: await response.json() };
}

integrationTest("world-scoped writes, stable slugs, batches, and v2 backups", async () => {
  const first = await api("/worlds", { method: "POST", body: JSON.stringify({ name: "Integration Alpha" }) });
  const second = await api("/worlds", { method: "POST", body: JSON.stringify({ name: "Integration Beta" }) });
  expect(first.response.status).toBe(200);
  expect(second.response.status).toBe(200);

  const worldA = first.body as { id: string; defaultCalendarSystemId: string };
  const worldB = second.body as { id: string; defaultCalendarSystemId: string };
  try {
    const batch = await api(`/worlds/${worldA.id}/nodes/batch`, {
      method: "POST",
      body: JSON.stringify({
        nodes: [
          { kind: "note", name: "Same" },
          { kind: "note", name: "Same" },
        ],
      }),
    });
    expect(batch.response.status).toBe(200);
    const created = (batch.body as { nodes: Array<{ id: string; slug: string }> }).nodes;
    expect(created.map((node) => node.slug)).toEqual(["same", "same-2"]);

    const renamed = await api(`/nodes/${created[0].id}`, {
      method: "PATCH",
      body: JSON.stringify({ name: "Renamed" }),
    });
    expect((renamed.body as { slug: string }).slug).toBe("same");

    const foreignTimeline = await api(`/worlds/${worldA.id}/timelines`, {
      method: "POST",
      body: JSON.stringify({ calendarSystemId: worldB.defaultCalendarSystemId, name: "Invalid" }),
    });
    expect(foreignTimeline.response.status).toBe(400);

    const missingTag = await api(`/worlds/${worldA.id}/nodes?tag=does-not-exist`);
    expect(missingTag.body).toEqual([]);
    const invalidLimit = await api(`/worlds/${worldA.id}/nodes?limit=-1`);
    expect(invalidLimit.response.status).toBe(400);

    const exported = await api(`/worlds/${worldA.id}/export`);
    expect((exported.body as { version: number }).version).toBe(2);
    const imported = await api("/worlds/import", { method: "POST", body: JSON.stringify(exported.body) });
    expect(imported.response.status).toBe(200);
    const importedWorld = imported.body as { id: string };
    const importedNodes = await api(`/worlds/${importedWorld.id}/nodes`);
    expect((importedNodes.body as unknown[]).length).toBe(2);
    await db.delete(worlds).where(eq(worlds.id, importedWorld.id));
  } finally {
    await db.delete(worlds).where(eq(worlds.id, worldA.id));
    await db.delete(worlds).where(eq(worlds.id, worldB.id));
    await sql.end();
  }
});
