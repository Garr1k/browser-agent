import {
  chromium,
  type Browser,
  type BrowserContext,
  type LaunchOptions,
  type Page,
} from "playwright";
import type { Logger } from "pino";
import type { AppConfig } from "./config.js";
import {
  StorageStateStore,
  type SerializedStorageState,
  type StorageStatePersistence,
} from "./storage-state-store.js";

export type AgentTask<T = void> = (page: Page) => Promise<T>;

export type BrowserLauncher = {
  launch(options: LaunchOptions): Promise<Browser>;
};

export class BrowserAgent {
  private browser: Browser | undefined;
  private context: BrowserContext | undefined;
  private readonly storageStateStore: StorageStatePersistence;

  constructor(
    private readonly config: AppConfig,
    private readonly logger: Logger,
    private readonly launcher: BrowserLauncher = chromium,
    storageStateStore?: StorageStatePersistence,
  ) {
    this.storageStateStore =
      storageStateStore ??
      new StorageStateStore(config.storageStatePath, logger);
  }

  async start(): Promise<Page> {
    if (this.browser || this.context) {
      throw new Error("Browser agent is already started");
    }

    const storageState: SerializedStorageState | undefined =
      await this.storageStateStore.load();
    this.logger.info(
      {
        headless: this.config.headless,
        proxyEnabled: Boolean(this.config.proxy),
        storageStateLoaded: Boolean(storageState),
      },
      "Starting browser",
    );

    this.browser = await this.launcher.launch({
      headless: this.config.headless,
      ...(this.config.proxy ? { proxy: this.config.proxy } : {}),
    });

    this.context = await this.browser.newContext({
      ...(storageState ? { storageState } : {}),
    });
    this.context.setDefaultTimeout(this.config.timeoutMs);
    this.context.setDefaultNavigationTimeout(this.config.timeoutMs);

    const page = await this.context.newPage();
    if (this.config.logBrowserConsole) {
      page.on("console", (message) => {
        this.logger.debug(
          { type: message.type(), text: message.text() },
          "Browser console",
        );
      });
    }
    page.on("pageerror", (error) => {
      this.logger.warn({ err: error }, "Uncaught page error");
    });
    page.on("crash", () => {
      this.logger.error({ url: page.url() }, "Page crashed");
    });

    return page;
  }

  async run<T>(task: AgentTask<T>): Promise<T> {
    const errors: unknown[] = [];
    let result!: T;

    try {
      const page = await this.start();
      result = await task(page);
    } catch (error) {
      errors.push(error);
      this.logger.error({ err: error }, "Agent task failed");
    } finally {
      if (
        this.context &&
        (errors.length === 0 || this.config.saveStorageOnError)
      ) {
        try {
          await this.saveStorageState();
        } catch (error) {
          errors.push(error);
          this.logger.error({ err: error }, "Failed to save browser state");
        }
      }

      try {
        await this.close();
      } catch (error) {
        errors.push(error);
        this.logger.error({ err: error }, "Failed to close browser");
      }
    }

    if (errors.length === 1) {
      throw errors[0];
    }
    if (errors.length > 1) {
      throw new AggregateError(errors, "Browser agent failed");
    }

    return result;
  }

  async saveStorageState(): Promise<void> {
    if (!this.context) {
      throw new Error("Browser agent is not started");
    }

    await this.storageStateStore.save(this.context);
  }

  async close(): Promise<void> {
    const browser = this.browser;
    this.context = undefined;
    this.browser = undefined;

    if (browser) {
      await browser.close();
      this.logger.info("Browser closed");
    }
  }

}
