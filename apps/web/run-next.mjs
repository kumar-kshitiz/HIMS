import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
// Load .env without --env-file in execArgv; Next's dev worker forwards execArgv to NODE_OPTIONS.
try {
  loadEnvFile(fileURLToPath(new URL("../../.env", import.meta.url)));
} catch (error) {
  // Compose injects environment variables; secrets are never copied into the image.
  if (error.code !== "ENOENT") throw error;
}
await import("next/dist/bin/next");
