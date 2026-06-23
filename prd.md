# PRD — Worldbuilder: A Story Bible & Timeline App (FINAL)

**Version:** 2.0 (final)
**Audience:** A coding agent implementing this in sequential chunks.
**One-line:** A single-user, self-hosted web app for tracking the worlds, species, technologies, artifacts, and — above all — the *timelines* of fiction in progress, with rich typed relationships, wiki-style backlinks, and a relationship graph.

> This document is self-contained. Every decision below is settled (see the Decisions Log in §0.5); the agent should not re-litigate them. Build phase by phase (§13).

---

## 0. Goals, non-goals, decisions

### 0.1 Problem
Writers lose the thread of their own continuity. The hard parts: (a) keeping a web of facts consistent (which species lives on which world, which artifact was forged during which war), and (b) placing events on timelines that may use **real-world dates** *or* **invented calendars** ("Third Age, year 3019"), sometimes both across different timelines in one project.

### 0.2 Goals (MVP)
1. CRUD for the core content types (**nodes**): worlds + species, technologies, artifacts, characters, locations, factions, magic-systems, languages, religions, plus generic events/eras/notes.
2. **Rich typed relationships** between any two nodes, with human-readable inverse labels, surfaced as **backlinks** on every node page.
3. **Wiki-style `[[links]]`** inside long-form bodies that resolve to nodes and feed the backlinks panel.
4. **Timelines** supporting both Gregorian and invented calendars, flexible **per timeline**, with a visual timeline view that can **overlay** multiple timelines sharing a calendar.
5. A **relationship graph** view (force-directed map of nodes/edges).
6. Fast full-text + fuzzy **search** (also powers `[[` autocomplete).
7. **JSON export** of a world (data-safety backup), introduced early and extended each phase.

### 0.3 Non-goals (MVP — deferred list in §12)
- No authentication in the app itself — single user, gated by **nginx basic auth** at the reverse proxy (§11.1).
- No multi-user / sharing / real-time collaboration.
- No **cross-calendar** overlay (comparing an invented calendar against Gregorian on one axis). Overlay is only for timelines sharing the *same* calendar system.
- No images/attachments beyond a cover image URL; no per-edit revision history; no AI generation.

### 0.4 Definition of done for MVP
A single user can: create a world; add nodes of any kind with WYSIWYG-markdown bodies; link nodes with typed relationships and `[[wiki links]]`; see backlinks; explore the relationship graph; define calendar systems and timelines; place nodes as point/span events; view a timeline rendered visually (with correctly ordered, correctly *labelled* events regardless of calendar, and optional overlay of timelines sharing a calendar); search; and export a world to JSON.

### 0.5 Decisions log (settled — do not change)
- **Node kinds (first-class):** species, technology, artifact, character, location, faction, **magic-system, language, religion**, event, era, note, custom. (`world` is the container, not a node.)
- **No "series/book" layer in MVP.** Tags can approximate "which book" for now; a dedicated concept is deferred (§12).
- **Body content MVP:** text + `[[links]]` only. Inline images/footnotes deferred.
- **Editor:** **TipTap** (WYSIWYG, FOSS/MIT) with the official `@tiptap/markdown` extension so content round-trips to/from markdown stored in `body_markdown`. Solid integration via **`@vrite/tiptap-solid`** (supports Solid node views, needed for the `[[` autocomplete node). A TinyMCE-style toolbar is built from `cds-*` buttons.
- **Export:** introduced in **Phase 3**, extended in each later phase to cover new data.
- **Revision history:** deferred (keep `updated_at` only).
- **Relationship graph view:** **promoted into the MVP** as its own phase (§13, Phase 7).
- **Custom calendars:** fixed-length subdivisions, no leap years (acceptable simplification; localized to two pure functions if ever upgraded).
- **Timeline overlay:** supported for timelines sharing one calendar system.
- **ORM:** **Drizzle** (keeps the Postgres↔Supabase swap to a connection-string change).
- **Deployment:** **self-hosted first**; nginx reverse proxy + basic auth; Bun for the api; static Solid build served by nginx.
- **Runtime:** **Bun** for the api and tooling; Solid builds via Vite (Bun-run) to static assets.

---

## 1. Tech stack & architecture

