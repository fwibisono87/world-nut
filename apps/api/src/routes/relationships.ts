import { Elysia, t } from "elysia";
import { and, eq, inArray, isNull, or } from "drizzle-orm";
import {
  RelationTypeResponse,
  RelationshipResponse,
  GraphResponse,
  NodeKindSchema,
  OkResponse,
} from "@worldbuilder/shared";
import { db } from "../db/client";
import { mentions, nodes, relationships, relationTypes } from "../db/schema";
import { badRequest, notFound } from "../services/http";
import { jsonSafe } from "../services/serialize";

export const relationshipRoutes = new Elysia()
  .get(
    "/worlds/:worldId/relation-types",
    async ({ params }) =>
      jsonSafe(
        await db
          .select()
          .from(relationTypes)
          .where(or(eq(relationTypes.worldId, params.worldId), isNull(relationTypes.worldId))),
      ),
    {
      response: t.Array(RelationTypeResponse),
    },
  )
  .post(
    "/worlds/:worldId/relation-types",
    async ({ params, body }) => {
      const [type] = await db
        .insert(relationTypes)
        .values({ worldId: params.worldId, ...body })
        .returning();
      return type;
    },
    {
      body: t.Object({
        name: t.String({ minLength: 1 }),
        inverseName: t.String({ minLength: 1 }),
        directed: t.Boolean(),
        sourceKind: t.Optional(t.Nullable(NodeKindSchema)),
        targetKind: t.Optional(t.Nullable(NodeKindSchema)),
      }),
    },
  )
  .patch(
    "/relation-types/:id",
    async ({ params, body }) => {
      if (Object.keys(body).length === 0) {
        const [existing] = await db.select().from(relationTypes).where(eq(relationTypes.id, params.id)).limit(1);
        if (!existing) notFound("Relation type not found");
        return existing;
      }
      const [type] = await db.update(relationTypes).set(body).where(eq(relationTypes.id, params.id)).returning();
      if (!type) notFound("Relation type not found");
      return type;
    },
    {
      body: t.Partial(
        t.Object({
          name: t.String({ minLength: 1 }),
          inverseName: t.String({ minLength: 1 }),
          directed: t.Boolean(),
          sourceKind: t.Nullable(NodeKindSchema),
          targetKind: t.Nullable(NodeKindSchema),
        }),
      ),
    },
  )
  .delete(
    "/relation-types/:id",
    async ({ params }) => {
      await db.delete(relationTypes).where(eq(relationTypes.id, params.id));
      return { ok: true };
    },
    {
      response: OkResponse,
    },
  )
  .post(
    "/relationships",
    async ({ body }) => {
      const [source] = await db.select().from(nodes).where(eq(nodes.id, body.sourceNodeId));
      const [target] = await db.select().from(nodes).where(eq(nodes.id, body.targetNodeId));
      const [type] = await db.select().from(relationTypes).where(eq(relationTypes.id, body.relationTypeId));

      if (!source || !target || !type) notFound("Relationship input not found");
      if (source.worldId !== target.worldId) badRequest("Relationships cannot cross worlds");
      if (type.worldId !== null && type.worldId !== source.worldId)
        badRequest("Relation type belongs to another world");
      if (type.sourceKind && type.sourceKind !== source.kind) badRequest("Source kind does not match relation type");
      if (type.targetKind && type.targetKind !== target.kind) badRequest("Target kind does not match relation type");

      const [relationship] = await db
        .insert(relationships)
        .values({ worldId: source.worldId, ...body })
        .onConflictDoNothing()
        .returning();

      return jsonSafe(relationship);
    },
    {
      body: t.Object({
        sourceNodeId: t.String({ format: "uuid" }),
        targetNodeId: t.String({ format: "uuid" }),
        relationTypeId: t.String({ format: "uuid" }),
        note: t.Optional(t.Nullable(t.String())),
      }),
      response: RelationshipResponse,
    },
  )
  .delete(
    "/relationships/:id",
    async ({ params }) => {
      await db.delete(relationships).where(eq(relationships.id, params.id));
      return { ok: true };
    },
    {
      response: OkResponse,
    },
  )
  .get("/nodes/:id/relationships", async ({ params }) =>
    db
      .select({ relationship: relationships, type: relationTypes })
      .from(relationships)
      .innerJoin(relationTypes, eq(relationships.relationTypeId, relationTypes.id))
      .where(or(eq(relationships.sourceNodeId, params.id), eq(relationships.targetNodeId, params.id))),
  )
  .get("/nodes/:id/backlinks", async ({ params }) => {
    const inbound = await db
      .select({ relationship: relationships, type: relationTypes, source: nodes })
      .from(relationships)
      .innerJoin(relationTypes, eq(relationships.relationTypeId, relationTypes.id))
      .innerJoin(nodes, eq(relationships.sourceNodeId, nodes.id))
      .where(eq(relationships.targetNodeId, params.id));

    return inbound.map((item) => ({
      node: item.source,
      label: item.type.directed ? item.type.inverseName : item.type.name,
      via: "relationship",
    }));
  })
  .get(
    "/worlds/:worldId/graph",
    async ({ params, query }) => {
      const limit = Math.min(Number(query.limit) || 200, 1000);
      const kindFilter = query.kind ?? null;
      const relTypeFilter = query.relationType ?? null;
      const includeMentions = query.includeMentions === "true";

      const nodeClauses = [eq(nodes.worldId, params.worldId)];
      if (kindFilter) nodeClauses.push(eq(nodes.kind, kindFilter));

      const graphNodes = await db
        .select({ id: nodes.id, name: nodes.name, kind: nodes.kind })
        .from(nodes)
        .where(and(...nodeClauses))
        .limit(limit);

      const nodeIds = graphNodes.map((n) => n.id);
      if (nodeIds.length === 0) return { nodes: [], edges: [] };

      const relClauses = [
        eq(relationships.worldId, params.worldId),
        inArray(relationships.sourceNodeId, nodeIds),
        inArray(relationships.targetNodeId, nodeIds),
      ];

      let relRows: Array<{ sourceNodeId: string; targetNodeId: string; typeName: string; directed: boolean }>;

      if (relTypeFilter) {
        relRows = await db
          .select({
            sourceNodeId: relationships.sourceNodeId,
            targetNodeId: relationships.targetNodeId,
            typeName: relationTypes.name,
            directed: relationTypes.directed,
          })
          .from(relationships)
          .innerJoin(relationTypes, eq(relationships.relationTypeId, relationTypes.id))
          .where(and(...relClauses, eq(relationTypes.id, relTypeFilter)));
      } else {
        relRows = await db
          .select({
            sourceNodeId: relationships.sourceNodeId,
            targetNodeId: relationships.targetNodeId,
            typeName: relationTypes.name,
            directed: relationTypes.directed,
          })
          .from(relationships)
          .innerJoin(relationTypes, eq(relationships.relationTypeId, relationTypes.id))
          .where(and(...relClauses));
      }

      const edges: Array<{ source: string; target: string; label: string; type: string; directed: boolean }> =
        relRows.map((r) => ({
          source: r.sourceNodeId,
          target: r.targetNodeId,
          label: r.typeName,
          type: "relationship",
          directed: r.directed,
        }));

      if (includeMentions) {
        const mentionRows = await db
          .select({ sourceNodeId: mentions.sourceNodeId, targetNodeId: mentions.targetNodeId })
          .from(mentions)
          .where(and(inArray(mentions.sourceNodeId, nodeIds), inArray(mentions.targetNodeId, nodeIds)));
        for (const m of mentionRows) {
          edges.push({
            source: m.sourceNodeId,
            target: m.targetNodeId,
            label: "mentions",
            type: "mention" as const,
            directed: true,
          });
        }
      }

      return jsonSafe({ nodes: graphNodes, edges });
    },
    {
      query: t.Object({
        kind: t.Optional(t.String()),
        relationType: t.Optional(t.String()),
        includeMentions: t.Optional(t.String()),
        limit: t.Optional(t.String()),
      }),
      response: GraphResponse,
    },
  );
