import { BrowserAgent } from "./browser-agent.js";
import { loadConfig } from "./config.js";
import { createLogger } from "./logger.js";

let shutdownRequested = false;

async function main(): Promise<void> {
  const config = loadConfig();
  const logger = createLogger(config);
  const agent = new BrowserAgent(config, logger);
  const shutdown = (signal: NodeJS.Signals): void => {
    if (shutdownRequested) {
      return;
    }

    shutdownRequested = true;
    process.exitCode = signal === "SIGINT" ? 130 : 143;
    logger.warn({ signal }, "Shutdown requested");

    void agent.close().catch((error: unknown) => {
      logger.error({ err: error }, "Failed to close browser during shutdown");
    });
  };

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);

  try {
    await agent.run(async (page) => {
      logger.info({ url: config.startUrl }, "Navigating");
      await page.goto(config.startUrl, { waitUntil: "domcontentloaded" });

      logger.info(
        { title: await page.title(), url: page.url() },
        "Page loaded",
      );
    });
  } finally {
    process.off("SIGINT", shutdown);
    process.off("SIGTERM", shutdown);
  }
}

main().catch((error: unknown) => {
  if (!shutdownRequested) {
    console.error(error);
    process.exitCode = 1;
  }
});
