import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { readConfig } from "../src/config.ts";
import { createPool } from "../src/db.ts";

const pool = createPool(readConfig().database);
try {
  const client = await pool.connect();
  try {
    await client.query("SELECT pg_advisory_lock(481702)");
    await client.query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())");
    const dir = fileURLToPath(new URL("../../../database/migrations/", import.meta.url));
    for (const name of (await readdir(dir)).filter(x => /^\d+.*\.sql$/.test(x)).sort()) {
      const sql = await readFile(dir + "/" + name, "utf8");
      const checksum = createHash("sha256").update(sql).digest("hex");
      const existing = await client.query("SELECT checksum FROM schema_migrations WHERE name=$1", [name]);
      if (existing.rows[0]) {
        if (existing.rows[0].checksum !== checksum) throw new Error("Applied migration was changed.");
        continue;
      }
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query("INSERT INTO schema_migrations(name,checksum) VALUES($1,$2)", [name, checksum]);
        await client.query("COMMIT");
        console.log("Applied " + name);
      } catch (error) { await client.query("ROLLBACK"); throw error; }
    }
    console.log("Database migrations are up to date.");
  } finally {
    await client.query("SELECT pg_advisory_unlock(481702)");
    client.release();
  }
} catch {
  console.error("Migration failed. Check database availability, credentials and migration checksums.");
  process.exitCode = 1;
} finally { await pool.end(); }
