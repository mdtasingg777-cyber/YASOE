import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "@/db/schema";

const url = process.env.DATABASE_URL;
const globalForDb = globalThis as unknown as { sql?: ReturnType<typeof postgres> };
export const sql = url ? (globalForDb.sql ??= postgres(url, { max: 1, idle_timeout: 20, connect_timeout: 10, prepare: false })) : null;
export const db = sql ? drizzle(sql, { schema }) : null;
export const databaseConfigured = Boolean(db);
