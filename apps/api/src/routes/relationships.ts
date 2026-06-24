import { Elysia, t } from "elysia";
import { eq, isNull, or } from "drizzle-orm";
import { db } from "../db/client";
import { nodes, relationships, relationTypes } from "../db/schema";
import { badRequest, notFound } from "../services/http";

export const relationshipRoutes = new Elysia()
  .get("/worlds/:worldId/relation-types", async ({ params }) =>
    db.select().from(relationTypes).where(or(eq(relationTypes.worldId, params.worldId), isNull(relationTypes.worldId)))
  )
  .post(
    "/worlds/:worldId/relation-types",
    async ({ params, body }) => {
      const [type] = await db.insert(relationTypes).values({ worldId: params.worldId, ...body }).returning();
      return type;
    },
    {
      body: t.Object({
        name: t.String({ minLength: 1 }),
        inverseName: t.String({ minLength: 1 }),
        directed: t.Boolean(),
        sourceKind: t.Optional(t.Nullable(t.String())),
        targetKind: t.Optional(t.Nullable(t.String()))
      })
    }
  )
  .patch(
    "/relation-types/:id",
    async ({ params, body }) => {
      if (Object.keys(body).length === 0) {
        const [existing] = await db.select().from(relationTypes).where(eq(relationTypes.id, params.id)).limit(1);
        if (!existing) notFound("Relation type not found");
        return existing;
      }
      const [type] = await db
        .update(relationTypes)
        .set(body)
        .where(eq(relationTypes.id, params.id))
        .returning();
      if (!type) notFound("Relation type not found");
      return type;
    },
    {
      body: t.Partial(t.Object({
        name: t.String({ minLength: 1 }),
        inverseName: t.String({ minLength: 1 }),
        directed: t.Boolean(),
        sourceKind: t.Nullable(t.String()),
        targetKind: t.Nullable(t.String())
      }))
    }
  )
  .delete("/relation-types/:id", async ({ params }) => {
    await db.delete(relationTypes).where(eq(relationTypes.id, params.id));
    return { ok: true };
  })
  .post(
    "/relationships",
    async ({ body }) => {
      const [source] = await db.select().from(nodes).where(eq(nodes.id, body.sourceNodeId));
      const [target] = await db.select().from(nodes).where(eq(nodes.id, body.targetNodeId));
      const [type] = await db.select().from(relationTypes).where(eq(relationTypes.id, body.relationTypeId));

      if (!source || !target || !type) notFound("Relationship input not found");
      if (source.worldId !== target.worldId) badRequest("Relationships cannot cross worlds");
      if (type.sourceKind && type.sourceKind !== source.kind) badRequest("Source kind does not match relation type");
      if (type.targetKind && type.targetKind !== target.kind) badRequest("Target kind does not match relation type");

      const [relationship] = await db
        .insert(relationships)
        .values({ worldId: source.worldId, ...body })
        .onConflictDoNothing()
        .returning();

      return relationship;
    },
    {
      body: t.Object({
        sourceNodeId: t.String({ format: "uuid" }),
        targetNodeId: t.String({ format: "uuid" }),
        relationTypeId: t.String({ format: "uuid" }),
        note: t.Optional(t.Nullable(t.String()))
      })
    }
  )
  .delete("/relationships/:id", async ({ params }) => {
    await db.delete(relationships).where(eq(relationships.id, params.id));
    return { ok: true };
  })
  .get("/nodes/:id/relationships", async ({ params }) =>
    db
      .select({ relationship: relationships, type: relationTypes })
      .from(relationships)
      .innerJoin(relationTypes, eq(relationships.relationTypeId, relationTypes.id))
      .where(or(eq(relationships.sourceNodeId, params.id), eq(relationships.targetNodeId, params.id)))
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
      via: "relationship"
    }));
  });
