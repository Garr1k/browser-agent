import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { BrowserContext } from "playwright";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StorageStateStore } from "../src/storage-state-store.js";

describe("StorageStateStore", () => {
  let directory: string;
  let statePath: string;
  const logger = {
    info: vi.fn(),
    warn: vi.fn(),
  };

  beforeEach(async () => {
    const testRoot = join(process.cwd(), "test-results");
    await mkdir(testRoot, { recursive: true });
    directory = await mkdtemp(join(testRoot, "storage-state-"));
    statePath = join(directory, "state.json");
    vi.clearAllMocks();
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it("loads a valid storage state", async () => {
    const state = { cookies: [], origins: [] };
    await writeFile(statePath, JSON.stringify(state), "utf8");

    const store = new StorageStateStore(statePath, logger);

    await expect(store.load()).resolves.toEqual(state);
  });

  it("ignores a corrupted storage state and logs a warning", async () => {
    await writeFile(statePath, "{invalid-json", "utf8");
    const store = new StorageStateStore(statePath, logger);

    await expect(store.load()).resolves.toBeUndefined();
    expect(logger.warn).toHaveBeenCalledOnce();
  });

  it("saves state with IndexedDB using an atomic replacement", async () => {
    const state = { cookies: [], origins: [] };
    const storageState = vi.fn().mockResolvedValue(state);
    const context = { storageState } as unknown as BrowserContext;
    const store = new StorageStateStore(statePath, logger);

    await store.save(context);

    expect(storageState).toHaveBeenCalledWith({ indexedDB: true });
    await expect(readFile(statePath, "utf8")).resolves.toBe(
      JSON.stringify(state, null, 2),
    );
  });
});
