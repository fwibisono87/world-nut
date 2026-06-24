import cors from "@elysiajs/cors";
import { Elysia } from "elysia";
import { relationshipRoutes } from "./routes/relationships";
import { nodesRoutes } from "./routes/nodes";
import { tagRoutes } from "./routes/tags";
import { timelineRoutes } from "./routes/timelines";
import { worldsRoutes } from "./routes/worlds";
import { HttpError } from "./services/http";

const requireUser = new Elysia()
  .resolve(() => ({ ownerId: "local-user" }))
  .as("global");

export const app = new Elysia()
  .use(cors())
  .use(requireUser)
  .onError(({ error, set }) => {
    if (error instanceof HttpError) {
      set.status = error.status;
      return { error: error.message };
    }

    const pgCode = (error as any)?.code;
    if (pgCode === "23505") {
      set.status = 400;
      return { error: "Name already exists" };
    }
    if (pgCode === "23503") {
      set.status = 400;
      return { error: "Cannot delete: still referenced by other records" };
    }

    set.status = 500;
    return { error: error instanceof Error ? error.message : "Internal server error" };
  })
  .get("/health", () => ({ ok: true }))
  .use(worldsRoutes)
  .use(nodesRoutes)
  .use(relationshipRoutes)
  .use(tagRoutes)
  .use(timelineRoutes);

export type App = typeof app;