**Monorepo**, two deployables plus a shared package.

```
/worldbuilder
  /packages
    /shared        # TS types + schemas + the calendar pure-functions, shared by api & web
  /apps
    /api           # ElysiaJS on Bun, Drizzle ORM, Postgres
    /web           # SolidJS + Vite, Tailwind, Carbon web components, IBM Plex, TipTap
  docker-compose.yml   # Postgres (+ optional api/web/nginx services)
  nginx/                # reverse proxy + basic auth config
  package.json          # workspaces
```

| Layer | Choice | Notes |
|---|---|---|
| Runtime (api) | **Bun** | Elysia is Bun-first; Bun is also the package manager + task runner for the whole repo. |
| API framework | **ElysiaJS** | TypeBox (`t.*`) schemas validate request/response and generate the **Eden Treaty** typed client used by the web app. |
| ORM / migrations | **Drizzle ORM** + drizzle-kit | Postgres-native, type-safe, Supabase-compatible (swap = change `DATABASE_URL`). |
| DB | **Postgres 16** | Extensions: `pgcrypto`, `pg_trgm`. |
| Frontend | **SolidJS** + `@solidjs/router` + Vite | Builds to static assets; Bun runs the dev server and build. |
| Data fetching | **@tanstack/solid-query** | Caching + invalidation over the Eden client. |
| Styling | **Tailwind** (layout only) + **Carbon** tokens | Coexistence rules in §8. |
| Components | **`@carbon/web-components`** (v2.x, `cds-*`, Lit-based) | Framework-agnostic; consumed directly in Solid. |
| Editor | **TipTap** (`@tiptap/core`, `@tiptap/starter-kit`, `@tiptap/markdown`) + **`@vrite/tiptap-solid`** | WYSIWYG that stores markdown; custom `[[` wiki-link node + Suggestion autocomplete. |
| Graph | **Cytoscape.js** | Framework-agnostic (mount on a div via ref), MIT, force-directed (`cose`/`fcose`) layouts, typed edges. |
| Fonts | **IBM Plex** via `@fontsource-variable/ibm-plex-sans`, `@fontsource/ibm-plex-serif`, `@fontsource/ibm-plex-mono` | Sans (UI), Serif (long-form prose), Mono (IDs/dates). |

**Request flow:** Solid → solid-query → Eden client (typed) → Elysia → Drizzle → Postgres. All business logic (sort-key computation, mention extraction, backlink + graph assembly, export) lives in the api so the web app stays thin.

---

## 2. Domain glossary

- **World** — top-level container; everything is scoped to exactly one world. Holds settings and a default calendar system.
- **Node** — the universal addressable unit of content. Every species, technology, artifact, character, location, faction, magic-system, language, religion, event, era, and note is a node with a `kind`. This uniformity makes relationships, backlinks, and the graph cheap.
- **Kind** — discriminator on a node (see Decisions Log for the full list).
- **Relationship** — a curated, typed, directed (or undirected) edge between two nodes, with an inverse label for backlinks.
- **Relation type** — the relationship vocabulary (name + inverse name + optional kind constraints); seeded, user-extensible.
- **Mention** — an auto-derived edge from parsing `[[wiki links]]` out of a node body; rebuilt on save; kept separate from curated relationships so re-saving never clobbers them.
- **Backlinks** — inbound view of a node: inbound relationships (shown with inverse labels) + inbound mentions.
- **Calendar system** — defines how a timeline's dates are both **sorted** (canonical integer) and **displayed** (formatted in the calendar's own terms). `gregorian` or `custom`.
- **Timeline** — a named axis within a world, bound to one calendar system. Many per world; multiple sharing a calendar can be overlaid.
- **Placement** — pinning a node onto a timeline at a point or across a span.

---

## 3. Data model (Postgres / Drizzle)

> All PKs are `uuid` (`gen_random_uuid()`); all tables carry `created_at`/`updated_at timestamptz default now()`. Deletes cascade down ownership edges.

