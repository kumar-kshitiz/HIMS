import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  POSTGRES_PASSWORD: z.string().min(1).max(256).refine(v => !v.startsWith("CHANGE_ME"), "Set POSTGRES_PASSWORD in .env."),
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
  const parsed = schema.safeParse(env);
  if (!parsed.success) throw new Error("Invalid configuration. Check POSTGRES_PASSWORD, database settings, APP_ORIGIN and API settings.");
  const values = parsed.data;
  const origin = new URL(values.APP_ORIGIN);
  if (origin.origin !== values.APP_ORIGIN || !["http:", "https:"].includes(origin.protocol)) {
    throw new Error("APP_ORIGIN must be an HTTP(S) origin without a path or trailing slash.");
  }
  if (values.NODE_ENV === "production" && origin.protocol !== "https:") {
    throw new Error("Production requires an HTTPS APP_ORIGIN.");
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
