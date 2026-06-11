import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { BrowserContext } from "playwright";
import type { Logger } from "pino";

export type SerializedStorageState = Awaited<
  ReturnType<BrowserContext["storageState"]>
>;

export interface StorageStatePersistence {
  load(): Promise<SerializedStorageState | undefined>;
  save(context: BrowserContext): Promise<void>;
}

function isStorageState(value: unknown): value is SerializedStorageState {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    Array.isArray(candidate["cookies"]) &&
    Array.isArray(candidate["origins"])
  );
}

function isFileNotFound(error: unknown): boolean {
  return (
    error instanceof Error &&
    "code" in error &&
    (error as NodeJS.ErrnoException).code === "ENOENT"
  );
}

export class StorageStateStore implements StorageStatePersistence {
  constructor(
    private readonly path: string,
    private readonly logger: Pick<Logger, "info" | "warn">,
  ) {}

  async load(): Promise<SerializedStorageState | undefined> {
    let content: string;

    try {
      content = await readFile(this.path, "utf8");
    } catch (error) {
      if (isFileNotFound(error)) {
        return undefined;
      }
      throw error;
    }

    try {
      const state: unknown = JSON.parse(content);
      if (!isStorageState(state)) {
        throw new Error("Storage state has an invalid structure");
      }
      return state;
    } catch (error) {
      this.logger.warn(
        { err: error, path: this.path },
        "Ignoring invalid browser storage state",
      );
      return undefined;
    }
  }

  async save(context: BrowserContext): Promise<void> {
    await mkdir(dirname(this.path), { recursive: true });

    const temporaryPath = `${this.path}.${process.pid}.${randomUUID()}.tmp`;
    const state = await context.storageState({ indexedDB: true });

    try {
      await writeFile(temporaryPath, JSON.stringify(state, null, 2), {
        encoding: "utf8",
        mode: 0o600,
      });
      await rename(temporaryPath, this.path);
    } finally {
      await rm(temporaryPath, { force: true }).catch(() => undefined);
    }

    this.logger.info({ path: this.path }, "Browser storage state saved");
  }
}
