import { relations, sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

const tsvector = customType<{ data: string }>({
  dataType() {
    return "tsvector";
  },
});

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

export const worlds = pgTable("worlds", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  summary: text("summary"),
  bodyMarkdown: text("body_markdown"),
  defaultCalendarSystemId: uuid("default_calendar_system_id").references((): AnyPgColumn => calendarSystems.id, {
    onDelete: "set null",
  }),
  settings: jsonb("settings").notNull().default(sql`'{}'::jsonb`),
  ...timestamps,
});

export const nodes = pgTable(
  "nodes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    worldId: uuid("world_id")
      .notNull()
      .references(() => worlds.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    summary: text("summary"),
    bodyMarkdown: text("body_markdown"),
    attributes: jsonb("attributes").notNull().default(sql`'{}'::jsonb`),
    coverImageUrl: text("cover_image_url"),
    searchTsv: tsvector("search_tsv"),
    ...timestamps,
  },
  (table) => ({
    uniqueWorldSlug: unique().on(table.worldId, table.slug),
    worldKindIdx: index("nodes_world_kind_idx").on(table.worldId, table.kind),
    nameTrgmIdx: index("nodes_name_trgm_idx").using("gin", sql`${table.name} gin_trgm_ops`),
    searchIdx: index("nodes_search_idx").using("gin", table.searchTsv),
  }),
);

export const relationTypes = pgTable("relation_types", {
  id: uuid("id").primaryKey().defaultRandom(),
  worldId: uuid("world_id").references(() => worlds.id, { onDelete: "cascade" }),
  key: text("key").unique(),
  name: text("name").notNull(),
  inverseName: text("inverse_name").notNull(),
  directed: boolean("directed").notNull().default(true),
  sourceKind: text("source_kind"),
  targetKind: text("target_kind"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const relationships = pgTable(
  "relationships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    worldId: uuid("world_id")
      .notNull()
      .references(() => worlds.id, { onDelete: "cascade" }),
    sourceNodeId: uuid("source_node_id")
      .notNull()
      .references(() => nodes.id, { onDelete: "cascade" }),
    targetNodeId: uuid("target_node_id")
      .notNull()
      .references(() => nodes.id, { onDelete: "cascade" }),
    relationTypeId: uuid("relation_type_id")
      .notNull()
      .references(() => relationTypes.id, { onDelete: "restrict" }),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    uniqueRelationship: unique().on(table.sourceNodeId, table.targetNodeId, table.relationTypeId),
    sourceIdx: index("rel_source_idx").on(table.sourceNodeId),
    targetIdx: index("rel_target_idx").on(table.targetNodeId),
  }),
);

export const mentions = pgTable(
  "mentions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sourceNodeId: uuid("source_node_id")
      .notNull()
      .references(() => nodes.id, { onDelete: "cascade" }),
    targetNodeId: uuid("target_node_id")
      .notNull()
      .references(() => nodes.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    uniqueMention: unique().on(table.sourceNodeId, table.targetNodeId),
    targetIdx: index("mentions_target_idx").on(table.targetNodeId),
  }),
);

export const tags = pgTable(
  "tags",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    worldId: uuid("world_id")
      .notNull()
      .references(() => worlds.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    color: text("color"),
  },
  (table) => ({
    uniqueWorldTag: unique().on(table.worldId, table.name),
  }),
);

export const nodeTags = pgTable(
  "node_tags",
  {
    nodeId: uuid("node_id")
      .notNull()
      .references(() => nodes.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.nodeId, table.tagId] }),
  }),
);

export const calendarSystems = pgTable("calendar_systems", {
  id: uuid("id").primaryKey().defaultRandom(),
  worldId: uuid("world_id")
    .notNull()
    .references(() => worlds.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  kind: text("kind").notNull(),
  config: jsonb("config").notNull().default(sql`'{}'::jsonb`),
  ...timestamps,
});

export const timelines = pgTable("timelines", {
  id: uuid("id").primaryKey().defaultRandom(),
  worldId: uuid("world_id")
    .notNull()
    .references(() => worlds.id, { onDelete: "cascade" }),
  calendarSystemId: uuid("calendar_system_id")
    .notNull()
    .references(() => calendarSystems.id, { onDelete: "restrict" }),
  name: text("name").notNull(),
  description: text("description"),
  color: text("color"),
  position: integer("position").notNull().default(0),
  ...timestamps,
});

export const placements = pgTable(
  "placements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    timelineId: uuid("timeline_id")
      .notNull()
      .references(() => timelines.id, { onDelete: "cascade" }),
    nodeId: uuid("node_id")
      .notNull()
      .references(() => nodes.id, { onDelete: "cascade" }),
    sortStart: bigint("sort_start", { mode: "bigint" }).notNull(),
    sortEnd: bigint("sort_end", { mode: "bigint" }),
    native: jsonb("native").notNull(),
    precision: text("precision").notNull().default("day"),
    labelOverride: text("label_override"),
    ...timestamps,
  },
  (table) => ({
    timelineSortIdx: index("placements_timeline_sort_idx").on(table.timelineId, table.sortStart),
    nodeIdx: index("placements_node_idx").on(table.nodeId),
  }),
);

export const worldRelations = relations(worlds, ({ many }) => ({
  nodes: many(nodes),
  calendarSystems: many(calendarSystems),
  timelines: many(timelines),
}));
