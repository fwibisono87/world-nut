import { Elysia, t } from "elysia";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import {
  extractWikiLinks,
  isNodeKind,
  validateAttributes,
  formatDate,
  slugify,
  type CalendarSystem,
  type NativeDate,
  type Precision,
  type NodeKind,
  NodeCreateRequest,
  NodeResponse,
  NodeDetailResponse,
  NodeBatchResponse,
  OkResponse,
} from "@worldbuilder/shared";
import { db } from "../db/client";
import {
  calendarSystems,
  mentions,
  nodes,
  nodeTags,
  placements,
  relationships,
  relationTypes,
  tags,
  timelines,
} from "../db/schema";
import { badRequest, notFound } from "../services/http";
import { rebuildMentions } from "../services/mentions";
import { uniqueNodeSlug } from "../services/slug";
import { jsonSafe } from "../services/serialize";
import { getWorld } from "../services/worlds";

const nodeBody = NodeCreateRequest;

function validateNodeInput(body: { kind: string; attributes?: Record<string, unknown> }) {
  if (!isNodeKind(body.kind)) badRequest(`Unsupported node kind: ${body.kind}`);
  const errors = validateAttributes(body.kind, body.attributes ?? {});
  if (errors.length > 0) badRequest(`Attribute validation: ${errors.join("; ")}`);
}

function parseLimit(value: string | undefined, fallback: number, maximum: number) {
  if (value === undefined) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) badRequest("limit must be a positive integer");
  return Math.min(parsed, maximum);
}

