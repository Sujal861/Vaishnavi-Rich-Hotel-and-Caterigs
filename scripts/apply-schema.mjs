/**
 * Applies db/schema.sql to the Neon database in DATABASE_URL.
 * Usage: node scripts/apply-schema.mjs (reads .env.local if DATABASE_URL is not set)
 * Safe to run again after updates.
 */
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { Client } from "@neondatabase/serverless";

if (!process.env.DATABASE_URL && existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)\s*=\s*"?([^"]*)"?\s*$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2];
  }
}

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}

const schema = readFileSync(path.join(process.cwd(), "db", "schema.sql"), "utf8");
const client = new Client({ connectionString: url });
await client.connect();
try {
  await client.query(schema);
  console.log("Schema applied to Neon.");
} finally {
  await client.end();
}
