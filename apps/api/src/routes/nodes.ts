import { Elysia, t } from "elysia";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { extractWikiLinks, isNodeKind, validateAttributes, type NodeKind, NodeResponse, NodeDetailResponse, OkResponse } from "@worldbuilder/shared";
import { db } from "../db/client";
import { mentions, nodes, nodeTags, relationships, relationTypes, tags } from "../db/schema";
import { badRequest, notFound } from "../services/http";
import { rebuildMentions } from "../services/mentions";
import { uniqueNodeSlug } from "../services/slug";
import { jsonSafe } from "../services/serialize";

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
      if (query.q) {
        clauses.push(
          sql`(${nodes.searchTsv} @@ websearch_to_tsquery('simple', ${query.q}) OR ${nodes.name} ILIKE ${`%${query.q}%`})`
        );
      }

      if (query.tag) {
        const tagRow = await db.select().from(tags).where(and(eq(tags.worldId, params.worldId), eq(tags.name, query.tag))).limit(1);
        if (tagRow.length > 0) {
          const nodeIdsWithTag = db
            .select({ nodeId: nodeTags.nodeId })
            .from(nodeTags)
            .where(eq(nodeTags.tagId, tagRow[0].id));
          clauses.push(inArray(nodes.id, nodeIdsWithTag));
        }
      }

      const rows = await db
        .select()
        .from(nodes)
        .where(and(...clauses))
        .orderBy(
          query.q ? sql`ts_rank(${nodes.searchTsv}, websearch_to_tsquery('simple', ${query.q})) DESC` : sql`1`,
          desc(nodes.updatedAt)
        )
        .limit(Math.min(Number(query.limit) || 50, 1000));

      return jsonSafe(rows);
    },
    {
      query: t.Object({
        kind: t.Optional(t.String()),
        q: t.Optional(t.String()),
        tag: t.Optional(t.String()),
        limit: t.Optional(t.String())
      }),
      response: t.Array(NodeResponse)
    }
  )
  .post(
    "/worlds/:worldId/nodes",
    async ({ params, body }) => {
      if (!isNodeKind(body.kind)) badRequest(`Unsupported node kind: ${body.kind}`);

      const attrErrors = validateAttributes(body.kind as NodeKind, body.attributes ?? {});
      if (attrErrors.length > 0) badRequest(`Attribute validation: ${attrErrors.join("; ")}`);

      const slug = await uniqueNodeSlug(body.name, params.worldId);

      const [node] = await db
        .insert(nodes)
        .values({
          worldId: params.worldId,
          kind: body.kind,
          name: body.name,
          slug,
          summary: body.summary,
          bodyMarkdown: body.bodyMarkdown,
          attributes: body.attributes ?? {},
          coverImageUrl: body.coverImageUrl
        })
        .returning();

      await rebuildMentions(node.id, node.worldId, node.bodyMarkdown);
      return jsonSafe(node);
    },
    { body: nodeBody, response: NodeResponse }
  )
  .get("/nodes/:id", async ({ params }) => {
    const [node] = await db.select().from(nodes).where(eq(nodes.id, params.id));
    if (!node) notFound("Node not found");

    const outgoing = await db
      .select({ relationship: relationships, type: relationTypes, target: { id: nodes.id, name: nodes.name, kind: nodes.kind } })
      .from(relationships)
      .innerJoin(relationTypes, eq(relationships.relationTypeId, relationTypes.id))
      .innerJoin(nodes, eq(relationships.targetNodeId, nodes.id))
      .where(and(eq(relationships.sourceNodeId, params.id), eq(relationTypes.directed, true)));

    const inboundDirected = await db
      .select({ relationship: relationships, type: relationTypes, source: nodes })
      .from(relationships)
      .innerJoin(relationTypes, eq(relationships.relationTypeId, relationTypes.id))
      .innerJoin(nodes, eq(relationships.sourceNodeId, nodes.id))
      .where(and(eq(relationships.targetNodeId, params.id), eq(relationTypes.directed, true)));

    const inboundUndirectedAsTarget = await db
      .select({ relationship: relationships, type: relationTypes, source: nodes })
      .from(relationships)
      .innerJoin(relationTypes, eq(relationships.relationTypeId, relationTypes.id))
      .innerJoin(nodes, eq(relationships.sourceNodeId, nodes.id))
      .where(and(eq(relationships.targetNodeId, params.id), eq(relationTypes.directed, false)));

    const inboundUndirectedAsSource = await db
      .select({ relationship: relationships, type: relationTypes, source: nodes })
      .from(relationships)
      .innerJoin(relationTypes, eq(relationships.relationTypeId, relationTypes.id))
      .innerJoin(nodes, eq(relationships.targetNodeId, nodes.id))
      .where(and(eq(relationships.sourceNodeId, params.id), eq(relationTypes.directed, false)));

    const inboundMentions = await db
      .select({ source: nodes })
      .from(mentions)
      .innerJoin(nodes, eq(mentions.sourceNodeId, nodes.id))
      .where(eq(mentions.targetNodeId, params.id));

    const wikiLinks = extractWikiLinks(node.bodyMarkdown);
    const mentionedSlugs = [...new Set(wikiLinks.map((l) => l.slug))];
    let mentionedNodes: Array<{ id: string; name: string; slug: string; kind: string }> = [];
    if (mentionedSlugs.length > 0) {
      mentionedNodes = await db
        .select({ id: nodes.id, name: nodes.name, slug: nodes.slug, kind: nodes.kind })
        .from(nodes)
        .where(and(eq(nodes.worldId, node.worldId), inArray(nodes.slug, mentionedSlugs)));
    }
    const slugToNode = new Map(mentionedNodes.map((n) => [n.slug, n]));
    const mentionsResolved = wikiLinks.map((link) => ({
      raw: link.raw,
      target: link.target,
      display: link.display,
      slug: link.slug,
      node: slugToNode.get(link.slug) ?? null
    }));

    const nodeTagsList = await db
      .select({ id: tags.id, name: tags.name, color: tags.color })
      .from(nodeTags)
      .innerJoin(tags, eq(nodeTags.tagId, tags.id))
      .where(eq(nodeTags.nodeId, params.id));

    return jsonSafe({
      node,
      tags: nodeTagsList,
      relationships: outgoing,
      mentionsResolved,
      backlinks: [
        ...inboundDirected.map((item) => ({
          node: item.source,
          label: item.type.inverseName,
          via: "relationship" as const
        })),
        ...inboundUndirectedAsTarget.map((item) => ({
          node: item.source,
          label: item.type.name,
          via: "relationship" as const
        })),
        ...inboundUndirectedAsSource.map((item) => ({
          node: item.source,
          label: item.type.name,
          via: "relationship" as const
        })),
        ...inboundMentions.map((item) => ({
          node: item.source,
          label: "mentioned by",
          via: "mention" as const
        }))
      ]
    });
  }, {
    response: NodeDetailResponse
  })
  .patch(
    "/nodes/:id",
    async ({ params, body }) => {
      const existing = await db.select().from(nodes).where(eq(nodes.id, params.id)).limit(1);
      if (!existing.length) notFound("Node not found");
      const current = existing[0];

      const kind = (body.kind ?? current.kind) as string;
      if (body.kind && !isNodeKind(body.kind)) badRequest(`Unsupported node kind: ${body.kind}`);

      if (body.attributes) {
        const attrErrors = validateAttributes(kind as NodeKind, body.attributes);
        if (attrErrors.length > 0) badRequest(`Attribute validation: ${attrErrors.join("; ")}`);
      }

      const slug = body.name ? await uniqueNodeSlug(body.name, current.worldId) : undefined;

      const [node] = await db
        .update(nodes)
        .set({
          ...body,
          slug,
          updatedAt: new Date()
        })
        .where(eq(nodes.id, params.id))
        .returning();

      await rebuildMentions(node.id, node.worldId, node.bodyMarkdown);
      return jsonSafe(node);
    },
    { body: t.Partial(nodeBody), response: NodeResponse }
  )
  .delete("/nodes/:id", async ({ params }) => {
    await db.delete(nodes).where(eq(nodes.id, params.id));
    return { ok: true };
  }, {
    response: OkResponse
  })
  .get(
    "/worlds/:worldId/search",
    async ({ params, query }) => {
      const limit = Math.min(Number(query.limit) || 20, 100);
      return jsonSafe(await db
        .select()
        .from(nodes)
        .where(and(
          eq(nodes.worldId, params.worldId),
          query.kind ? eq(nodes.kind, query.kind) : undefined,
          query.q ? sql`(
            ${nodes.searchTsv} @@ websearch_to_tsquery('simple', ${query.q})
            OR ${nodes.name} ILIKE ${`%${query.q}%`}
            OR similarity(${nodes.name}, ${query.q}) > 0.2
          )` : undefined
        ))
        .orderBy(
          query.q ? sql`ts_rank(${nodes.searchTsv}, websearch_to_tsquery('simple', ${query.q})) DESC` : sql`1`,
          sql`similarity(${nodes.name}, ${query.q ?? ""}) desc`,
          desc(nodes.updatedAt)
        )
        .limit(limit));
    },
    {
      query: t.Object({
        q: t.Optional(t.String()),
        kind: t.Optional(t.String()),
        limit: t.Optional(t.String())
      }),
      response: t.Array(NodeResponse)
    }
  );
