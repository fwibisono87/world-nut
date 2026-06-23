import { Elysia, t } from "elysia";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { isNodeKind, slugify } from "@worldbuilder/shared";
import { db } from "../db/client";
import { mentions, nodes, relationships, relationTypes } from "../db/schema";
import { badRequest, notFound } from "../services/http";
import { rebuildMentions } from "../services/mentions";

const nodeBody = t.Object({
  kind: t.String(),
  name: t.String({ minLength: 1 }),
  summary: t.Optional(t.Nullable(t.String())),
  bodyMarkdown: t.Optional(t.Nullable(t.String())),
  attributes: t.Optional(t.Record(t.String(), t.Unknown())),
  coverImageUrl: t.Optional(t.Nullable(t.String()))
});

export const nodesRoutes = new Elysia()
  .get(
    "/worlds/:worldId/nodes",
    async ({ params, query }) => {
      const clauses = [eq(nodes.worldId, params.worldId)];
      if (query.kind) clauses.push(eq(nodes.kind, query.kind));
      if (query.q) clauses.push(or(ilike(nodes.name, `%${query.q}%`), ilike(nodes.summary, `%${query.q}%`))!);

      return db
        .select()
        .from(nodes)
        .where(and(...clauses))
        .orderBy(desc(nodes.updatedAt))
        .limit(query.limit ? Number(query.limit) : 50);
    },
    {
      query: t.Object({
        kind: t.Optional(t.String()),
        q: t.Optional(t.String()),
        limit: t.Optional(t.String())
      })
    }
  )
  .post(
    "/worlds/:worldId/nodes",
    async ({ params, body }) => {
      if (!isNodeKind(body.kind)) badRequest(`Unsupported node kind: ${body.kind}`);

      const [node] = await db
        .insert(nodes)
        .values({
          worldId: params.worldId,
          kind: body.kind,
          name: body.name,
          slug: slugify(body.name),
          summary: body.summary,
          bodyMarkdown: body.bodyMarkdown,
          attributes: body.attributes ?? {},
          coverImageUrl: body.coverImageUrl
        })
        .returning();

      await rebuildMentions(node.id, node.worldId, node.bodyMarkdown);
      return node;
    },
    { body: nodeBody }
  )
  .get("/nodes/:id", async ({ params }) => {
    const [node] = await db.select().from(nodes).where(eq(nodes.id, params.id));
    if (!node) notFound("Node not found");

    const outgoing = await db
      .select({ relationship: relationships, type: relationTypes })
      .from(relationships)
      .innerJoin(relationTypes, eq(relationships.relationTypeId, relationTypes.id))
      .where(eq(relationships.sourceNodeId, params.id));

    const inbound = await db
      .select({ relationship: relationships, type: relationTypes, source: nodes })
      .from(relationships)
      .innerJoin(relationTypes, eq(relationships.relationTypeId, relationTypes.id))
      .innerJoin(nodes, eq(relationships.sourceNodeId, nodes.id))
      .where(eq(relationships.targetNodeId, params.id));

    const inboundMentions = await db
      .select({ source: nodes })
      .from(mentions)
      .innerJoin(nodes, eq(mentions.sourceNodeId, nodes.id))
      .where(eq(mentions.targetNodeId, params.id));

    return {
      node,
      relationships: outgoing,
      backlinks: [
        ...inbound.map((item) => ({
          node: item.source,
          label: item.type.directed ? item.type.inverseName : item.type.name,
          via: "relationship"
        })),
        ...inboundMentions.map((item) => ({
          node: item.source,
          label: "mentioned by",
          via: "mention"
        }))
      ]
    };
  })
  .patch(
    "/nodes/:id",
    async ({ params, body }) => {
      if (body.kind && !isNodeKind(body.kind)) badRequest(`Unsupported node kind: ${body.kind}`);

      const [node] = await db
        .update(nodes)
        .set({
          ...body,
          slug: body.name ? slugify(body.name) : undefined,
          updatedAt: new Date()
        })
        .where(eq(nodes.id, params.id))
        .returning();

      if (!node) notFound("Node not found");
      await rebuildMentions(node.id, node.worldId, node.bodyMarkdown);
      return node;
    },
    { body: t.Partial(nodeBody) }
  )
  .delete("/nodes/:id", async ({ params }) => {
    await db.delete(nodes).where(eq(nodes.id, params.id));
    return { ok: true };
  })
  .get(
    "/worlds/:worldId/search",
    async ({ params, query }) =>
      db
        .select()
        .from(nodes)
        .where(and(
          eq(nodes.worldId, params.worldId),
          query.kind ? eq(nodes.kind, query.kind) : undefined,
          query.q ? sql`(${nodes.name} ilike ${`%${query.q}%`} or similarity(${nodes.name}, ${query.q}) > 0.2)` : undefined
        ))
        .orderBy(sql`similarity(${nodes.name}, ${query.q ?? ""}) desc`, desc(nodes.updatedAt))
        .limit(query.limit ? Number(query.limit) : 20),
    {
      query: t.Object({
        q: t.Optional(t.String()),
        kind: t.Optional(t.String()),
        limit: t.Optional(t.String())
      })
    }
  );
