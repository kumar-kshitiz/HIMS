import { createApp } from "./app.ts";
import { readConfig } from "./config.ts";
import { createPool } from "./db.ts";

try {
  const config = readConfig();
  const pool = createPool(config.database);
  pool.on("error", () => console.error("An idle database connection failed."));
  const server = createApp(pool, config).listen(config.port, config.host, () => console.log(`HIMS API listening at http://${config.host}:${config.port}`));
  function shutdown() {
    server.close(() => { void pool.end().then(() => process.exit(0)); });
    setTimeout(() => process.exit(1), 10000).unref();
  }
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
} catch {
  console.error("API startup failed. Check the root .env file and configuration.");
  process.exitCode = 1;
}