export const nodesRoutes = new Elysia()
  .get(
    "/worlds/:worldId/nodes",
    async ({ params, query }) => {
      const clauses = [eq(nodes.worldId, params.worldId)];
      if (query.kind) {
        if (!isNodeKind(query.kind)) badRequest(`Unsupported node kind: ${query.kind}`);
        clauses.push(eq(nodes.kind, query.kind));
      }
      if (query.q) {
        clauses.push(
          sql`(${nodes.searchTsv} @@ websearch_to_tsquery('simple', ${query.q}) OR ${nodes.name} ILIKE ${`%${query.q}%`} OR word_similarity(${query.q}, ${nodes.name}) > 0.3)`,
        );
      }

      if (query.tag) {
        const tagRow = await db
          .select()
          .from(tags)
          .where(and(eq(tags.worldId, params.worldId), eq(tags.name, query.tag)))
          .limit(1);
        if (tagRow.length > 0) {
          const nodeIdsWithTag = db
            .select({ nodeId: nodeTags.nodeId })
            .from(nodeTags)
            .where(eq(nodeTags.tagId, tagRow[0].id));
          clauses.push(inArray(nodes.id, nodeIdsWithTag));
        } else return [];
      }

      const rows = await db
        .select()
        .from(nodes)
        .where(and(...clauses))
        .orderBy(
          query.q ? sql`ts_rank(${nodes.searchTsv}, websearch_to_tsquery('simple', ${query.q})) DESC` : sql`1`,
          desc(nodes.updatedAt),
        )
        .limit(parseLimit(query.limit, 50, 1000));

      return jsonSafe(rows);
    },
    {
      query: t.Object({
        kind: t.Optional(t.String()),
        q: t.Optional(t.String()),
        tag: t.Optional(t.String()),
        limit: t.Optional(t.String()),
      }),
      response: t.Array(NodeResponse),
    },
  )
  .post(
    "/worlds/:worldId/nodes",
    async ({ params, body }) => {
      validateNodeInput(body);
      await getWorld(params.worldId);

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
          coverImageUrl: body.coverImageUrl,
        })
        .returning();

      await rebuildMentions(node.id, node.worldId, node.bodyMarkdown);
      return jsonSafe(node);
    },
    { body: nodeBody, response: NodeResponse },
  )
  .post(
    "/worlds/:worldId/nodes/batch",
    async ({ params, body }) => {
      await getWorld(params.worldId);
      for (const input of body.nodes) validateNodeInput(input);
      if (body.nodes.length === 0) badRequest("At least one node is required");

      return db.transaction(async (tx) => {
        const existing = await tx.select({ slug: nodes.slug }).from(nodes).where(eq(nodes.worldId, params.worldId));
        const used = new Set(existing.map((row) => row.slug));
        const created = [];
        for (const input of body.nodes) {
          const base = slugify(input.name);
          let slug = base;
          let suffix = 2;
          while (used.has(slug)) slug = `${base}-${suffix++}`;
          used.add(slug);
          const [node] = await tx
            .insert(nodes)
            .values({
              worldId: params.worldId,
              kind: input.kind,
              name: input.name,
              slug,
              summary: input.summary,
              bodyMarkdown: input.bodyMarkdown,
              attributes: input.attributes ?? {},
              coverImageUrl: input.coverImageUrl,
            })
            .returning();
          await rebuildMentions(node.id, params.worldId, node.bodyMarkdown, tx as unknown as typeof db);
          created.push(node);
        }
        return jsonSafe({ nodes: created });
      });
    },
    {
      body: t.Object({ nodes: t.Array(nodeBody, { minItems: 1, maxItems: 50 }) }),
      response: NodeBatchResponse,
    },
  )
  .get(
    "/nodes/:id",
    async ({ params }) => {
      const [node] = await db.select().from(nodes).where(eq(nodes.id, params.id));
      if (!node) notFound("Node not found");

      const outgoing = await db
        .select({
          relationship: relationships,
          type: relationTypes,
          target: { id: nodes.id, name: nodes.name, kind: nodes.kind },
        })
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
        node: slugToNode.get(link.slug) ?? null,
      }));

      const nodeTagsList = await db
        .select({ id: tags.id, name: tags.name, color: tags.color })
        .from(nodeTags)
        .innerJoin(tags, eq(nodeTags.tagId, tags.id))
        .where(eq(nodeTags.nodeId, params.id));

      const nodePlacements = await db
        .select({
          placement: placements,
          timeline: timelines,
          calendarSystem: calendarSystems,
        })
        .from(placements)
        .innerJoin(timelines, eq(placements.timelineId, timelines.id))
        .innerJoin(calendarSystems, eq(timelines.calendarSystemId, calendarSystems.id))
        .where(eq(placements.nodeId, params.id))
        .orderBy(placements.sortStart);

      const placementsWithLabels = nodePlacements.map((row) => {
        const system: CalendarSystem = {
          id: row.calendarSystem.id,
          name: row.calendarSystem.name,
          kind: row.calendarSystem.kind as "gregorian" | "custom",
          config: row.calendarSystem.config as CalendarSystem["config"],
        };
        return {
          ...row.placement,
          timeline: { id: row.timeline.id, name: row.timeline.name, color: row.timeline.color },
          formattedDate:
            row.placement.labelOverride ??
            formatDate(row.placement.native as NativeDate, system, row.placement.precision as Precision),
        };
      });

      return jsonSafe({
        node,
        tags: nodeTagsList,
        placements: placementsWithLabels,
        relationships: outgoing,
        mentionsResolved,
        backlinks: [
          ...inboundDirected.map((item) => ({
            node: item.source,
            label: item.type.inverseName,
            via: "relationship" as const,
          })),
          ...inboundUndirectedAsTarget.map((item) => ({
            node: item.source,
            label: item.type.name,
            via: "relationship" as const,
          })),
          ...inboundUndirectedAsSource.map((item) => ({
            node: item.source,
            label: item.type.name,
            via: "relationship" as const,
          })),
          ...inboundMentions.map((item) => ({
            node: item.source,
            label: "mentioned by",
            via: "mention" as const,
          })),
        ],
      });
    },
    {
      response: NodeDetailResponse,
    },
  )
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

      const [node] = await db
        .update(nodes)
        .set({
          ...body,
          updatedAt: new Date(),
        })
        .where(eq(nodes.id, params.id))
        .returning();

      await rebuildMentions(node.id, node.worldId, node.bodyMarkdown);
      return jsonSafe(node);
    },
    { body: t.Partial(nodeBody), response: NodeResponse },
  )
  .delete(
    "/nodes/:id",
    async ({ params }) => {
      await db.delete(nodes).where(eq(nodes.id, params.id));
      return { ok: true };
    },
    {
      response: OkResponse,
    },
  )
  .get(
    "/worlds/:worldId/search",
    async ({ params, query }) => {
      const limit = parseLimit(query.limit, 20, 100);
      if (query.kind && !isNodeKind(query.kind)) badRequest(`Unsupported node kind: ${query.kind}`);
      return jsonSafe(
        await db
          .select()
          .from(nodes)
          .where(
            and(
              eq(nodes.worldId, params.worldId),
              query.kind ? eq(nodes.kind, query.kind) : undefined,
              query.q
                ? sql`(
            ${nodes.searchTsv} @@ websearch_to_tsquery('simple', ${query.q})
            OR ${nodes.name} ILIKE ${`%${query.q}%`}
            OR word_similarity(${query.q}, ${nodes.name}) > 0.3
          )`
                : undefined,
            ),
          )
          .orderBy(
            query.q ? sql`ts_rank(${nodes.searchTsv}, websearch_to_tsquery('simple', ${query.q})) DESC` : sql`1`,
            sql`word_similarity(${query.q ?? ""}, ${nodes.name}) desc`,
            desc(nodes.updatedAt),
          )
          .limit(limit),
      );
    },
    {
      query: t.Object({
        q: t.Optional(t.String()),
        kind: t.Optional(t.String()),
        limit: t.Optional(t.String()),
      }),
      response: t.Array(NodeResponse),
    },
  );
