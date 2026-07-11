import { Elysia, t } from "elysia";
import { and, eq, inArray } from "drizzle-orm";
import {
  formatDate,
  toSortKey,
  validateNative,
  type CalendarSystem,
  type NativeDate,
  type Precision,
  CalendarSystemResponse,
  TimelineResponse,
  TimelineViewResponse,
} from "@worldbuilder/shared";
import { db } from "../db/client";
import { calendarSystems, nodes, placements, timelines } from "../db/schema";
import { badRequest, notFound } from "../services/http";
import { jsonSafe } from "../services/serialize";

export const timelineRoutes = new Elysia()
  .get(
    "/worlds/:worldId/calendar-systems",
    async ({ params }) =>
      jsonSafe(await db.select().from(calendarSystems).where(eq(calendarSystems.worldId, params.worldId))),
    {
      response: t.Array(CalendarSystemResponse),
    },
  )
  .post(
    "/worlds/:worldId/calendar-systems",
    async ({ params, body }) => {
      const [system] = await db
        .insert(calendarSystems)
        .values({ worldId: params.worldId, ...body })
        .returning();
      return system;
    },
    {
      body: t.Object({
        name: t.String({ minLength: 1 }),
        kind: t.Union([t.Literal("gregorian"), t.Literal("custom")]),
        config: t.Optional(t.Record(t.String(), t.Unknown())),
      }),
    },
  )
  .patch(
    "/calendar-systems/:id",
    async ({ params, body }) => {
      const [system] = await db
        .update(calendarSystems)
        .set({ ...body, updatedAt: new Date() })
        .where(eq(calendarSystems.id, params.id))
        .returning();
      if (!system) notFound("Calendar system not found");
      return system;
    },
    {
      body: t.Partial(
        t.Object({
          name: t.String({ minLength: 1 }),
          kind: t.Union([t.Literal("gregorian"), t.Literal("custom")]),
          config: t.Record(t.String(), t.Unknown()),
        }),
      ),
    },
  )
  .delete("/calendar-systems/:id", async ({ params }) => {
    await db.delete(calendarSystems).where(eq(calendarSystems.id, params.id));
    return { ok: true };
  })
  .get(
    "/worlds/:worldId/timelines",
    async ({ params }) =>
      jsonSafe(
        await db.select().from(timelines).where(eq(timelines.worldId, params.worldId)).orderBy(timelines.position),
      ),
    {
      response: t.Array(TimelineResponse),
    },
  )
  .post(
    "/worlds/:worldId/timelines",
    async ({ params, body }) => {
      const [calendar] = await db.select().from(calendarSystems).where(eq(calendarSystems.id, body.calendarSystemId));
      if (!calendar) notFound("Calendar system not found");
      if (calendar.worldId !== params.worldId) badRequest("Calendar system belongs to another world");
      const [timeline] = await db
        .insert(timelines)
        .values({ worldId: params.worldId, ...body })
        .returning();
      return timeline;
    },
    {
      body: t.Object({
        calendarSystemId: t.String({ format: "uuid" }),
        name: t.String({ minLength: 1 }),
        description: t.Optional(t.Nullable(t.String())),
        color: t.Optional(t.Nullable(t.String())),
        position: t.Optional(t.Number()),
      }),
    },
  )
  .patch(
    "/timelines/:id",
    async ({ params, body }) => {
      const [timeline] = await db
        .update(timelines)
        .set({ ...body, updatedAt: new Date() })
        .where(eq(timelines.id, params.id))
        .returning();
      if (!timeline) notFound("Timeline not found");
      return timeline;
    },
    {
      body: t.Partial(
        t.Object({
          name: t.String({ minLength: 1 }),
          description: t.Nullable(t.String()),
          color: t.Nullable(t.String()),
          position: t.Number(),
        }),
      ),
    },
  )
  .delete("/timelines/:id", async ({ params }) => {
    await db.delete(timelines).where(eq(timelines.id, params.id));
    return { ok: true };
  })
  .get("/timelines/:id/placements", async ({ params }) =>
    jsonSafe(
      await db
        .select({ placement: placements, node: nodes })
        .from(placements)
        .innerJoin(nodes, eq(placements.nodeId, nodes.id))
        .where(eq(placements.timelineId, params.id))
        .orderBy(placements.sortStart),
    ),
  )
  .post(
    "/nodes/:id/placements",
    async ({ params, body }) => {
      const [timeline] = await db.select().from(timelines).where(eq(timelines.id, body.timelineId));
      if (!timeline) notFound("Timeline not found");
      const [node] = await db.select().from(nodes).where(eq(nodes.id, params.id));
      if (!node) notFound("Node not found");
      if (node.worldId !== timeline.worldId) badRequest("Node and timeline must belong to the same world");

      const [systemRow] = await db
        .select()
        .from(calendarSystems)
        .where(eq(calendarSystems.id, timeline.calendarSystemId));
      if (!systemRow) notFound("Calendar system not found");

      const system: CalendarSystem = {
        id: systemRow.id,
        name: systemRow.name,
        kind: systemRow.kind as "gregorian" | "custom",
        config: systemRow.config as CalendarSystem["config"],
      };

      const native = body.native as NativeDate;
      const precision = body.precision as Precision;

      const validationError = validateNative(native, precision, system);
      if (validationError) badRequest(validationError);

      const range = toSortKey(native, system, precision);

      const [placement] = await db
        .insert(placements)
        .values({
          timelineId: body.timelineId,
          nodeId: params.id,
          native: body.native,
          precision: body.precision,
          sortStart: range.start,
          sortEnd: range.end === range.start ? null : range.end,
          labelOverride: body.labelOverride,
        })
        .returning();

      return jsonSafe(placement);
    },
    {
      body: t.Object({
        timelineId: t.String({ format: "uuid" }),
        native: t.Record(t.String(), t.Number()),
        precision: t.Union([t.Literal("year"), t.Literal("month"), t.Literal("day"), t.Literal("exact")]),
        labelOverride: t.Optional(t.Nullable(t.String())),
      }),
    },
  )
  .patch(
    "/placements/:id",
    async ({ params, body }) => {
      const [existing] = await db.select().from(placements).where(eq(placements.id, params.id)).limit(1);
      if (!existing) notFound("Placement not found");

      const [timeline] = await db.select().from(timelines).where(eq(timelines.id, existing.timelineId));
      if (!timeline) notFound("Timeline not found");

      const [systemRow] = await db
        .select()
        .from(calendarSystems)
        .where(eq(calendarSystems.id, timeline.calendarSystemId));
      if (!systemRow) notFound("Calendar system not found");

      const system: CalendarSystem = {
        id: systemRow.id,
        name: systemRow.name,
        kind: systemRow.kind as "gregorian" | "custom",
        config: systemRow.config as CalendarSystem["config"],
      };

      const native = (body.native ?? existing.native) as NativeDate;
      const precision = (body.precision ?? existing.precision) as Precision;

      const validationError = validateNative(native, precision, system);
      if (validationError) badRequest(validationError);

      const range = toSortKey(native, system, precision);

      const [placement] = await db
        .update(placements)
        .set({
          native: body.native ?? existing.native,
          precision: body.precision ?? existing.precision,
          sortStart: range.start,
          sortEnd: range.end === range.start ? null : range.end,
          labelOverride: body.labelOverride !== undefined ? body.labelOverride : existing.labelOverride,
          updatedAt: new Date(),
        })
        .where(eq(placements.id, params.id))
        .returning();

      return jsonSafe(placement);
    },
    {
      body: t.Partial(
        t.Object({
          native: t.Record(t.String(), t.Number()),
          precision: t.Union([t.Literal("year"), t.Literal("month"), t.Literal("day"), t.Literal("exact")]),
          labelOverride: t.Nullable(t.String()),
        }),
      ),
    },
  )
  .delete("/placements/:id", async ({ params }) => {
    await db.delete(placements).where(eq(placements.id, params.id));
    return { ok: true };
  })
  .get(
    "/worlds/:worldId/timeline-view",
    async ({ params, query }) => {
      const ids = query.timelineIds.split(",").filter(Boolean);
      if (ids.length === 0) badRequest("timelineIds is required");

      const selected = await db
        .select()
        .from(timelines)
        .where(and(eq(timelines.worldId, params.worldId), inArray(timelines.id, ids)));

      if (selected.length !== ids.length) notFound("Timeline not found");

      const calendarId = selected[0].calendarSystemId;
      if (selected.some((timeline) => timeline.calendarSystemId !== calendarId)) {
        badRequest("Cannot overlay timelines with different calendar systems");
      }

      const [systemRow] = await db.select().from(calendarSystems).where(eq(calendarSystems.id, calendarId));
      if (!systemRow) notFound("Calendar system not found");

      const system: CalendarSystem = {
        id: systemRow.id,
        name: systemRow.name,
        kind: systemRow.kind as "gregorian" | "custom",
        config: systemRow.config as CalendarSystem["config"],
      };

      const rows = await db
        .select({ placement: placements, node: nodes })
        .from(placements)
        .innerJoin(nodes, eq(placements.nodeId, nodes.id))
        .where(inArray(placements.timelineId, ids))
        .orderBy(placements.sortStart);

      return jsonSafe({
        calendarSystem: systemRow,
        timelines: selected,
        placements: rows.map((row) => ({
          ...row.placement,
          node: row.node,
          formattedDate:
            row.placement.labelOverride ??
            formatDate(row.placement.native as NativeDate, system, row.placement.precision as Precision),
        })),
      });
    },
    {
      query: t.Object({
        timelineIds: t.String(),
      }),
      response: TimelineViewResponse,
    },
  );
