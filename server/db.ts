import "dotenv/config";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import * as schema from "@/shared/schema/index";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required");
}

const pool = mysql.createPool({
  uri: process.env.DATABASE_URL,
  connectionLimit: 10,
});

// "planetscale" builds relational queries (`with: {...}`) with correlated subqueries instead of
// LATERAL joins. MariaDB (Hostinger web/cloud hosting) has no LATERAL; MySQL 8 runs both forms.
export const db = drizzle(pool, {
  schema,
  mode: "planetscale",
});

export type Database = typeof db;
