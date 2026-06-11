import "dotenv/config";
import { z } from "zod";

export type LogLevel =
  | "fatal"
  | "error"
  | "warn"
  | "info"
  | "debug"
  | "trace";

const optionalString = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.string().optional(),
);

const booleanFromEnv = (defaultValue: "true" | "false") =>
  z
    .enum(["true", "false"])
    .default(defaultValue)
    .transform((value) => value === "true");

const proxyServer = z
  .string()
  .url()
  .refine(
    (value) =>
      ["http:", "https:", "socks4:", "socks5:"].includes(
        new URL(value).protocol,
      ),
    "Unsupported proxy protocol",
  );

const configSchema = z
  .object({
    START_URL: z.string().url().default("https://example.com"),
    HEADLESS: booleanFromEnv("true"),
    BROWSER_TIMEOUT_MS: z.coerce.number().int().positive().default(30_000),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace"])
      .default("info"),
    LOG_PRETTY: booleanFromEnv("true"),
    LOG_BROWSER_CONSOLE: booleanFromEnv("false"),
    LOG_FILE: z.string().default("logs/browser-agent.log"),
    STORAGE_STATE_PATH: z.string().default("data/storage-state.json"),
    SAVE_STORAGE_ON_ERROR: booleanFromEnv("true"),
    PROXY_SERVER: z.preprocess(
      (value) => (value === "" ? undefined : value),
      proxyServer.optional(),
    ),
    PROXY_USERNAME: optionalString,
    PROXY_PASSWORD: optionalString,
    PROXY_BYPASS: optionalString,
  })
  .superRefine((value, context) => {
    const credentialsProvided = value.PROXY_USERNAME || value.PROXY_PASSWORD;
    if (credentialsProvided && !value.PROXY_SERVER) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "PROXY_SERVER is required when proxy credentials are set",
        path: ["PROXY_SERVER"],
      });
    }
    if (Boolean(value.PROXY_USERNAME) !== Boolean(value.PROXY_PASSWORD)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "PROXY_USERNAME and PROXY_PASSWORD must be provided together",
        path: ["PROXY_USERNAME"],
      });
    }
  });

export type AppConfig = {
  startUrl: string;
  headless: boolean;
  timeoutMs: number;
  logLevel: LogLevel;
  logPretty: boolean;
  logBrowserConsole: boolean;
  logFile: string;
  storageStatePath: string;
  saveStorageOnError: boolean;
  proxy?: {
    server: string;
    username?: string;
    password?: string;
    bypass?: string;
  };
};

export function loadConfig(
  environment: NodeJS.ProcessEnv = process.env,
): AppConfig {
  const parsed = configSchema.parse(environment);

  return {
    startUrl: parsed.START_URL,
    headless: parsed.HEADLESS,
    timeoutMs: parsed.BROWSER_TIMEOUT_MS,
    logLevel: parsed.LOG_LEVEL,
    logPretty: parsed.LOG_PRETTY,
    logBrowserConsole: parsed.LOG_BROWSER_CONSOLE,
    logFile: parsed.LOG_FILE,
    storageStatePath: parsed.STORAGE_STATE_PATH,
    saveStorageOnError: parsed.SAVE_STORAGE_ON_ERROR,
    ...(parsed.PROXY_SERVER
      ? {
          proxy: {
            server: parsed.PROXY_SERVER,
            ...(parsed.PROXY_USERNAME
              ? { username: parsed.PROXY_USERNAME }
              : {}),
            ...(parsed.PROXY_PASSWORD
              ? { password: parsed.PROXY_PASSWORD }
              : {}),
            ...(parsed.PROXY_BYPASS ? { bypass: parsed.PROXY_BYPASS } : {}),
          },
        }
      : {}),
  };
}
