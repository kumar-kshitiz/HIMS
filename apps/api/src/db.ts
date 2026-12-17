import pg from "pg";
import type { PoolConfig } from "pg";
export function createPool(database: PoolConfig) {
  return new pg.Pool({ ...database, max: 10, connectionTimeoutMillis: 5000, idleTimeoutMillis: 30000 });
}
