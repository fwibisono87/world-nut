import { Type, type Static } from "@sinclair/typebox";

export const ExportBundleSchema = Type.Object({
  version: Type.Literal(1),
  exportedAt: Type.String(),
  world: Type.Record(Type.String(), Type.Unknown()),
  calendarSystems: Type.Array(Type.Record(Type.String(), Type.Unknown())),
  timelines: Type.Array(Type.Record(Type.String(), Type.Unknown())),
  nodes: Type.Array(Type.Record(Type.String(), Type.Unknown())),
  relationships: Type.Array(Type.Record(Type.String(), Type.Unknown())),
  relationTypes: Type.Array(Type.Record(Type.String(), Type.Unknown())),
  tags: Type.Array(Type.Record(Type.String(), Type.Unknown())),
  nodeTags: Type.Array(Type.Record(Type.String(), Type.Unknown())),
  placements: Type.Array(Type.Record(Type.String(), Type.Unknown()))
});

export type ExportBundle = Static<typeof ExportBundleSchema>;
