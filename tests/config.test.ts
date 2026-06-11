import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";

describe("loadConfig", () => {
  it("loads defaults without a proxy", () => {
    const config = loadConfig({});

    expect(config.headless).toBe(true);
    expect(config.proxy).toBeUndefined();
    expect(config.storageStatePath).toBe("data/storage-state.json");
  });

  it("builds an authenticated proxy configuration", () => {
    const config = loadConfig({
      PROXY_SERVER: "http://127.0.0.1:8080",
      PROXY_USERNAME: "user",
      PROXY_PASSWORD: "secret",
      PROXY_BYPASS: "localhost",
    });

    expect(config.proxy).toEqual({
      server: "http://127.0.0.1:8080",
      username: "user",
      password: "secret",
      bypass: "localhost",
    });
  });

  it("rejects proxy credentials without a server", () => {
    expect(() => loadConfig({ PROXY_USERNAME: "user" })).toThrow(
      "PROXY_SERVER is required",
    );
  });

  it("rejects unsupported proxy protocols", () => {
    expect(() =>
      loadConfig({ PROXY_SERVER: "ftp://127.0.0.1:2121" }),
    ).toThrow("Unsupported proxy protocol");
  });

  it("rejects incomplete proxy credentials", () => {
    expect(() =>
      loadConfig({
        PROXY_SERVER: "http://127.0.0.1:8080",
        PROXY_USERNAME: "user",
      }),
    ).toThrow("PROXY_USERNAME and PROXY_PASSWORD must be provided together");
  });
});
