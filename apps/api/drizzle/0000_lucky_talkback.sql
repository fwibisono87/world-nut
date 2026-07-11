CREATE EXTENSION IF NOT EXISTS "pgcrypto";--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS "pg_trgm";--> statement-breakpoint
CREATE TABLE "calendar_systems" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"world_id" uuid NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mentions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_node_id" uuid NOT NULL,
	"target_node_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mentions_source_node_id_target_node_id_unique" UNIQUE("source_node_id","target_node_id")
);
--> statement-breakpoint
CREATE TABLE "node_tags" (
	"node_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL,
	CONSTRAINT "node_tags_node_id_tag_id_pk" PRIMARY KEY("node_id","tag_id")
);
--> statement-breakpoint
CREATE TABLE "nodes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"world_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"summary" text,
	"body_markdown" text,
	"attributes" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"cover_image_url" text,
	"search_tsv" "tsvector",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "nodes_world_id_slug_unique" UNIQUE("world_id","slug")
);
--> statement-breakpoint
CREATE TABLE "placements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"timeline_id" uuid NOT NULL,
	"node_id" uuid NOT NULL,
	"sort_start" bigint NOT NULL,
	"sort_end" bigint,
	"native" jsonb NOT NULL,
	"precision" text DEFAULT 'day' NOT NULL,
	"label_override" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "relation_types" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"world_id" uuid,
	"key" text,
	"name" text NOT NULL,
	"inverse_name" text NOT NULL,
	"directed" boolean DEFAULT true NOT NULL,
	"source_kind" text,
	"target_kind" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "relation_types_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "relationships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"world_id" uuid NOT NULL,
	"source_node_id" uuid NOT NULL,
	"target_node_id" uuid NOT NULL,
	"relation_type_id" uuid NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "relationships_source_node_id_target_node_id_relation_type_id_unique" UNIQUE("source_node_id","target_node_id","relation_type_id")
);
--> statement-breakpoint
CREATE TABLE "tags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"world_id" uuid NOT NULL,
	"name" text NOT NULL,
	"color" text,
	CONSTRAINT "tags_world_id_name_unique" UNIQUE("world_id","name")
);
--> statement-breakpoint
CREATE TABLE "timelines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"world_id" uuid NOT NULL,
	"calendar_system_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"color" text,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "worlds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"summary" text,
	"body_markdown" text,
	"default_calendar_system_id" uuid,
	"settings" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "worlds_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "calendar_systems" ADD CONSTRAINT "calendar_systems_world_id_worlds_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."worlds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mentions" ADD CONSTRAINT "mentions_source_node_id_nodes_id_fk" FOREIGN KEY ("source_node_id") REFERENCES "public"."nodes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mentions" ADD CONSTRAINT "mentions_target_node_id_nodes_id_fk" FOREIGN KEY ("target_node_id") REFERENCES "public"."nodes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "node_tags" ADD CONSTRAINT "node_tags_node_id_nodes_id_fk" FOREIGN KEY ("node_id") REFERENCES "public"."nodes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "node_tags" ADD CONSTRAINT "node_tags_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "nodes" ADD CONSTRAINT "nodes_world_id_worlds_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."worlds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "placements" ADD CONSTRAINT "placements_timeline_id_timelines_id_fk" FOREIGN KEY ("timeline_id") REFERENCES "public"."timelines"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "placements" ADD CONSTRAINT "placements_node_id_nodes_id_fk" FOREIGN KEY ("node_id") REFERENCES "public"."nodes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "relation_types" ADD CONSTRAINT "relation_types_world_id_worlds_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."worlds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "relationships" ADD CONSTRAINT "relationships_world_id_worlds_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."worlds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "relationships" ADD CONSTRAINT "relationships_source_node_id_nodes_id_fk" FOREIGN KEY ("source_node_id") REFERENCES "public"."nodes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "relationships" ADD CONSTRAINT "relationships_target_node_id_nodes_id_fk" FOREIGN KEY ("target_node_id") REFERENCES "public"."nodes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "relationships" ADD CONSTRAINT "relationships_relation_type_id_relation_types_id_fk" FOREIGN KEY ("relation_type_id") REFERENCES "public"."relation_types"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tags" ADD CONSTRAINT "tags_world_id_worlds_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."worlds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timelines" ADD CONSTRAINT "timelines_world_id_worlds_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."worlds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timelines" ADD CONSTRAINT "timelines_calendar_system_id_calendar_systems_id_fk" FOREIGN KEY ("calendar_system_id") REFERENCES "public"."calendar_systems"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "worlds" ADD CONSTRAINT "worlds_default_calendar_system_id_calendar_systems_id_fk" FOREIGN KEY ("default_calendar_system_id") REFERENCES "public"."calendar_systems"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mentions_target_idx" ON "mentions" USING btree ("target_node_id");--> statement-breakpoint
