import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import pino, { type Logger } from "pino";
import type { AppConfig } from "./config.js";

export function createLogger(config: AppConfig): Logger {
  mkdirSync(dirname(config.logFile), { recursive: true });

  const fileTarget = {
    target: "pino/file",
    level: config.logLevel,
    options: { destination: config.logFile, mkdir: true },
  };
  const consoleTarget = config.logPretty
    ? {
        target: "pino-pretty",
        level: config.logLevel,
        options: {
          colorize: true,
          translateTime: "SYS:standard",
          ignore: "pid,hostname",
        },
      }
    : {
        target: "pino/file",
        level: config.logLevel,
        options: { destination: 1 },
      };
  const targets: pino.TransportMultiOptions["targets"] = [
    fileTarget,
    consoleTarget,
  ];

  return pino(
    {
      level: config.logLevel,
      base: { service: "browser-agent" },
      redact: {
        paths: [
          "password",
          "*.password",
          "authorization",
          "*.authorization",
          "cookie",
          "*.cookie",
        ],
        censor: "[REDACTED]",
      },
    },
    pino.transport({ targets }),
  );
}
