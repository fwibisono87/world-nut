import { eq, inArray } from "drizzle-orm";
import type { ExportBundle } from "@worldbuilder/shared";
import { db } from "../db/client";
import { calendarSystems, nodes, placements, relationships, tags, timelines } from "../db/schema";
import { jsonSafe } from "./serialize";
import { getWorld } from "./worlds";

export async function exportWorld(worldId: string): Promise<ExportBundle> {
  const world = await getWorld(worldId);
  const worldNodes = await db.select().from(nodes).where(eq(nodes.worldId, worldId));
  const worldTimelines = await db.select().from(timelines).where(eq(timelines.worldId, worldId));
  const timelineIds = worldTimelines.map((timeline) => timeline.id);
  const worldTags = await db.select().from(tags).where(eq(tags.worldId, worldId));

  return jsonSafe({
    version: 1,
    exportedAt: new Date().toISOString(),
    world,
    calendarSystems: await db.select().from(calendarSystems).where(eq(calendarSystems.worldId, worldId)),
    timelines: worldTimelines,
    nodes: worldNodes,
    relationships: await db.select().from(relationships).where(eq(relationships.worldId, worldId)),
    tags: worldTags,
    placements: timelineIds.length > 0 ? await db.select().from(placements).where(inArray(placements.timelineId, timelineIds)) : []
  });
}
