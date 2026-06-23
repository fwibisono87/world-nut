import { Elysia, t } from "elysia";
import { eq } from "drizzle-orm";
import { db } from "../db/client";
import { worlds } from "../db/schema";
import { exportWorld } from "../services/export";
import { createWorld, getWorld } from "../services/worlds";

export const worldsRoutes = new Elysia({ prefix: "/worlds" })
  .get("/", async () => db.select().from(worlds).orderBy(worlds.createdAt))
  .post(
    "/",
    async ({ body }) => createWorld(body),
    {
      body: t.Object({
        name: t.String({ minLength: 1 }),
        summary: t.Optional(t.String()),
        bodyMarkdown: t.Optional(t.String())
      })
    }
  )
  .get("/:worldId", async ({ params }) => getWorld(params.worldId))
  .patch(
    "/:worldId",
    async ({ params, body }) => {
      const [world] = await db
        .update(worlds)
        .set({ ...body, updatedAt: new Date() })
        .where(eq(worlds.id, params.worldId))
        .returning();
      return world;
    },
    {
      body: t.Partial(t.Object({
        name: t.String({ minLength: 1 }),
        summary: t.Nullable(t.String()),
        bodyMarkdown: t.Nullable(t.String())
      }))
    }
  )
  .delete("/:worldId", async ({ params }) => {
    await db.delete(worlds).where(eq(worlds.id, params.worldId));
    return { ok: true };
  })
  .get("/:worldId/export", async ({ params }) => exportWorld(params.worldId));
