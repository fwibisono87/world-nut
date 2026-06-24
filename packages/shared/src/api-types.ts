import { Type as t } from "@sinclair/typebox";

const timestamps = {
  createdAt: t.String(),
  updatedAt: t.String()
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
  ...timestamps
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
  ...timestamps
});

export const RelationTypeResponse = t.Object({
  id: t.String(),
  worldId: nullString,
  name: t.String(),
  inverseName: t.String(),
  directed: t.Boolean(),
  sourceKind: nullString,
  targetKind: nullString,
  createdAt: t.String()
});

export const RelationshipResponse = t.Object({
  id: t.String(),
  worldId: t.String(),
  sourceNodeId: t.String(),
  targetNodeId: t.String(),
  relationTypeId: t.String(),
  note: nullString,
  createdAt: t.String()
});

export const CalendarSystemResponse = t.Object({
  id: t.String(),
  worldId: t.String(),
  name: t.String(),
  kind: t.String(),
  config: t.Unknown(),
  ...timestamps
});

export const TimelineResponse = t.Object({
  id: t.String(),
  worldId: t.String(),
  calendarSystemId: t.String(),
  name: t.String(),
  description: nullString,
  color: nullString,
  position: t.Number(),
  ...timestamps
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
  ...timestamps
});

export const TagResponse = t.Object({
  id: t.String(),
  worldId: t.String(),
  name: t.String(),
  color: nullString
});

export const NodeDetailResponse = t.Object({
  node: NodeResponse,
  tags: t.Array(t.Object({
    id: t.String(),
    name: t.String(),
    color: nullString
  })),
  relationships: t.Array(t.Object({
    relationship: RelationshipResponse,
    type: RelationTypeResponse,
    target: t.Object({ id: t.String(), name: t.String(), kind: t.String() })
  })),
  mentionsResolved: t.Array(t.Object({
    raw: t.String(),
    target: t.String(),
    display: t.String(),
    slug: t.String(),
    node: t.Union([t.Object({ id: t.String(), name: t.String(), slug: t.String(), kind: t.String() }), t.Null()])
  })),
  backlinks: t.Array(t.Object({
    node: t.Object({ id: t.String(), name: t.String(), slug: t.String(), kind: t.String(), summary: nullString }),
    label: t.String(),
    via: t.String()
  }))
});

export const GraphResponse = t.Object({
  nodes: t.Array(t.Object({ id: t.String(), name: t.String(), kind: t.String() })),
  edges: t.Array(t.Object({
    source: t.String(),
    target: t.String(),
    label: t.String(),
    type: t.String(),
    directed: t.Boolean()
  }))
});

export const TimelineViewResponse = t.Object({
  calendarSystem: CalendarSystemResponse,
  timelines: t.Array(TimelineResponse),
  placements: t.Array(t.Object({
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
    formattedDate: t.String()
  }))
});

export const OkResponse = t.Object({ ok: t.Boolean() });
