import { eq } from "drizzle-orm";
import { slugify } from "@worldbuilder/shared";
import { db } from "../db/client";
import { calendarSystems, worlds } from "../db/schema";
import { notFound } from "./http";

export async function createWorld(input: { name: string; summary?: string; bodyMarkdown?: string }) {
  const [world] = await db
    .insert(worlds)
    .values({
      name: input.name,
      slug: slugify(input.name),
      summary: input.summary,
      bodyMarkdown: input.bodyMarkdown
    })
    .returning();

  const [calendar] = await db
    .insert(calendarSystems)
    .values({
      worldId: world.id,
      name: "Gregorian",
      kind: "gregorian",
      config: {}
    })
    .returning();

  const [updated] = await db
    .update(worlds)
    .set({ defaultCalendarSystemId: calendar.id, updatedAt: new Date() })
    .where(eq(worlds.id, world.id))
    .returning();

  return updated;
}

export async function getWorld(worldId: string) {
  const [world] = await db.select().from(worlds).where(eq(worlds.id, worldId));
  if (!world) notFound("World not found");
  return world;
}
