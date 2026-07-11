import { Type as t } from "@sinclair/typebox";

const timestamps = {
  createdAt: t.String(),
  updatedAt: t.String(),
};

const nullString = t.Union([t.String(), t.Null()]);

export const WorldResponse = t.Object({
  id: t.String(),
  name: t.String(),
  slug: t.String(),
  summary: nullString,
  bodyMarkdown: nullString,
  defaultCalendarSystemId: nullString,
  settings: t.Unknown(),
  ...timestamps,
});

export const NodeResponse = t.Object({
  id: t.String(),
  worldId: t.String(),
  kind: t.String(),
  name: t.String(),
  slug: t.String(),
  summary: nullString,
  bodyMarkdown: nullString,
  attributes: t.Unknown(),
  coverImageUrl: nullString,
  ...timestamps,
});

export const NodeCreateRequest = t.Object({
  kind: t.String(),
  name: t.String({ minLength: 1, maxLength: 200 }),
  summary: t.Optional(t.Union([t.String({ maxLength: 10_000 }), t.Null()])),
  bodyMarkdown: t.Optional(t.Union([t.String({ maxLength: 100_000 }), t.Null()])),
  attributes: t.Optional(t.Record(t.String(), t.Unknown())),
  coverImageUrl: t.Optional(t.Union([t.String({ maxLength: 2_000 }), t.Null()])),
});

export const RelationTypeResponse = t.Object({
  id: t.String(),
  worldId: nullString,
  key: nullString,
  name: t.String(),
  inverseName: t.String(),
  directed: t.Boolean(),
  sourceKind: nullString,
  targetKind: nullString,
  createdAt: t.String(),
});

export const RelationshipResponse = t.Object({
  id: t.String(),
  worldId: t.String(),
  sourceNodeId: t.String(),
  targetNodeId: t.String(),
  relationTypeId: t.String(),
  note: nullString,
  createdAt: t.String(),
});

export const CalendarSystemResponse = t.Object({
  id: t.String(),
  worldId: t.String(),
  name: t.String(),
  kind: t.String(),
  config: t.Unknown(),
  ...timestamps,
});

export const TimelineResponse = t.Object({
  id: t.String(),
  worldId: t.String(),
  calendarSystemId: t.String(),
  name: t.String(),
  description: nullString,
  color: nullString,
  position: t.Number(),
  ...timestamps,
});

export const PlacementResponse = t.Object({
  id: t.String(),
  timelineId: t.String(),
  nodeId: t.String(),
  sortStart: t.String(),
  sortEnd: nullString,
  native: t.Unknown(),
  precision: t.String(),
  labelOverride: nullString,
  ...timestamps,
});

export const TagResponse = t.Object({
  id: t.String(),
  worldId: t.String(),
  name: t.String(),
  color: nullString,
});

export const NodeDetailResponse = t.Object({
  node: NodeResponse,
  tags: t.Array(
    t.Object({
      id: t.String(),
      name: t.String(),
      color: nullString,
    }),
  ),
  placements: t.Array(
    t.Object({
      id: t.String(),
      timelineId: t.String(),
      nodeId: t.String(),
      sortStart: t.String(),
      sortEnd: nullString,
      native: t.Unknown(),
      precision: t.String(),
      labelOverride: nullString,
      createdAt: t.String(),
      updatedAt: t.String(),
      timeline: t.Object({ id: t.String(), name: t.String(), color: nullString }),
      formattedDate: t.String(),
    }),
  ),
  relationships: t.Array(
    t.Object({
      relationship: RelationshipResponse,
      type: RelationTypeResponse,
      target: t.Object({ id: t.String(), name: t.String(), kind: t.String() }),
    }),
  ),
  mentionsResolved: t.Array(
    t.Object({
      raw: t.String(),
      target: t.String(),
      display: t.String(),
      slug: t.String(),
      node: t.Union([t.Object({ id: t.String(), name: t.String(), slug: t.String(), kind: t.String() }), t.Null()]),
    }),
  ),
  backlinks: t.Array(
    t.Object({
      node: t.Object({ id: t.String(), name: t.String(), slug: t.String(), kind: t.String(), summary: nullString }),
      label: t.String(),
      via: t.String(),
    }),
  ),
});

export const GraphResponse = t.Object({
  nodes: t.Array(t.Object({ id: t.String(), name: t.String(), kind: t.String() })),
  edges: t.Array(
    t.Object({
      source: t.String(),
      target: t.String(),
      label: t.String(),
      type: t.String(),
      directed: t.Boolean(),
    }),
  ),
});

export const TimelineViewResponse = t.Object({
  calendarSystem: CalendarSystemResponse,
  timelines: t.Array(TimelineResponse),
  placements: t.Array(
    t.Object({
      id: t.String(),
      timelineId: t.String(),
      nodeId: t.String(),
      sortStart: t.String(),
      sortEnd: nullString,
      native: t.Unknown(),
      precision: t.String(),
      labelOverride: nullString,
      createdAt: t.String(),
      updatedAt: t.String(),
      node: NodeResponse,
      formattedDate: t.String(),
    }),
  ),
});

export const OkResponse = t.Object({ ok: t.Boolean() });

export const AiStatusResponse = t.Object({ configured: t.Boolean(), model: t.String(), providerHost: t.String() });
export const WikipediaResponse = t.Object({ markdown: t.String() });
export const ProposedNodeResponse = t.Object({
  kind: t.String(),
  name: t.String({ minLength: 1, maxLength: 200 }),
  summary: t.Union([t.String({ maxLength: 10_000 }), t.Null()]),
  bodyMarkdown: t.Union([t.String({ maxLength: 100_000 }), t.Null()]),
  attributes: t.Record(t.String(), t.Unknown()),
});
export const ExtractResponse = t.Object({ nodes: t.Array(ProposedNodeResponse) });
export const NodeBatchResponse = t.Object({ nodes: t.Array(NodeResponse) });

export type NodeCreateInput = import("@sinclair/typebox").Static<typeof NodeCreateRequest>;
export type NodeResponseType = import("@sinclair/typebox").Static<typeof NodeResponse>;
