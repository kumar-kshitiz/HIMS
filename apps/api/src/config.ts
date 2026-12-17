import { z } from "zod";

export class ConfigError extends Error {}

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  POSTGRES_PASSWORD: z.string().min(1).max(256).refine(v => !v.startsWith("CHANGE_ME"), "Set POSTGRES_PASSWORD in environment variables."),
  DB_HOST: z.string().min(1).default("127.0.0.1"),
  DB_PORT: z.coerce.number().int().min(1).max(65535).default(5432),
  DB_NAME: z.string().min(1).default("hims"),
  DB_USER: z.string().min(1).default("hims"),
  API_HOST: z.enum(["127.0.0.1", "0.0.0.0"]).default("127.0.0.1"),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  APP_ORIGIN: z.url().default("http://localhost:3000"),
  SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(24).default(8),
});
export function readConfig(env: NodeJS.ProcessEnv = process.env) {
  const parsed = schema.safeParse({
    ...env,
    API_PORT: env.API_PORT ?? env.PORT,
    API_HOST: env.API_HOST ?? (env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1"),
    APP_ORIGIN: env.APP_ORIGIN?.trim().replace(/\/+$/, ""),
  });
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map(issue => String(issue.path[0])))];
    throw new ConfigError("Missing or invalid environment variables: " + fields.join(", ") + ". Check the API service Variables; values are not logged.");
  }
  const values = parsed.data;
  const origin = new URL(values.APP_ORIGIN);
  if (origin.origin !== values.APP_ORIGIN || !["http:", "https:"].includes(origin.protocol)) {
    throw new ConfigError("APP_ORIGIN must be an HTTP(S) origin without a path or trailing slash.");
  }
  if (values.NODE_ENV === "production" && origin.protocol !== "https:") {
    throw new ConfigError("Production requires APP_ORIGIN to be your frontend HTTPS URL (for example https://your-web.up.railway.app).");
  }
  return {
    database: {
      host: values.DB_HOST, port: values.DB_PORT,
      database: values.DB_NAME, user: values.DB_USER,
      password: values.POSTGRES_PASSWORD,
    },
    port: values.API_PORT,
    host: values.API_HOST,
    appOrigin: values.APP_ORIGIN,
    secureCookie: values.NODE_ENV === "production",
    sessionHours: values.SESSION_TTL_HOURS,
  };
}
export type Config = ReturnType<typeof readConfig>;
