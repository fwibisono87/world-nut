import { and, eq, inArray } from "drizzle-orm";
import { extractWikiLinks } from "@worldbuilder/shared";
import { db } from "../db/client";
import { mentions, nodes } from "../db/schema";

export async function rebuildMentions(
  sourceNodeId: string,
  worldId: string,
  bodyMarkdown: string | null | undefined,
  conn: typeof db = db,
) {
  const links = extractWikiLinks(bodyMarkdown);
  await conn.delete(mentions).where(eq(mentions.sourceNodeId, sourceNodeId));

  if (links.length === 0) return;

  const slugs = [...new Set(links.map((link) => link.slug))];
  const targets = await conn
    .select({ id: nodes.id })
    .from(nodes)
    .where(and(eq(nodes.worldId, worldId), inArray(nodes.slug, slugs)));

  if (targets.length === 0) return;

  await conn
    .insert(mentions)
    .values(targets.map((target) => ({ sourceNodeId, targetNodeId: target.id })))
    .onConflictDoNothing();
}
