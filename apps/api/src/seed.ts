import { eq } from "drizzle-orm";
import { globalRelationTypeSeeds } from "@worldbuilder/shared";
import { db, sql } from "./db/client";
import { relationTypes } from "./db/schema";

for (const seed of globalRelationTypeSeeds) {
  const [name, inverseName, directed, sourceKind, targetKind] = seed;
  const existing = await db
    .select()
    .from(relationTypes)
    .where(eq(relationTypes.name, name));

  if (existing.some((type) => type.worldId === null)) continue;

  await db.insert(relationTypes).values({
    worldId: null,
    name,
    inverseName,
    directed,
    sourceKind: sourceKind ?? null,
    targetKind: targetKind ?? null
  });
}

await sql.end();
