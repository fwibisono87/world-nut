import { eq } from "drizzle-orm";
import type { ExportBundle } from "@worldbuilder/shared";
import { db } from "../db/client";
import {
  calendarSystems,
  nodes,
  nodeTags,
  placements,
  relationships,
  relationTypes,
  tags,
  timelines,
  worlds,
} from "../db/schema";
import { badRequest } from "./http";
import { uniqueWorldSlug } from "./slug";
import { rebuildMentions } from "./mentions";

export async function importWorld(bundle: ExportBundle) {
  return db.transaction(async (tx) => {
    const slug = await uniqueWorldSlug(bundle.world.name);
    const [newWorld] = await tx
      .insert(worlds)
      .values({
        name: bundle.world.name,
        slug,
        summary: bundle.world.summary,
        bodyMarkdown: bundle.world.bodyMarkdown,
        settings: bundle.world.settings ?? {},
      })
      .returning();

    const calendarIds = new Map<string, string>();
    for (const calendar of bundle.calendarSystems) {
      const [created] = await tx
        .insert(calendarSystems)
        .values({
          worldId: newWorld.id,
          name: calendar.name,
          kind: calendar.kind,
          config: calendar.config ?? {},
        })
        .returning();
      calendarIds.set(calendar.id, created.id);
    }

    const defaultCalendarId = bundle.world.defaultCalendarSystemId
      ? calendarIds.get(bundle.world.defaultCalendarSystemId)
      : undefined;
    if (bundle.world.defaultCalendarSystemId && !defaultCalendarId)
      badRequest("Export references a missing default calendar");
    if (defaultCalendarId) {
      await tx.update(worlds).set({ defaultCalendarSystemId: defaultCalendarId }).where(eq(worlds.id, newWorld.id));
    }

    const timelineIds = new Map<string, string>();
    for (const timeline of bundle.timelines) {
      const calendarSystemId = calendarIds.get(timeline.calendarSystemId);
      if (!calendarSystemId) badRequest(`Timeline ${timeline.name} references a missing calendar`);
      const [created] = await tx
        .insert(timelines)
        .values({
          worldId: newWorld.id,
          calendarSystemId,
          name: timeline.name,
          description: timeline.description,
          color: timeline.color,
          position: timeline.position,
        })
        .returning();
      timelineIds.set(timeline.id, created.id);
    }

    const relationTypeIds = new Map<string, string>();
    for (const type of bundle.relationTypes) {
      if (type.worldId === null) {
        if (!type.key) badRequest(`Global relation type ${type.name} has no stable key`);
        const [existing] = await tx.select().from(relationTypes).where(eq(relationTypes.key, type.key)).limit(1);
        if (!existing) badRequest(`Global relation type ${type.key} is not installed`);
        relationTypeIds.set(type.id, existing.id);
      } else {
        const [created] = await tx
          .insert(relationTypes)
          .values({
            worldId: newWorld.id,
            name: type.name,
            inverseName: type.inverseName,
            directed: type.directed,
            sourceKind: type.sourceKind,
            targetKind: type.targetKind,
          })
          .returning();
        relationTypeIds.set(type.id, created.id);
      }
    }

    const tagIds = new Map<string, string>();
    for (const tag of bundle.tags) {
      const [created] = await tx
        .insert(tags)
        .values({ worldId: newWorld.id, name: tag.name, color: tag.color })
        .returning();
      tagIds.set(tag.id, created.id);
    }

    const nodeIds = new Map<string, string>();
    for (const node of bundle.nodes) {
      const [created] = await tx
        .insert(nodes)
        .values({
          worldId: newWorld.id,
          kind: node.kind,
          name: node.name,
          slug: node.slug,
          summary: node.summary,
          bodyMarkdown: node.bodyMarkdown,
          attributes: node.attributes ?? {},
          coverImageUrl: node.coverImageUrl,
        })
        .returning();
      nodeIds.set(node.id, created.id);
    }

    for (const relationship of bundle.relationships) {
      const sourceNodeId = nodeIds.get(relationship.sourceNodeId);
      const targetNodeId = nodeIds.get(relationship.targetNodeId);
      const relationTypeId = relationTypeIds.get(relationship.relationTypeId);
      if (!sourceNodeId || !targetNodeId || !relationTypeId)
        badRequest("Relationship references a missing exported record");
      await tx.insert(relationships).values({
        worldId: newWorld.id,
        sourceNodeId,
        targetNodeId,
        relationTypeId,
        note: relationship.note,
      });
    }

    for (const nodeTag of bundle.nodeTags) {
      const nodeId = nodeIds.get(nodeTag.nodeId);
      const tagId = tagIds.get(nodeTag.tagId);
      if (!nodeId || !tagId) badRequest("Node tag references a missing exported record");
      await tx.insert(nodeTags).values({ nodeId, tagId });
    }

    for (const placement of bundle.placements) {
      const timelineId = timelineIds.get(placement.timelineId);
      const nodeId = nodeIds.get(placement.nodeId);
      if (!timelineId || !nodeId) badRequest("Placement references a missing exported record");
      await tx.insert(placements).values({
        timelineId,
        nodeId,
        sortStart: BigInt(placement.sortStart),
        sortEnd: placement.sortEnd === null ? null : BigInt(placement.sortEnd),
        native: placement.native,
        precision: placement.precision,
        labelOverride: placement.labelOverride,
      });
    }

    for (const node of bundle.nodes) {
      const nodeId = nodeIds.get(node.id);
      if (nodeId) await rebuildMentions(nodeId, newWorld.id, node.bodyMarkdown, tx as unknown as typeof db);
    }
    return { ...newWorld, defaultCalendarSystemId: defaultCalendarId ?? null };
  });
}
