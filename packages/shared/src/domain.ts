import { Type, type Static } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";

export const nodeKinds = [
  "species",
  "technology",
  "artifact",
  "character",
  "location",
  "faction",
  "magic-system",
  "language",
  "religion",
  "event",
  "era",
  "note",
  "custom"
] as const;

export type NodeKind = (typeof nodeKinds)[number];

export const NodeKindSchema = Type.Union(nodeKinds.map((kind) => Type.Literal(kind)));

const stringArray = Type.Optional(Type.Array(Type.String()));

export const AttributeSchemas = {
  species: Type.Object({
    classification: Type.Optional(Type.String()),
    habitat: Type.Optional(Type.String()),
    lifespan: Type.Optional(Type.String()),
    traits: stringArray
  }),
  technology: Type.Object({
    techLevel: Type.Optional(Type.String()),
    status: Type.Optional(Type.Union([
      Type.Literal("theoretical"),
      Type.Literal("prototype"),
      Type.Literal("deployed"),
      Type.Literal("lost")
    ])),
    prerequisites: stringArray
  }),
  artifact: Type.Object({
    material: Type.Optional(Type.String()),
    origin: Type.Optional(Type.String()),
    powers: stringArray,
    currentLocationNodeId: Type.Optional(Type.String({ format: "uuid" }))
  }),
  character: Type.Object({
    aliases: stringArray,
    speciesNodeId: Type.Optional(Type.String({ format: "uuid" })),
    status: Type.Optional(Type.Union([
      Type.Literal("alive"),
      Type.Literal("dead"),
      Type.Literal("unknown")
    ]))
  }),
  location: Type.Object({
    locationType: Type.Optional(Type.String()),
    parentLocationNodeId: Type.Optional(Type.String({ format: "uuid" }))
  }),
  faction: Type.Object({
    factionType: Type.Optional(Type.String()),
    allegiance: Type.Optional(Type.String())
  }),
  "magic-system": Type.Object({
    source: Type.Optional(Type.String()),
    rules: stringArray,
    costs: stringArray,
    limits: stringArray
  }),
  language: Type.Object({
    family: Type.Optional(Type.String()),
    writingSystem: Type.Optional(Type.String()),
    speakersNodeIds: Type.Optional(Type.Array(Type.String({ format: "uuid" })))
  }),
  religion: Type.Object({
    deities: stringArray,
    practices: stringArray,
    originNodeId: Type.Optional(Type.String({ format: "uuid" }))
  }),
  event: Type.Record(Type.String(), Type.Unknown()),
  era: Type.Record(Type.String(), Type.Unknown()),
  note: Type.Record(Type.String(), Type.Unknown()),
  custom: Type.Record(Type.String(), Type.Unknown())
} satisfies Record<NodeKind, unknown>;

export const RelationTypeSchema = Type.Object({
  id: Type.Optional(Type.String({ format: "uuid" })),
  worldId: Type.Optional(Type.Union([Type.String({ format: "uuid" }), Type.Null()])),
  name: Type.String({ minLength: 1 }),
  inverseName: Type.String({ minLength: 1 }),
  directed: Type.Boolean(),
  sourceKind: Type.Optional(Type.Union([NodeKindSchema, Type.Null()])),
  targetKind: Type.Optional(Type.Union([NodeKindSchema, Type.Null()]))
});

export type RelationType = Static<typeof RelationTypeSchema>;

export const globalRelationTypeSeeds = [
  ["inhabits", "inhabited by", true],
  ["located in", "contains", true],
  ["forged during", "produced", true],
  ["occurred during", "includes", true],
  ["evolved from", "ancestor of", true],
  ["created", "created by", true],
  ["member of", "has member", true],
  ["wields", "wielded by", true],
  ["speaks", "spoken by", true, null, "language"],
  ["practices", "practiced by", true, null, "religion"],
  ["allied with", "allied with", false],
  ["enemy of", "enemy of", false],
  ["related to", "related to", false]
] as const;

export function isNodeKind(value: string): value is NodeKind {
  return (nodeKinds as readonly string[]).includes(value);
}

export function validateAttributes(kind: NodeKind, attributes: Record<string, unknown>): string[] {
  const schema = AttributeSchemas[kind];
  if (!schema) return [];
  const errors = [...Value.Errors(schema, attributes)];
  return errors.map((e) => e.message);
}

export function slugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "untitled";
}
