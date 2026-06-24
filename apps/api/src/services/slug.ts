import { eq, and } from "drizzle-orm";
import { slugify } from "@worldbuilder/shared";
import { db } from "../db/client";
import { nodes, worlds } from "../db/schema";

export async function uniqueWorldSlug(name: string): Promise<string> {
  const base = slugify(name);
  let candidate = base;
  let suffix = 2;

  while (true) {
    const [existing] = await db.select({ id: worlds.id }).from(worlds).where(eq(worlds.slug, candidate)).limit(1);
    if (!existing) return candidate;
    candidate = `${base}-${suffix}`;
    suffix++;
  }
}

export async function uniqueNodeSlug(name: string, worldId: string): Promise<string> {
  const base = slugify(name);
  let candidate = base;
  let suffix = 2;

  while (true) {
    const [existing] = await db
      .select({ id: nodes.id })
      .from(nodes)
      .where(and(eq(nodes.worldId, worldId), eq(nodes.slug, candidate)))
      .limit(1);
    if (!existing) return candidate;
    candidate = `${base}-${suffix}`;
    suffix++;
  }
}
