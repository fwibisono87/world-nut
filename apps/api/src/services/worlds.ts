import { eq } from "drizzle-orm";
import { db } from "../db/client";
import { calendarSystems, worlds } from "../db/schema";
import { notFound } from "./http";
import { uniqueWorldSlug } from "./slug";

export async function createWorld(input: { name: string; summary?: string; bodyMarkdown?: string }) {
  const slug = await uniqueWorldSlug(input.name);
  return db.transaction(async (tx) => {
    const [world] = await tx
      .insert(worlds)
      .values({
        name: input.name,
        slug,
        summary: input.summary,
        bodyMarkdown: input.bodyMarkdown,
      })
      .returning();

    const [calendar] = await tx
      .insert(calendarSystems)
      .values({
        worldId: world.id,
        name: "Gregorian",
        kind: "gregorian",
        config: {},
      })
      .returning();

    const [updated] = await tx
      .update(worlds)
      .set({ defaultCalendarSystemId: calendar.id, updatedAt: new Date() })
      .where(eq(worlds.id, world.id))
      .returning();

    return updated;
  });
}

export async function getWorld(worldId: string) {
  const [world] = await db.select().from(worlds).where(eq(worlds.id, worldId));
  if (!world) notFound("World not found");
  return world;
}
