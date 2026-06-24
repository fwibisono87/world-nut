import { app } from "./app";
import { ensureDatabaseBootstrap } from "./db/bootstrap";

await ensureDatabaseBootstrap().catch((error) => {
  console.warn("Database bootstrap skipped:", error.message);
});

app.listen(Number(process.env.API_PORT ?? 3000));

console.log(`Worldbuilder API listening on ${app.server?.hostname}:${app.server?.port}`);
