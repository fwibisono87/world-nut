import { Elysia, t } from "elysia";
import { and, eq, inArray } from "drizzle-orm";
import { formatDate, toSortKey, type CalendarSystem, type NativeDate, type Precision } from "@worldbuilder/shared";
import { db } from "../db/client";
import { calendarSystems, nodes, placements, timelines } from "../db/schema";
import { badRequest, notFound } from "../services/http";
import { jsonSafe } from "../services/serialize";

export const timelineRoutes = new Elysia()
  .get("/worlds/:worldId/calendar-systems", async ({ params }) =>
    db.select().from(calendarSystems).where(eq(calendarSystems.worldId, params.worldId))
  )
  .post(
    "/worlds/:worldId/calendar-systems",
    async ({ params, body }) => {
      const [system] = await db.insert(calendarSystems).values({ worldId: params.worldId, ...body }).returning();
      return system;
    },
    {
      body: t.Object({
        name: t.String({ minLength: 1 }),
        kind: t.Union([t.Literal("gregorian"), t.Literal("custom")]),
        config: t.Optional(t.Record(t.String(), t.Unknown()))
      })
    }
  )
  .get("/worlds/:worldId/timelines", async ({ params }) =>
    db.select().from(timelines).where(eq(timelines.worldId, params.worldId)).orderBy(timelines.position)
  )
  .post(
    "/worlds/:worldId/timelines",
    async ({ params, body }) => {
      const [timeline] = await db.insert(timelines).values({ worldId: params.worldId, ...body }).returning();
      return timeline;
    },
    {
      body: t.Object({
        calendarSystemId: t.String({ format: "uuid" }),
        name: t.String({ minLength: 1 }),
        description: t.Optional(t.Nullable(t.String())),
        color: t.Optional(t.Nullable(t.String())),
        position: t.Optional(t.Number())
      })
    }
  )
  .get("/timelines/:id/placements", async ({ params }) =>
    jsonSafe(
      await db
        .select({ placement: placements, node: nodes })
        .from(placements)
        .innerJoin(nodes, eq(placements.nodeId, nodes.id))
        .where(eq(placements.timelineId, params.id))
        .orderBy(placements.sortStart)
    )
  )
  .post(
    "/nodes/:id/placements",
    async ({ params, body }) => {
      const [timeline] = await db.select().from(timelines).where(eq(timelines.id, body.timelineId));
      if (!timeline) notFound("Timeline not found");

      const [systemRow] = await db.select().from(calendarSystems).where(eq(calendarSystems.id, timeline.calendarSystemId));
      if (!systemRow) notFound("Calendar system not found");

      const system: CalendarSystem = {
        id: systemRow.id,
        name: systemRow.name,
        kind: systemRow.kind as "gregorian" | "custom",
        config: systemRow.config as CalendarSystem["config"]
      };
      const range = toSortKey(body.native as NativeDate, system, body.precision as Precision);

      const [placement] = await db
        .insert(placements)
        .values({
          timelineId: body.timelineId,
          nodeId: params.id,
          native: body.native,
          precision: body.precision,
          sortStart: range.start,
          sortEnd: range.end === range.start ? null : range.end,
          labelOverride: body.labelOverride
        })
        .returning();

      return jsonSafe(placement);
    },
    {
      body: t.Object({
        timelineId: t.String({ format: "uuid" }),
        native: t.Record(t.String(), t.Number()),
        precision: t.Union([t.Literal("year"), t.Literal("month"), t.Literal("day"), t.Literal("exact")]),
        labelOverride: t.Optional(t.Nullable(t.String()))
      })
    }
  )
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
        config: systemRow.config as CalendarSystem["config"]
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
          formattedDate: row.placement.labelOverride ?? formatDate(row.placement.native as NativeDate, system, row.placement.precision as Precision)
        }))
      });
    },
    {
      query: t.Object({
        timelineIds: t.String()
      })
    }
  );
