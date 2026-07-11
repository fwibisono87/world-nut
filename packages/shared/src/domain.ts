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
  "custom",
] as const;

export type NodeKind = (typeof nodeKinds)[number];

export const NodeKindSchema = Type.Union([
  Type.Literal("species"),
  Type.Literal("technology"),
  Type.Literal("artifact"),
  Type.Literal("character"),
  Type.Literal("location"),
  Type.Literal("faction"),
  Type.Literal("magic-system"),
  Type.Literal("language"),
  Type.Literal("religion"),
  Type.Literal("event"),
  Type.Literal("era"),
  Type.Literal("note"),
  Type.Literal("custom"),
]);

const stringArray = Type.Optional(Type.Array(Type.String()));

export const AttributeSchemas = {
  species: Type.Object({
    classification: Type.Optional(Type.String()),
    habitat: Type.Optional(Type.String()),
    lifespan: Type.Optional(Type.String()),
    traits: stringArray,
  }),
  technology: Type.Object({
    techLevel: Type.Optional(Type.String()),
    status: Type.Optional(
      Type.Union([
        Type.Literal("theoretical"),
        Type.Literal("prototype"),
        Type.Literal("deployed"),
        Type.Literal("lost"),
      ]),
    ),
    prerequisites: stringArray,
  }),
  artifact: Type.Object({
    material: Type.Optional(Type.String()),
    origin: Type.Optional(Type.String()),
    powers: stringArray,
    currentLocationNodeId: Type.Optional(Type.String({ format: "uuid" })),
  }),
  character: Type.Object({
    aliases: stringArray,
    speciesNodeId: Type.Optional(Type.String({ format: "uuid" })),
    status: Type.Optional(Type.Union([Type.Literal("alive"), Type.Literal("dead"), Type.Literal("unknown")])),
  }),
  location: Type.Object({
    locationType: Type.Optional(Type.String()),
    parentLocationNodeId: Type.Optional(Type.String({ format: "uuid" })),
  }),
  faction: Type.Object({
    factionType: Type.Optional(Type.String()),
    allegiance: Type.Optional(Type.String()),
  }),
  "magic-system": Type.Object({
    source: Type.Optional(Type.String()),
    rules: stringArray,
    costs: stringArray,
    limits: stringArray,
  }),
  language: Type.Object({
    family: Type.Optional(Type.String()),
    writingSystem: Type.Optional(Type.String()),
    speakersNodeIds: Type.Optional(Type.Array(Type.String({ format: "uuid" }))),
  }),
  religion: Type.Object({
    deities: stringArray,
    practices: stringArray,
    originNodeId: Type.Optional(Type.String({ format: "uuid" })),
  }),
  event: Type.Record(Type.String(), Type.Unknown()),
  era: Type.Record(Type.String(), Type.Unknown()),
  note: Type.Record(Type.String(), Type.Unknown()),
  custom: Type.Record(Type.String(), Type.Unknown()),
} satisfies Record<NodeKind, unknown>;

export const RelationTypeSchema = Type.Object({
  id: Type.Optional(Type.String({ format: "uuid" })),
  worldId: Type.Optional(Type.Union([Type.String({ format: "uuid" }), Type.Null()])),
  name: Type.String({ minLength: 1 }),
  inverseName: Type.String({ minLength: 1 }),
  directed: Type.Boolean(),
  sourceKind: Type.Optional(Type.Union([NodeKindSchema, Type.Null()])),
  targetKind: Type.Optional(Type.Union([NodeKindSchema, Type.Null()])),
});

export type RelationType = Static<typeof RelationTypeSchema>;

export const globalRelationTypeSeeds = [
  { key: "inhabits", name: "inhabits", inverseName: "inhabited by", directed: true },
  { key: "located-in", name: "located in", inverseName: "contains", directed: true },
  { key: "forged-during", name: "forged during", inverseName: "produced", directed: true },
  { key: "occurred-during", name: "occurred during", inverseName: "includes", directed: true },
  { key: "evolved-from", name: "evolved from", inverseName: "ancestor of", directed: true },
  { key: "created", name: "created", inverseName: "created by", directed: true },
  { key: "member-of", name: "member of", inverseName: "has member", directed: true },
  { key: "wields", name: "wields", inverseName: "wielded by", directed: true },
  { key: "speaks", name: "speaks", inverseName: "spoken by", directed: true, targetKind: "language" },
  { key: "practices", name: "practices", inverseName: "practiced by", directed: true, targetKind: "religion" },
  { key: "allied-with", name: "allied with", inverseName: "allied with", directed: false },
  { key: "enemy-of", name: "enemy of", inverseName: "enemy of", directed: false },
  { key: "related-to", name: "related to", inverseName: "related to", directed: false },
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

export type AttributeFieldType = "text" | "select" | "stringArray" | "nodeRef";

export type AttributeFieldSpec = {
  key: string;
  label: string;
  type: AttributeFieldType;
  options?: string[];
};

export const attributeFieldSpecs: Record<NodeKind, AttributeFieldSpec[]> = {
  species: [
    { key: "classification", label: "Classification", type: "text" },
    { key: "habitat", label: "Habitat", type: "text" },
    { key: "lifespan", label: "Lifespan", type: "text" },
    { key: "traits", label: "Traits", type: "stringArray" },
  ],
  technology: [
    { key: "techLevel", label: "Tech level", type: "text" },
    { key: "status", label: "Status", type: "select", options: ["theoretical", "prototype", "deployed", "lost"] },
    { key: "prerequisites", label: "Prerequisites", type: "stringArray" },
  ],
  artifact: [
    { key: "material", label: "Material", type: "text" },
    { key: "origin", label: "Origin", type: "text" },
    { key: "powers", label: "Powers", type: "stringArray" },
    { key: "currentLocationNodeId", label: "Current location", type: "nodeRef" },
  ],
  character: [
    { key: "aliases", label: "Aliases", type: "stringArray" },
    { key: "speciesNodeId", label: "Species", type: "nodeRef" },
    { key: "status", label: "Status", type: "select", options: ["alive", "dead", "unknown"] },
  ],
  location: [
    { key: "locationType", label: "Location type", type: "text" },
    { key: "parentLocationNodeId", label: "Parent location", type: "nodeRef" },
  ],
  faction: [
    { key: "factionType", label: "Faction type", type: "text" },
    { key: "allegiance", label: "Allegiance", type: "text" },
  ],
  "magic-system": [
    { key: "source", label: "Source", type: "text" },
    { key: "rules", label: "Rules", type: "stringArray" },
    { key: "costs", label: "Costs", type: "stringArray" },
    { key: "limits", label: "Limits", type: "stringArray" },
  ],
  language: [
    { key: "family", label: "Language family", type: "text" },
    { key: "writingSystem", label: "Writing system", type: "text" },
    { key: "speakersNodeIds", label: "Speakers", type: "nodeRef" },
  ],
  religion: [
    { key: "deities", label: "Deities", type: "stringArray" },
    { key: "practices", label: "Practices", type: "stringArray" },
    { key: "originNodeId", label: "Origin", type: "nodeRef" },
  ],
  event: [],
  era: [],
  note: [],
  custom: [],
};

export function slugify(input: string): string {
  return (
    input
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "untitled"
  );
}
