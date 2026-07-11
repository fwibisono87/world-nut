import { Type, type Static } from "@sinclair/typebox";

export const ExportBundleSchema = Type.Object({
  version: Type.Literal(2),
  exportedAt: Type.String(),
  world: Type.Object({
    id: Type.String(),
    name: Type.String(),
    slug: Type.String(),
    summary: Type.Union([Type.String(), Type.Null()]),
    bodyMarkdown: Type.Union([Type.String(), Type.Null()]),
    defaultCalendarSystemId: Type.Union([Type.String(), Type.Null()]),
    settings: Type.Unknown(),
    createdAt: Type.String(),
    updatedAt: Type.String(),
  }),
  calendarSystems: Type.Array(
    Type.Object({
      id: Type.String(),
      worldId: Type.String(),
      name: Type.String(),
      kind: Type.Union([Type.Literal("gregorian"), Type.Literal("custom")]),
      config: Type.Unknown(),
      createdAt: Type.String(),
      updatedAt: Type.String(),
    }),
  ),
  timelines: Type.Array(
    Type.Object({
      id: Type.String(),
      worldId: Type.String(),
      calendarSystemId: Type.String(),
      name: Type.String(),
      description: Type.Union([Type.String(), Type.Null()]),
      color: Type.Union([Type.String(), Type.Null()]),
      position: Type.Number(),
      createdAt: Type.String(),
      updatedAt: Type.String(),
    }),
  ),
  nodes: Type.Array(
    Type.Object({
      id: Type.String(),
      worldId: Type.String(),
      kind: Type.String(),
      name: Type.String(),
      slug: Type.String(),
      summary: Type.Union([Type.String(), Type.Null()]),
      bodyMarkdown: Type.Union([Type.String(), Type.Null()]),
      attributes: Type.Unknown(),
      coverImageUrl: Type.Union([Type.String(), Type.Null()]),
      createdAt: Type.String(),
      updatedAt: Type.String(),
    }),
  ),
  relationships: Type.Array(
    Type.Object({
      id: Type.String(),
      worldId: Type.String(),
      sourceNodeId: Type.String(),
      targetNodeId: Type.String(),
      relationTypeId: Type.String(),
      note: Type.Union([Type.String(), Type.Null()]),
      createdAt: Type.String(),
    }),
  ),
  relationTypes: Type.Array(
    Type.Object({
      id: Type.String(),
      worldId: Type.Union([Type.String(), Type.Null()]),
      key: Type.Union([Type.String(), Type.Null()]),
      name: Type.String(),
      inverseName: Type.String(),
      directed: Type.Boolean(),
      sourceKind: Type.Union([Type.String(), Type.Null()]),
      targetKind: Type.Union([Type.String(), Type.Null()]),
      createdAt: Type.String(),
    }),
  ),
  tags: Type.Array(
    Type.Object({
      id: Type.String(),
      worldId: Type.String(),
      name: Type.String(),
      color: Type.Union([Type.String(), Type.Null()]),
    }),
  ),
  nodeTags: Type.Array(Type.Object({ nodeId: Type.String(), tagId: Type.String() })),
  placements: Type.Array(
    Type.Object({
      id: Type.String(),
      timelineId: Type.String(),
      nodeId: Type.String(),
      sortStart: Type.String(),
      sortEnd: Type.Union([Type.String(), Type.Null()]),
      native: Type.Unknown(),
      precision: Type.String(),
      labelOverride: Type.Union([Type.String(), Type.Null()]),
      createdAt: Type.String(),
      updatedAt: Type.String(),
    }),
  ),
});

export type ExportBundle = Static<typeof ExportBundleSchema>;