CREATE INDEX "nodes_world_kind_idx" ON "nodes" USING btree ("world_id","kind");--> statement-breakpoint
CREATE INDEX "nodes_name_trgm_idx" ON "nodes" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "nodes_search_idx" ON "nodes" USING gin ("search_tsv");--> statement-breakpoint
CREATE INDEX "placements_timeline_sort_idx" ON "placements" USING btree ("timeline_id","sort_start");--> statement-breakpoint
CREATE INDEX "placements_node_idx" ON "placements" USING btree ("node_id");--> statement-breakpoint
CREATE INDEX "rel_source_idx" ON "relationships" USING btree ("source_node_id");--> statement-breakpoint
CREATE INDEX "rel_target_idx" ON "relationships" USING btree ("target_node_id");--> statement-breakpoint
CREATE OR REPLACE FUNCTION nodes_tsv_update() RETURNS trigger AS $$
BEGIN
  NEW.search_tsv :=
    setweight(to_tsvector('simple', coalesce(NEW.name,'')), 'A') ||
    setweight(to_tsvector('simple', coalesce(NEW.summary,'')), 'B') ||
    setweight(to_tsvector('simple', coalesce(NEW.body_markdown,'')), 'C');
  RETURN NEW;
END $$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER nodes_tsv BEFORE INSERT OR UPDATE ON "nodes"
  FOR EACH ROW EXECUTE FUNCTION nodes_tsv_update();--> statement-breakpoint
CREATE OR REPLACE FUNCTION enforce_world_integrity() RETURNS trigger AS $$
DECLARE
  related_world uuid;
  other_world uuid;
BEGIN
  IF TG_TABLE_NAME = 'timelines' THEN
    SELECT world_id INTO related_world FROM calendar_systems WHERE id = NEW.calendar_system_id;
    IF related_world IS DISTINCT FROM NEW.world_id THEN RAISE EXCEPTION 'timeline calendar must belong to the same world' USING ERRCODE = '23514'; END IF;
  ELSIF TG_TABLE_NAME = 'placements' THEN
    SELECT world_id INTO related_world FROM timelines WHERE id = NEW.timeline_id;
    SELECT world_id INTO other_world FROM nodes WHERE id = NEW.node_id;
    IF related_world IS DISTINCT FROM other_world THEN RAISE EXCEPTION 'placement node and timeline must belong to the same world' USING ERRCODE = '23514'; END IF;
  ELSIF TG_TABLE_NAME = 'node_tags' THEN
    SELECT world_id INTO related_world FROM nodes WHERE id = NEW.node_id;
    SELECT world_id INTO other_world FROM tags WHERE id = NEW.tag_id;
    IF related_world IS DISTINCT FROM other_world THEN RAISE EXCEPTION 'node and tag must belong to the same world' USING ERRCODE = '23514'; END IF;
  ELSIF TG_TABLE_NAME = 'relationships' THEN
    SELECT world_id INTO related_world FROM nodes WHERE id = NEW.source_node_id;
    SELECT world_id INTO other_world FROM nodes WHERE id = NEW.target_node_id;
    IF related_world IS DISTINCT FROM NEW.world_id OR other_world IS DISTINCT FROM NEW.world_id THEN RAISE EXCEPTION 'relationship nodes must belong to its world' USING ERRCODE = '23514'; END IF;
    SELECT world_id INTO other_world FROM relation_types WHERE id = NEW.relation_type_id;
    IF other_world IS NOT NULL AND other_world IS DISTINCT FROM NEW.world_id THEN RAISE EXCEPTION 'relationship type must be global or belong to its world' USING ERRCODE = '23514'; END IF;
  ELSIF TG_TABLE_NAME = 'worlds' AND NEW.default_calendar_system_id IS NOT NULL THEN
    SELECT world_id INTO related_world FROM calendar_systems WHERE id = NEW.default_calendar_system_id;
    IF related_world IS DISTINCT FROM NEW.id THEN RAISE EXCEPTION 'default calendar must belong to its world' USING ERRCODE = '23514'; END IF;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER timelines_world_integrity BEFORE INSERT OR UPDATE ON timelines FOR EACH ROW EXECUTE FUNCTION enforce_world_integrity();--> statement-breakpoint
CREATE TRIGGER placements_world_integrity BEFORE INSERT OR UPDATE ON placements FOR EACH ROW EXECUTE FUNCTION enforce_world_integrity();--> statement-breakpoint
CREATE TRIGGER node_tags_world_integrity BEFORE INSERT OR UPDATE ON node_tags FOR EACH ROW EXECUTE FUNCTION enforce_world_integrity();--> statement-breakpoint
CREATE TRIGGER relationships_world_integrity BEFORE INSERT OR UPDATE ON relationships FOR EACH ROW EXECUTE FUNCTION enforce_world_integrity();--> statement-breakpoint
CREATE TRIGGER worlds_calendar_integrity BEFORE INSERT OR UPDATE ON worlds FOR EACH ROW EXECUTE FUNCTION enforce_world_integrity();
