import type { Browser, BrowserContext, Page } from "playwright";
import type { Logger } from "pino";
import { describe, expect, it, vi } from "vitest";
import {
  BrowserAgent,
  type BrowserLauncher,
} from "../src/browser-agent.js";
import type { AppConfig } from "../src/config.js";
import type { StorageStatePersistence } from "../src/storage-state-store.js";

const config: AppConfig = {
  startUrl: "https://example.com",
  headless: true,
  timeoutMs: 30_000,
  logLevel: "info",
  logPretty: false,
  logBrowserConsole: false,
  logFile: "logs/test.log",
  storageStatePath: "data/test-state.json",
  saveStorageOnError: true,
};

describe("BrowserAgent", () => {
  it("saves state and closes the browser when a task fails", async () => {
    const page = { on: vi.fn(), url: vi.fn() } as unknown as Page;
    const context = {
      setDefaultTimeout: vi.fn(),
      setDefaultNavigationTimeout: vi.fn(),
      newPage: vi.fn().mockResolvedValue(page),
    } as unknown as BrowserContext;
    const close = vi.fn().mockResolvedValue(undefined);
    const browser = {
      newContext: vi.fn().mockResolvedValue(context),
      close,
    } as unknown as Browser;
    const launcher: BrowserLauncher = {
      launch: vi.fn().mockResolvedValue(browser),
    };
    const storageStateStore: StorageStatePersistence = {
      load: vi.fn().mockResolvedValue(undefined),
      save: vi.fn().mockResolvedValue(undefined),
    };
    const logger = {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
      debug: vi.fn(),
    } as unknown as Logger;
    const agent = new BrowserAgent(
      config,
      logger,
      launcher,
      storageStateStore,
    );
    const taskError = new Error("task failed");

    await expect(
      agent.run(async () => {
        throw taskError;
      }),
    ).rejects.toBe(taskError);

    expect(storageStateStore.save).toHaveBeenCalledWith(context);
    expect(close).toHaveBeenCalledOnce();
  });
});