### 3.1 worlds
```sql
create table worlds (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  summary text,
  body_markdown text,
  default_calendar_system_id uuid,   -- FK added after calendar_systems exists
  settings jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

### 3.2 nodes (the universal table)
```sql
create table nodes (
  id uuid primary key default gen_random_uuid(),
  world_id uuid not null references worlds(id) on delete cascade,
  kind text not null,
  name text not null,
  slug text not null,
  summary text,
  body_markdown text,
  attributes jsonb not null default '{}',
  cover_image_url text,
  search_tsv tsvector,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (world_id, slug)
);
create index nodes_world_kind_idx on nodes (world_id, kind);
create index nodes_search_idx on nodes using gin (search_tsv);
create index nodes_name_trgm_idx on nodes using gin (name gin_trgm_ops);
```
```sql
create function nodes_tsv_update() returns trigger as $$
begin
  new.search_tsv :=
    setweight(to_tsvector('simple', coalesce(new.name,'')), 'A') ||
    setweight(to_tsvector('simple', coalesce(new.summary,'')), 'B') ||
    setweight(to_tsvector('simple', coalesce(new.body_markdown,'')), 'C');
  return new;
end $$ language plpgsql;
create trigger nodes_tsv before insert or update on nodes
  for each row execute function nodes_tsv_update();
