# Browser Agent

A production-ready TypeScript foundation for reliable browser automation with Playwright.

Browser Agent turns Playwright from a low-level browser automation library into a reusable execution shell: you only write the useful scenario logic, while startup, proxy configuration, session persistence, error handling, structured logs, and graceful shutdown are handled for you.

## Features

- Open websites and automate actions with Playwright: clicks, form input, file uploads, navigation, screenshots, and data extraction.
- Run browsers in visible or headless mode.
- Connect through HTTP, HTTPS, SOCKS4, and SOCKS5 proxies.
- Use authenticated proxies with username and password.
- Persist cookies, localStorage, and IndexedDB.
- Restore an authenticated session on the next run.
- Continue saving browser state even when the scenario fails.
- Write structured logs to the console and a file.
- Mask passwords, cookies, and authorization data in logs.
- Validate settings before launch and fail with clear errors.
- Gracefully close the browser on errors, Ctrl+C, and process shutdown.

## Why it helps

The main advantage is that you do not need to rebuild the infrastructure around Playwright for every automation script.

For example, when automating a personal dashboard, you can sign in once. The agent stores the browser session, and future runs can continue working without entering the login and password again.

You can use it for:

- automatic form filling;
- working with personal accounts and dashboards;
- collecting data from pages;
- website checks and smoke tests;
- scheduled document and report downloads;
- content publishing;
- repetitive administrative operations;
- running multiple accounts through different proxies and storage-state files.

## Architecture

- `config.ts` — environment configuration validation and typing.
- `logger.ts` — structured logging and secret masking.
- `storage-state-store.ts` — validated atomic browser-state storage.
- `browser-agent.ts` — browser lifecycle and scenario execution.
- `index.ts` — example entry point with graceful shutdown handling.

## Requirements

- Node.js 20 or newer.

## Installation

```bash
npm install
npm run install:browsers
cp .env.example .env
```

On Windows PowerShell, use:

```powershell
Copy-Item .env.example .env
```

## Run

```bash
npm run dev
```

After building:

```bash
npm run build
npm start
```

Checks:

```bash
npm run typecheck
npm test
npm run check
```

## Configuration with `.env`

You can configure the agent without changing code:

```env
START_URL=https://example.com
HEADLESS=true
BROWSER_TIMEOUT_MS=30000

PROXY_SERVER=http://127.0.0.1:8080
PROXY_USERNAME=user
PROXY_PASSWORD=secret

STORAGE_STATE_PATH=data/account-1.json
LOG_LEVEL=info
```

Main options:

- `START_URL` — initial page.
- `HEADLESS` — run without a visible browser window.
- `BROWSER_TIMEOUT_MS` — action and navigation timeout.
- `LOG_LEVEL` — logging level.
- `LOG_PRETTY` — human-readable console output.
- `LOG_BROWSER_CONSOLE` — browser console logging, disabled by default.
- `LOG_FILE` — JSON log file path.
- `STORAGE_STATE_PATH` — cookies and browser-storage file path.
- `SAVE_STORAGE_ON_ERROR` — save state even after a scenario error.
- `PROXY_SERVER` — HTTP/SOCKS proxy URL.
- `PROXY_USERNAME`, `PROXY_PASSWORD` — proxy authentication.
- `PROXY_BYPASS` — domains that should bypass the proxy.

Use a different `STORAGE_STATE_PATH` for each account.

Storage state is written atomically and loaded on the next run. Invalid JSON is ignored with a warning and does not block startup.

Logs and browser state files are excluded from Git. HTTP, HTTPS, SOCKS4, and SOCKS5 proxy URLs are supported. Proxy username and password must be provided together. Passwords, authorization values, and cookies are masked in structured logs.

## Add your own scenario

Pass your automation logic to `agent.run`:

```ts
await agent.run(async (page) => {
  await page.goto("https://example.com");

  await page.getByLabel("Email").fill("user@example.com");
  await page.getByLabel("Password").fill("password");
  await page.getByRole("button", { name: "Sign in" }).click();

  await page.waitForURL("**/dashboard");
});
```

After the scenario finishes, the agent automatically saves the browser state and closes the browser.

## Production notes

- Set `LOG_PRETTY=false`.
- Treat storage-state files as secrets.
- Configure external log rotation for file logs.
- Run `npm run check` in CI.
- Use a separate browser state for each account or parallel worker process.
