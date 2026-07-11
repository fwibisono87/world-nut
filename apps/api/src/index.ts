import { app } from "./app";
import { sql } from "./db/client";

const [database] = await sql<{ worlds: string | null }[]>`select to_regclass('public.worlds')::text as worlds`;
if (!database?.worlds) {
  throw new Error("Database is not migrated: run bun run db:migrate before starting the API");
}

app.listen(Number(process.env.API_PORT ?? 3000));

console.log(`Worldbuilder API listening on ${app.server?.hostname}:${app.server?.port}`);