```

### 3.3 Kind-specific attributes (in `attributes` jsonb)
No table per kind. Each kind has a recommended (not enforced) shape, validated in the api via a per-kind schema in `/packages/shared`. Examples:
- `species`: `{ classification, habitat, lifespan, traits[] }`
- `technology`: `{ techLevel, status: "theoretical|prototype|deployed|lost", prerequisites[] }`
- `artifact`: `{ material, origin, powers[], currentLocationNodeId? }`
- `character`: `{ aliases[], speciesNodeId?, status: "alive|dead|unknown" }`
- `location`: `{ locationType, parentLocationNodeId? }`
- `faction`: `{ factionType, allegiance }`
- `magic-system`: `{ source, rules[], costs[], limits[] }`
- `language`: `{ family, writingSystem, speakersNodeIds[] }`
- `religion`: `{ deities[], practices[], originNodeId? }`

The web app renders an attributes panel from the per-kind schema; unknown keys still display generically. New fields need no migration.

### 3.4 relation_types
```sql
create table relation_types (
  id uuid primary key default gen_random_uuid(),
  world_id uuid references worlds(id) on delete cascade,  -- null = global template
  name text not null,            -- forward label, e.g. "inhabits"
  inverse_name text not null,    -- backlink label, e.g. "inhabited by"
  directed boolean not null default true,
  source_kind text, target_kind text,  -- optional constraints, null = any
  created_at timestamptz not null default now()
);
```
**Seed (global):** `inhabits/inhabited by`, `located in/contains`, `forged during/produced`, `occurred during/includes`, `evolved from/ancestor of`, `created/created by`, `member of/has member`, `wields/wielded by`, `speaks/spoken by` (language), `practices/practiced by` (religion), `allied with` (undirected), `enemy of` (undirected), `related to` (undirected catch-all).

### 3.5 relationships (curated edges)
```sql
create table relationships (
  id uuid primary key default gen_random_uuid(),
  world_id uuid not null references worlds(id) on delete cascade,
  source_node_id uuid not null references nodes(id) on delete cascade,
  target_node_id uuid not null references nodes(id) on delete cascade,
  relation_type_id uuid not null references relation_types(id) on delete restrict,
  note text,
  created_at timestamptz not null default now(),
  unique (source_node_id, target_node_id, relation_type_id)
);
create index rel_source_idx on relationships (source_node_id);
create index rel_target_idx on relationships (target_node_id);
```

### 3.6 mentions (auto-derived)
```sql
create table mentions (
  id uuid primary key default gen_random_uuid(),
  source_node_id uuid not null references nodes(id) on delete cascade,
  target_node_id uuid not null references nodes(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (source_node_id, target_node_id)
);
create index mentions_target_idx on mentions (target_node_id);
```
On every node save: parse `[[...]]` from `body_markdown`, resolve each to a node by slug-or-name within the world, then delete-all-then-reinsert mentions for that source. Unresolved links render as "red links" with an optional "create node" affordance.

### 3.7 tags
```sql
create table tags (
  id uuid primary key default gen_random_uuid(),
  world_id uuid not null references worlds(id) on delete cascade,
  name text not null, color text,
  unique (world_id, name)
);
create table node_tags (
  node_id uuid not null references nodes(id) on delete cascade,
  tag_id uuid not null references tags(id) on delete cascade,
  primary key (node_id, tag_id)
);
```
(Tags double as the informal "which book/arc" dimension until a dedicated concept lands — §12.)

### 3.8 calendar_systems
```sql
create table calendar_systems (
  id uuid primary key default gen_random_uuid(),
  world_id uuid not null references worlds(id) on delete cascade,
  name text not null,
  kind text not null,            -- 'gregorian' | 'custom'
  config jsonb not null default '{}',  -- §4.2 for custom shape
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

### 3.9 timelines
```sql
create table timelines (
  id uuid primary key default gen_random_uuid(),
  world_id uuid not null references worlds(id) on delete cascade,
  calendar_system_id uuid not null references calendar_systems(id) on delete restrict,
  name text not null, description text, color text,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

### 3.10 placements
```sql
create table placements (
  id uuid primary key default gen_random_uuid(),
  timeline_id uuid not null references timelines(id) on delete cascade,
  node_id uuid not null references nodes(id) on delete cascade,
  sort_start bigint not null,
  sort_end bigint,                   -- null = point; set = span
  native jsonb not null,             -- e.g. {year:3019, month:3, day:25}
  precision text not null default 'day',  -- 'year'|'month'|'day'|'exact'
  label_override text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index placements_timeline_sort_idx on placements (timeline_id, sort_start);
create index placements_node_idx on placements (node_id);
```
Eras are placements with `sort_end` set whose node `kind='era'`; the renderer draws those as background bands.

Deferred FK:
```sql
alter table worlds add constraint worlds_default_cal_fk
  foreign key (default_calendar_system_id) references calendar_systems(id) on delete set null;
```

---

## 4. The calendar & timeline system (make-or-break)

Core trick: **separate ordering from display.** Each placement stores a canonical signed integer `sort_start`/`sort_end` for positioning, plus the calendar-native value and a precision for display. Two pure functions in `/packages/shared`, used by the api, do all the work:

```ts
toSortKey(native: NativeDate, system: CalendarSystem): { start: bigint; end: bigint }
formatDate(native: NativeDate, system: CalendarSystem, precision: Precision): string
```

A timeline uses exactly one calendar system, so all its placements share a tick space and sort correctly. **Overlay** is allowed only across timelines that share a calendar system (same tick space). Cross-system overlay is out of scope.

### 4.1 Gregorian
- `native`: `{ year, month?, day? }` (BCE negative; proleptic).
- `toSortKey`: proleptic **day ordinal** from a fixed epoch. `precision:'year'` → start=Jan 1, end=Dec 31; `'month'` → spans the month; `'day'/'exact'` → start=end.
- `formatDate`: honors precision ("3019", "March 3019", "25 March 3019").

### 4.2 Custom
`config`:
```jsonc
{
  "epochLabel": "AF",
  "subdivisions": [
    { "name": "month", "count": 12, "names": ["Frostwane", "…", "Highmoon"] },
    { "name": "day",   "count": 30 }
  ],
  "eras": [
    { "name": "First Age", "startYear": -3000, "endYear": -1 },
    { "name": "Third Age", "startYear": 2000, "endYear": null }
  ],
  "yearZeroAllowed": true
}
```
- `native`: `{ year, month?, day?, … }` (keys match subdivision names).
- **`toSortKey` (positional number system):** with subdivision counts `D1,D2,…` (here 12, 30), `ticksPerYear = D1*D2*… (=360)`; `sort_start = (((year*D1)+(month-1))*D2+(day-1))…`. Missing finer fields default low for `start`, high for `end` (so a year-only placement spans the year). Deterministic, monotonic, no calendar engine. **Fixed-length subdivisions, no leap years** (settled).
- **`formatDate`:** uses subdivision `names` + `eras` ("25th of Highmoon, 3019 AF · Third Age").

### 4.3 Precision & fuzzy events
`precision` controls display and the start/end spread; a `'year'`-precision event renders as a small band ("sometime in 3019"). Honest fuzziness without faking exact days.

---

## 5. Relationships, backlinks, mentions
1. **Create relationship:** target via typeahead (search) + relation type (filtered by the source kind against `source_kind`/`target_kind` when set) + optional note. Undirected types dedupe and label both ways.
2. **Backlinks panel** (assembled server-side in `GET /nodes/:id` as `backlinks:[{ node, label, via }]`): inbound directed rels → `inverse_name`; undirected rels on either end → `name`; inbound mentions → "mentioned by".
3. **Wiki links:** `[[Target Name]]` or `[[slug|Display]]`. TipTap stores them as a custom node serializing to that markdown; on save the api extracts, resolves within-world, rewrites `mentions`. Autocomplete after `[[` calls the search endpoint.

---

## 6. API design (ElysiaJS)
REST-ish, grouped plugins, TypeBox-validated, Eden-typed.

```
# Worlds
GET/POST /worlds ; GET/PATCH/DELETE /worlds/:worldId
GET  /worlds/:worldId/export            -> versioned JSON bundle (see §6.1)
POST /worlds/import                     -> restore from bundle

# Nodes
GET  /worlds/:worldId/nodes?kind=&q=&tag=&limit=&cursor=
POST /worlds/:worldId/nodes
GET  /nodes/:id     -> node + attributes + tags + relationships + backlinks + placements
PATCH/DELETE /nodes/:id                 -- PATCH re-extracts mentions

# Relationships & graph
POST /relationships { sourceNodeId, targetNodeId, relationTypeId, note? } ; DELETE /relationships/:id
GET  /nodes/:id/relationships ; GET /nodes/:id/backlinks
GET  /worlds/:worldId/graph?kind=&relationType=&includeMentions=
        -> { nodes:[{id,name,kind}], edges:[{source,target,label,type:'relationship'|'mention'}] }

# Relation types ; Calendar systems ; Tags  -> standard CRUD under world

# Timelines & placements
GET/POST /worlds/:worldId/timelines ; GET/PATCH/DELETE /timelines/:id
GET  /timelines/:id/placements?from=&to=         -> ordered by sort_start, node + formatted label
GET  /worlds/:worldId/timeline-view?timelineIds=a,b,c&from=&to=
        -> OVERLAY: validates all share a calendar system; returns lanes of placements + eras
POST /nodes/:id/placements { timelineId, native, precision }   -- api computes sort_start/end
PATCH/DELETE /placements/:id

# Search (also powers [[ autocomplete)
GET  /worlds/:worldId/search?q=&kind=&limit=
```

### 6.1 Export bundle envelope
```jsonc
{
  "version": 1,
  "exportedAt": "…",
  "world": { … },
  "calendarSystems": [ … ], "timelines": [ … ],
  "nodes": [ … ], "relationships": [ … ], "tags": [ … ], "placements": [ … ]
  // mentions are derivable from bodies and omitted
}
```
Introduced in Phase 3 (world + nodes), extended in P4 (relationships), P5/6 (calendars/timelines/placements). Import is round-trip-safe.

**Integrity:** validate `attributes` per-kind; enforce relation-type kind constraints; compute `sort_start/end` server-side (never trust the client for ordering); reject placements whose `native` doesn't fit the timeline's calendar; the overlay endpoint must reject mixed calendar systems with a clear error.

---

## 7. Frontend (SolidJS)

### 7.1 Shell & routing
Carbon `cds-header` shell + left nav.
```
/                                 worlds list
/w/:worldId                       dashboard (counts, recently edited, jump-to)
/w/:worldId/nodes                 node browser (filter by kind, tag; search)
/w/:worldId/nodes/:nodeId         node detail
/w/:worldId/nodes/:nodeId/edit    node editor
/w/:worldId/graph                 relationship graph
/w/:worldId/timelines             timeline list
/w/:worldId/timelines/:id         timeline view (overlay-capable)
/w/:worldId/settings              calendar systems, relation types, tags, export/import
```

### 7.2 Data layer
Eden client wrapped in solid-query hooks. Query keys namespaced by world. Mutations invalidate the affected node + its neighbors so backlinks/graph stay fresh.

### 7.3 Node detail & editor
- **Detail:** rendered body (`[[links]]` as internal links), attributes panel (from kind schema), relationships panel (grouped by label), backlinks panel, placements strip ("appears on: Main Timeline @ 1204 AF").
- **Editor:** **TipTap** WYSIWYG via `@vrite/tiptap-solid`, toolbar built from `cds-*` buttons (bold/italic/heading/list/link/quote/code), `@tiptap/markdown` for load/save against `body_markdown`. A custom **wiki-link node** uses TipTap's Suggestion utility: typing `[[` opens an autocomplete backed by `GET …/search`; selecting inserts a node serializing to `[[slug|Name]]`. Side rail edits attributes (form from kind schema), tags, relationships (target typeahead + relation-type select), and placements (calendar-aware entry: Gregorian picker vs custom `year/month/day` inputs labelled from the calendar config).

### 7.4 Components (Carbon + custom)
Carbon `cds-*`: shell, `cds-data-table` (browser), `cds-modal`, `cds-dropdown`/`cds-combo-box`, `cds-tabs`, inputs, `cds-tag`, `cds-tooltip`, notifications. Custom Solid: TipTap editor wrapper, markdown renderer, timeline canvas, graph canvas, attributes form, relationship editor, backlinks panel.

### 7.5 Timeline visualization (centerpiece)
Custom SVG component:
- Fetch via `timeline-view?timelineIds=…` (overlay) bounded by visible sort range.
- Map `sort_start` → x with a linear scale across the viewport; **zoom** (wheel/pinch) and **pan**.
- **Points** → markers; **spans** (`sort_end`) → bars; **eras** (`kind='era'` spans) → labelled background bands.
- **Lanes:** one per overlaid timeline (or per kind); colors from `timelines.color`.
- Axis ticks labelled by calling `formatDate` (invented calendars show invented labels / era boundaries).
- Click → open node (drawer or navigate); hover → tooltip (formatted date + summary).
- One calendar system per view; overlay only across timelines sharing it.

### 7.6 Relationship graph view (Cytoscape.js)
Mount Cytoscape on a div via ref. Consume `GET …/graph`. Nodes colored/shaped by kind; edges labelled by relation type (mentions dashed). Layout: `cose`/`fcose` (force-directed). Controls: filter by kind and relation type, toggle mentions, search-to-focus, click node → navigate to detail, drag to reposition, fit/zoom. Keep performant by capping initial render and lazy-expanding neighborhoods for large worlds.

---

## 8. Design system & theming (Carbon + Tailwind)
1. **Carbon owns** components, color, type scale, elevation. Import `@carbon/styles`/component styles + Carbon theme tokens (`g100` dark / `white` light); expose tokens as CSS variables.
2. **Tailwind owns layout only** (flex/grid/gap/spacing/responsive). In `tailwind.config` set `corePlugins: { preflight: false }` so Tailwind's reset doesn't stomp Carbon. Map Tailwind colors to the Carbon CSS variables.
3. **Fonts:** `@fontsource-variable/ibm-plex-sans` (UI), `@fontsource/ibm-plex-mono` (IDs/dates), `@fontsource/ibm-plex-serif` (long-form prose). Point Carbon/Tailwind font tokens at Plex.
4. **Custom elements in Solid (gotchas):** set rich/boolean props with `prop:` (`<cds-dropdown prop:items={…}>`); listen to custom events with Solid's `on:cds-dropdown-selected={…}` (not camelCase handlers); import components individually (`@carbon/web-components/es/components/dropdown/index.js`); add `cds-*:not(:defined){visibility:hidden}` to avoid FOUC.
5. **Theme toggle:** Carbon theme, persisted in `localStorage`.

---

## 9. Search
- Primary: Postgres FTS via `nodes.search_tsv` (`websearch_to_tsquery`), weighted name > summary > body.
- Typo tolerance / `[[` picker: `pg_trgm` similarity on `name`.
- One endpoint serves global search and editor autocomplete.

---

## 10. Non-functional
- Cursor pagination on node lists; timeline/graph queries bounded.
- Cascades: deleting a node removes its relationships, mentions, placements, tag links; deleting a world removes everything.
- Local dev: `docker-compose up` (Postgres), `bun run dev` (api), `bun run --filter web dev` (Vite). drizzle-kit migrations + seed (global relation types; per-world Gregorian calendar on creation).
- Data safety: JSON export from Phase 3 onward.

---

## 11. Seams & deployment

### 11.1 Auth (single-user via nginx)
No auth in the app. All api routes pass through a `requireUser` middleware that today returns a fixed `ownerId` (the seam for future Supabase Auth + RLS, and a future `worlds.owner_id`). In production, **nginx basic auth** gates everything:
```nginx
server {
  listen 443 ssl;
  server_name worldbuilder.example;
  auth_basic "Worldbuilder";
  auth_basic_user_file /etc/nginx/.htpasswd;

  location /api/ { proxy_pass http://127.0.0.1:3000/; }   # Bun/Elysia
  location /     { root /srv/worldbuilder/web; try_files $uri /index.html; }  # static Solid build
}
```

### 11.2 Postgres ↔ Supabase
All DB access goes through Drizzle + a connection string, behind a thin repository module (`/apps/api/src/db/*`) — nothing else imports Drizzle. Switching to Supabase = point `DATABASE_URL` at Supabase Postgres; schema/queries unchanged. Define a `StorageProvider` interface (local disk now → Supabase Storage later) for future uploads. Don't use Supabase-SDK-specific features in core logic.

### 11.3 Self-host topology
Single host (or small VPS): Postgres + Bun api (`:3000`) + nginx serving the static web build and reverse-proxying `/api`. Optional `docker-compose` services for all three. TLS via your usual cert tooling. Back up the world via JSON export and/or `pg_dump`.

---

## 12. Deferred / future
- **Inline images / attachments** (needs `StorageProvider`).
- **Per-edit revision history** (writers love undo across days).
- **Series/book layer** above worlds (tags approximate it for now).
- **Multi-user + sharing** (via the §11.1 auth seam: Supabase Auth + RLS).
- **Cross-calendar timeline overlay** (commensurating tick spaces).
- **Markdown bundle export** (zip of per-node `.md` files) alongside the JSON export.

---

## 13. Implementation chunks (sequential)

Each phase is independently runnable and demoable. Finish and verify a phase before the next.

**Phase 0 — Scaffold.** Monorepo + workspaces; `/apps/api` (Bun + Elysia + Drizzle), `/apps/web` (Vite + Solid + Tailwind), `/packages/shared`; `docker-compose.yml` (Postgres); `nginx/` config; env config; CI lint/typecheck.

**Phase 1 — Schema + migrations + seed.** All tables in §3, triggers, `pgcrypto`/`pg_trgm`. Drizzle schema + first migration. Seed global relation types; auto-create a Gregorian calendar per new world and set it default.

**Phase 2 — Worlds + Nodes + Search API.** CRUD for worlds and nodes (all kinds); per-kind attribute validation in `/packages/shared`; `search_tsv` + search endpoint. Eden client generated.

**Phase 3 — Web shell + node CRUD UI + editor + export.** Carbon shell, Plex fonts, Tailwind/Carbon coexistence (§8), router, theme toggle; worlds list, dashboard, node browser, node detail (render), **TipTap WYSIWYG-markdown editor**, attributes form, tags. **JSON export (world + nodes)** + import.

**Phase 4 — Relationships + mentions + backlinks.** Relationship + relation-type APIs; mention extraction on save; backlinks assembly in `GET /nodes/:id`; relationship editor UI, backlinks panel, `[[` autocomplete + internal-link rendering + red links. Extend export with relationships.

**Phase 5 — Calendars + timelines + placements.** `toSortKey`/`formatDate` in `/packages/shared` with unit tests (Gregorian + custom, §4); calendar-system & timeline APIs + settings UI; placement APIs (server computes sort keys); calendar-aware placement editor. Extend export with calendars/timelines/placements.

**Phase 6 — Timeline visualization.** SVG timeline (§7.5): scale, zoom/pan, point/span markers, era bands, calendar-labelled axis, click-through, tooltips, **overlay of timelines sharing a calendar** via `timeline-view`.

**Phase 7 — Relationship graph.** `GET …/graph` endpoint + Cytoscape.js view (§7.6): kind colors, relation-type edge labels, mention toggle, filters, search-to-focus, click-through, force-directed layout.

**Phase 8 — Search UI, tags, polish.** Global search page, tag management + filtering, empty/loading/error states, keyboard quick-jump, dark/light polish.

**Future (from §12):** images/attachments, revision history, series/book layer, multi-user, cross-calendar overlay, markdown-bundle export.
