import { sql } from "./client";

export async function ensureDatabaseBootstrap() {
  await sql`create extension if not exists pgcrypto`;
  await sql`create extension if not exists pg_trgm`;
  await sql`
    create or replace function nodes_tsv_update() returns trigger as $$
    begin
      new.search_tsv :=
        setweight(to_tsvector('simple', coalesce(new.name,'')), 'A') ||
        setweight(to_tsvector('simple', coalesce(new.summary,'')), 'B') ||
        setweight(to_tsvector('simple', coalesce(new.body_markdown,'')), 'C');
      return new;
    end $$ language plpgsql
  `;
  await sql`
    do $$ begin
      if not exists (select 1 from pg_trigger where tgname = 'nodes_tsv') then
        create trigger nodes_tsv before insert or update on nodes
        for each row execute function nodes_tsv_update();
      end if;
    end $$
  `;
}
