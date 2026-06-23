# world-nut

A single-user story bible and timeline app for keeping fictional worlds, nodes,
relationships, wiki links, backlinks, calendars, and timeline placements in one
self-hosted workspace.

## Local development

Run the full Docker stack:

```sh
docker compose up --build
```

Open `http://localhost:8080`.

By default nginx basic auth is enabled. Configure it in `.env`:

```sh
cp .env.example .env
$EDITOR .env
docker compose up --build
```

Set `NGINX_AUTH_USERNAME` and `NGINX_AUTH_PASSWORD` for the login. Set
`NGINX_AUTH_ENABLED=false` to disable basic auth entirely.

The stack includes Postgres, the Bun API, the built Solid web app, and nginx.
The API container applies Drizzle migrations and seeds global relation types on
startup.

For split-process development:

```sh
bun install
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d postgres
cd apps/api
DATABASE_URL=postgres://worldbuilder:worldbuilder@localhost:5432/worldbuilder bun run db:migrate
DATABASE_URL=postgres://worldbuilder:worldbuilder@localhost:5432/worldbuilder bun run seed
DATABASE_URL=postgres://worldbuilder:worldbuilder@localhost:5432/worldbuilder bun run dev
```

In another terminal:

```sh
cd apps/web
bun run dev
```

The web app runs at `http://localhost:5173`, and the API runs at
`http://localhost:3000`.

## Verification

```sh
bun run typecheck
bun test
bun run build
```
