import { Elysia, t } from "elysia";
import { and, eq } from "drizzle-orm";
import { TagResponse } from "@worldbuilder/shared";
import { db } from "../db/client";
import { nodes, nodeTags, tags } from "../db/schema";
import { badRequest, notFound } from "../services/http";
import { jsonSafe } from "../services/serialize";

export const tagRoutes = new Elysia()
  .get(
    "/worlds/:worldId/tags",
    async ({ params }) => jsonSafe(await db.select().from(tags).where(eq(tags.worldId, params.worldId))),
    {
      response: t.Array(TagResponse),
    },
  )
  .post(
    "/worlds/:worldId/tags",
    async ({ params, body }) => {
      const [tag] = await db
        .insert(tags)
        .values({ worldId: params.worldId, ...body })
        .returning();
      return tag;
    },
    {
      body: t.Object({
        name: t.String({ minLength: 1 }),
        color: t.Optional(t.Nullable(t.String())),
      }),
    },
  )
  .patch(
    "/tags/:id",
    async ({ params, body }) => {
      const [tag] = await db.update(tags).set(body).where(eq(tags.id, params.id)).returning();
      if (!tag) notFound("Tag not found");
      return tag;
    },
    {
      body: t.Partial(
        t.Object({
          name: t.String({ minLength: 1 }),
          color: t.Nullable(t.String()),
        }),
      ),
    },
  )
  .delete("/tags/:id", async ({ params }) => {
    await db.delete(tags).where(eq(tags.id, params.id));
    return { ok: true };
  })
  .post(
    "/nodes/:id/tags",
    async ({ params, body }) => {
      const [node] = await db.select().from(nodes).where(eq(nodes.id, params.id));
      const [tag] = await db.select().from(tags).where(eq(tags.id, body.tagId));
      if (!node || !tag) notFound("Node or tag not found");
      if (node.worldId !== tag.worldId) badRequest("Node and tag must belong to the same world");
      await db.insert(nodeTags).values({ nodeId: params.id, tagId: body.tagId }).onConflictDoNothing();
      return { ok: true };
    },
    {
      body: t.Object({
        tagId: t.String({ format: "uuid" }),
      }),
    },
  )
  .delete("/nodes/:id/tags/:tagId", async ({ params }) => {
    await db.delete(nodeTags).where(and(eq(nodeTags.nodeId, params.id), eq(nodeTags.tagId, params.tagId)));
    return { ok: true };
  });
