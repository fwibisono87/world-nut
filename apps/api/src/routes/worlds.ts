import { Elysia, t } from "elysia";
import { eq } from "drizzle-orm";
import { ExportBundleSchema, WorldResponse, OkResponse } from "@worldbuilder/shared";
import { Value } from "@sinclair/typebox/value";
import { db } from "../db/client";
import { worlds } from "../db/schema";
import { exportWorld } from "../services/export";
import { importWorld } from "../services/import";
import { createWorld, getWorld } from "../services/worlds";
import { badRequest, notFound } from "../services/http";
import { jsonSafe } from "../services/serialize";

export const worldsRoutes = new Elysia({ prefix: "/worlds" })
  .get("/", async () => jsonSafe(await db.select().from(worlds).orderBy(worlds.createdAt)), {
    response: t.Array(WorldResponse),
  })
  .post("/", async ({ body }) => jsonSafe(await createWorld(body)), {
    body: t.Object({
      name: t.String({ minLength: 1 }),
      summary: t.Optional(t.String()),
      bodyMarkdown: t.Optional(t.String()),
    }),
    response: WorldResponse,
  })
  .get("/:worldId", async ({ params }) => jsonSafe(await getWorld(params.worldId)), {
    response: WorldResponse,
  })
  .patch(
    "/:worldId",
    async ({ params, body }) => {
      const [world] = await db
        .update(worlds)
        .set({ ...body, updatedAt: new Date() })
        .where(eq(worlds.id, params.worldId))
        .returning();
      if (!world) notFound("World not found");
      return jsonSafe(world);
    },
    {
      body: t.Partial(
        t.Object({
          name: t.String({ minLength: 1 }),
          summary: t.Nullable(t.String()),
          bodyMarkdown: t.Nullable(t.String()),
        }),
      ),
      response: WorldResponse,
    },
  )
  .delete(
    "/:worldId",
    async ({ params }) => {
      await db.delete(worlds).where(eq(worlds.id, params.worldId));
      return { ok: true };
    },
    {
      response: OkResponse,
    },
  )
  .get("/:worldId/export", async ({ params }) => exportWorld(params.worldId))
  .post(
    "/import",
    async ({ body }) => {
      const bundle: unknown = body;
      if (typeof bundle !== "object" || bundle === null || !("version" in bundle) || bundle.version !== 2) {
        badRequest("Unsupported export version; only version 2 bundles can be imported");
      }
      if (!Value.Check(ExportBundleSchema, bundle)) {
        const errors = [...Value.Errors(ExportBundleSchema, bundle)].map((e) => e.message);
        badRequest(`Invalid bundle: ${errors.join("; ")}`);
      }
      const world = await importWorld(bundle);
      return jsonSafe(world);
    },
    {
      body: t.Unknown(),
      response: WorldResponse,
    },
  );
