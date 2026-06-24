import { eq } from "drizzle-orm";
import type { ExportBundle } from "@worldbuilder/shared";
import { db } from "../db/client";
import {
  calendarSystems, nodes, nodeTags, placements, relationships, relationTypes, tags, timelines, worlds
} from "../db/schema";
import { uniqueWorldSlug } from "./slug";
import { rebuildMentions } from "./mentions";

export async function importWorld(bundle: ExportBundle) {
  return db.transaction(async (tx) => {
    const slug = await uniqueWorldSlug((bundle.world as any).name);

    const [newWorld] = await tx
      .insert(worlds)
      .values({
        name: (bundle.world as any).name,
        slug,
        summary: (bundle.world as any).summary ?? null,
        bodyMarkdown: (bundle.world as any).bodyMarkdown ?? null,
        settings: (bundle.world as any).settings ?? {}
      })
      .returning();

    const newWorldId = newWorld.id;

    const calIdMap = new Map<string, string>();
    for (const cal of bundle.calendarSystems) {
      const oldId = (cal as any).id as string;
      const [newCal] = await tx
        .insert(calendarSystems)
        .values({
          worldId: newWorldId,
          name: (cal as any).name,
          kind: (cal as any).kind,
          config: (cal as any).config ?? {}
        })
        .returning();
      calIdMap.set(oldId, newCal.id);
    }

    if ((bundle.world as any).defaultCalendarSystemId) {
      const newCalId = calIdMap.get((bundle.world as any).defaultCalendarSystemId);
      if (newCalId) {
        await tx.update(worlds).set({ defaultCalendarSystemId: newCalId }).where(eq(worlds.id, newWorldId));
      }
    }

    const tlIdMap = new Map<string, string>();
    for (const tl of bundle.timelines) {
      const oldId = (tl as any).id as string;
      const newCalId = calIdMap.get((tl as any).calendarSystemId);
      if (!newCalId) continue;
      const [newTl] = await tx
        .insert(timelines)
        .values({
          worldId: newWorldId,
          calendarSystemId: newCalId,
          name: (tl as any).name,
          description: (tl as any).description ?? null,
          color: (tl as any).color ?? null,
          position: (tl as any).position ?? 0
        })
        .returning();
      tlIdMap.set(oldId, newTl.id);
    }

    const rtIdMap = new Map<string, string>();
    for (const rt of bundle.relationTypes ?? []) {
      const oldId = (rt as any).id as string;
      const isGlobal = (rt as any).worldId === null || (rt as any).worldId === undefined;
      if (isGlobal) {
        rtIdMap.set(oldId, oldId);
        continue;
      }
      const [newRt] = await tx
        .insert(relationTypes)
        .values({
          worldId: newWorldId,
          name: (rt as any).name,
          inverseName: (rt as any).inverseName,
          directed: (rt as any).directed ?? true,
          sourceKind: (rt as any).sourceKind ?? null,
          targetKind: (rt as any).targetKind ?? null
        })
        .returning();
      rtIdMap.set(oldId, newRt.id);
    }

    const tagIdMap = new Map<string, string>();
    for (const tag of bundle.tags ?? []) {
      const oldId = (tag as any).id as string;
      const [newTag] = await tx
        .insert(tags)
        .values({
          worldId: newWorldId,
          name: (tag as any).name,
          color: (tag as any).color ?? null
        })
        .returning();
      tagIdMap.set(oldId, newTag.id);
    }

    const nodeIdMap = new Map<string, string>();
    for (const node of bundle.nodes) {
      const oldId = (node as any).id as string;
      const nodeSlug = (node as any).slug;
      const [newNode] = await tx
        .insert(nodes)
        .values({
          worldId: newWorldId,
          kind: (node as any).kind,
          name: (node as any).name,
          slug: nodeSlug,
          summary: (node as any).summary ?? null,
          bodyMarkdown: (node as any).bodyMarkdown ?? null,
          attributes: (node as any).attributes ?? {},
          coverImageUrl: (node as any).coverImageUrl ?? null
        })
        .returning();
      nodeIdMap.set(oldId, newNode.id);
    }

    for (const rel of bundle.relationships ?? []) {
      const newSource = nodeIdMap.get((rel as any).sourceNodeId);
      const newTarget = nodeIdMap.get((rel as any).targetNodeId);
      const newRtId = rtIdMap.get((rel as any).relationTypeId) ?? (rel as any).relationTypeId;
      if (!newSource || !newTarget) continue;
      await tx
        .insert(relationships)
        .values({
          worldId: newWorldId,
          sourceNodeId: newSource,
          targetNodeId: newTarget,
          relationTypeId: newRtId,
          note: (rel as any).note ?? null
        })
        .onConflictDoNothing();
    }

    for (const nt of bundle.nodeTags ?? []) {
      const newNodeId = nodeIdMap.get((nt as any).nodeId);
      const newTagId = tagIdMap.get((nt as any).tagId);
      if (!newNodeId || !newTagId) continue;
      await tx
        .insert(nodeTags)
        .values({ nodeId: newNodeId, tagId: newTagId })
        .onConflictDoNothing();
    }

    for (const p of bundle.placements ?? []) {
      const newTlId = tlIdMap.get((p as any).timelineId);
      const newNodeId = nodeIdMap.get((p as any).nodeId);
      if (!newTlId || !newNodeId) continue;
      await tx
        .insert(placements)
        .values({
          timelineId: newTlId,
          nodeId: newNodeId,
          sortStart: BigInt((p as any).sortStart),
          sortEnd: (p as any).sortEnd ? BigInt((p as any).sortEnd) : null,
          native: (p as any).native,
          precision: (p as any).precision ?? "day",
          labelOverride: (p as any).labelOverride ?? null
        });
    }

    for (const node of bundle.nodes) {
      const newNodeId = nodeIdMap.get((node as any).id);
      if (!newNodeId) continue;
      await rebuildMentions(newNodeId, newWorldId, (node as any).bodyMarkdown, tx as unknown as typeof db);
    }

    return newWorld;
  });
}
