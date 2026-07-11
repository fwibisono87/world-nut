import { eq } from "drizzle-orm";
import { globalRelationTypeSeeds } from "@worldbuilder/shared";
import { db, sql } from "./db/client";
import { relationTypes } from "./db/schema";

for (const seed of globalRelationTypeSeeds) {
  const existing = await db.select().from(relationTypes).where(eq(relationTypes.key, seed.key));

  if (existing.some((type) => type.worldId === null)) continue;

  await db.insert(relationTypes).values({
    worldId: null,
    key: seed.key,
    name: seed.name,
    inverseName: seed.inverseName,
    directed: seed.directed,
    sourceKind: null,
    targetKind: "targetKind" in seed ? seed.targetKind : null,
  });
}

await sql.end();
