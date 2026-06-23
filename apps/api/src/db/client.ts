import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL ?? "postgres://worldbuilder:worldbuilder@localhost:5432/worldbuilder";

export const sql = postgres(connectionString, { max: 10 });
export const db = drizzle(sql, { schema });
