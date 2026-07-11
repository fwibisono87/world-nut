import { Elysia, t } from "elysia";
import { eq } from "drizzle-orm";
import {
  isNodeKind,
  nodeKinds,
  formatDate,
  type CalendarSystem,
  type NativeDate,
  type Precision,
  AiStatusResponse,
  WikipediaResponse,
  ExtractResponse,
} from "@worldbuilder/shared";
import { ProposedNodeResponse, validateAttributes } from "@worldbuilder/shared";
import { Value } from "@sinclair/typebox/value";
import type { Static } from "@sinclair/typebox";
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
} from "../db/schema";
import { HttpError, badRequest, notFound } from "../services/http";
import { isLlmConfigured, getLlmModel, getLlmProviderHost, chatComplete } from "../services/llm";
import {
  buildWikipediaTemplate,
  articleSystemPrompt,
  articleUserPrompt,
  type WikiContext,
} from "../services/wikipedia";

export const aiRoutes = new Elysia()
  .get(
    "/ai/status",
    () => ({ configured: isLlmConfigured(), model: getLlmModel(), providerHost: getLlmProviderHost() }),
    { response: AiStatusResponse },
  )
  .post(
    "/nodes/:id/wikipedia",
    async ({ params, body }) => {
      const [node] = await db.select().from(nodes).where(eq(nodes.id, params.id));
      if (!node) notFound("Node not found");

      const nodeTagsList = await db
        .select({ name: tags.name })
        .from(nodeTags)
        .innerJoin(tags, eq(nodeTags.tagId, tags.id))
        .where(eq(nodeTags.nodeId, params.id));

      const outgoing = await db
        .select({ typeName: relationTypes.name, targetName: nodes.name })
        .from(relationships)
        .innerJoin(relationTypes, eq(relationships.relationTypeId, relationTypes.id))
        .innerJoin(nodes, eq(relationships.targetNodeId, nodes.id))
        .where(eq(relationships.sourceNodeId, params.id));

      const nodePlacements = await db
        .select({
          placement: placements,
          timeline: timelines,
          calendarSystem: calendarSystems,
        })
        .from(placements)
        .innerJoin(timelines, eq(placements.timelineId, timelines.id))
        .innerJoin(calendarSystems, eq(timelines.calendarSystemId, calendarSystems.id))
        .where(eq(placements.nodeId, params.id))
        .orderBy(placements.sortStart);

      const ctx: WikiContext = {
        node: {
          name: node.name,
          kind: node.kind,
          summary: node.summary,
          bodyMarkdown: node.bodyMarkdown,
          attributes: (node.attributes ?? {}) as Record<string, unknown>,
        },
        tags: nodeTagsList,
        relationships: outgoing.map((r) => ({ label: r.typeName, targetName: r.targetName })),
        placements: nodePlacements.map((row) => {
          const system: CalendarSystem = {
            id: row.calendarSystem.id,
            name: row.calendarSystem.name,
            kind: row.calendarSystem.kind as "gregorian" | "custom",
            config: row.calendarSystem.config as CalendarSystem["config"],
          };
          return {
            timelineName: row.timeline.name,
            formattedDate:
              row.placement.labelOverride ??
              formatDate(row.placement.native as NativeDate, system, row.placement.precision as Precision),
          };
        }),
      };

      const template = buildWikipediaTemplate(ctx);

      if (!body.useLlm) {
        return { markdown: template };
      }

      const markdown = await chatComplete({
        system: articleSystemPrompt(),
        user: articleUserPrompt(ctx, template),
        temperature: 0.6,
      });

      return { markdown };
    },
    {
      body: t.Object({ useLlm: t.Boolean() }),
      response: WikipediaResponse,
    },
  )
  .post(
    "/worlds/:worldId/extract",
    async ({ body }) => {
      if (!body.prose?.trim()) badRequest("Prose is required");

      const system = `You extract worldbuilding entities from prose into structured JSON. Return a JSON object: {"nodes": [{"kind": one of the allowed kinds, "name": string, "summary": short string, "bodyMarkdown": a few sentences of markdown, "attributes": object}]}. Allowed kinds: ${nodeKinds.join(", ")}. Choose the closest kind; use "note" if unsure. Keep attributes minimal and only keys relevant to the kind. Do not wrap in code fences.`;

      const raw = await chatComplete({
        system,
        user: body.prose,
        json: true,
        temperature: 0.3,
      });

      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        throw new HttpError(502, "LLM returned invalid JSON");
      }

      if (!parsed || typeof parsed !== "object" || !Array.isArray((parsed as { nodes?: unknown }).nodes)) {
        throw new HttpError(502, "LLM response did not contain a nodes array");
      }
      const rawNodes = (parsed as { nodes: unknown[] }).nodes;
      if (rawNodes.length > 50) throw new HttpError(502, "LLM returned more than 50 nodes");
      const proposed: Array<Static<typeof ProposedNodeResponse>> = [];
      for (const candidate of rawNodes) {
        if (!Value.Check(ProposedNodeResponse, candidate)) throw new HttpError(502, "LLM returned an invalid node");
        const node = candidate as Static<typeof ProposedNodeResponse>;
        if (!isNodeKind(node.kind)) throw new HttpError(502, `LLM returned unsupported kind: ${node.kind}`);
        const errors = validateAttributes(node.kind, node.attributes);
        if (errors.length > 0) throw new HttpError(502, `LLM returned invalid attributes: ${errors.join("; ")}`);
        proposed.push(node);
      }
      return { nodes: proposed };
    },
    {
      body: t.Object({ prose: t.String({ minLength: 1, maxLength: 100_000 }) }),
      response: ExtractResponse,
    },
  );
