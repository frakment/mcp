import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createRegistryIndexCache,
  registryIndexTtlMs,
} from "../src/registry-index-cache.ts";

const revisionA = { components: [{ name: "button", description: "A" }] };
const revisionB = { components: [{ name: "button", description: "B" }] };

describe("registryIndexTtlMs", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    [undefined, 0],
    ["", 0],
    ["0", 0],
    ["1", 1_000],
    ["300", 300_000],
  ])("reads %j as %d ms without a warning", (value, expected) => {
    const warn = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(registryIndexTtlMs(value)).toBe(expected);
    expect(warn).not.toHaveBeenCalled();
  });

  it.each(["-1", "1.5", "1e3", "60s", " 60", "true", "9".repeat(20)])(
    "disables caching and warns for %j",
    (value) => {
      const warn = vi.spyOn(console, "error").mockImplementation(() => {});
      expect(registryIndexTtlMs(value)).toBe(0);
      expect(warn).toHaveBeenCalledTimes(1);
    }
  );
});

describe("createRegistryIndexCache", () => {
  it("loads on every call when the TTL is 0", async () => {
    const load = vi
      .fn()
      .mockResolvedValueOnce(revisionA)
      .mockResolvedValueOnce(revisionB);
    const cache = createRegistryIndexCache(load, 0, () => 0);

    await expect(cache.get()).resolves.toBe(revisionA);
    await expect(cache.get()).resolves.toBe(revisionB);
    expect(cache.stats()).toEqual({ hits: 0, loads: 2 });
  });

  it("serves hits until the exact expiry, then loads again", async () => {
    let now = 100;
    const load = vi
      .fn()
      .mockResolvedValueOnce(revisionA)
      .mockResolvedValueOnce(revisionB);
    const cache = createRegistryIndexCache(load, 10, () => now);

    await expect(cache.get()).resolves.toBe(revisionA);
    now = 109;
    await expect(cache.get()).resolves.toBe(revisionA);
    expect(cache.stats()).toEqual({ hits: 1, loads: 1 });
    now = 110;
    await expect(cache.get()).resolves.toBe(revisionB);
    expect(cache.stats()).toEqual({ hits: 1, loads: 2 });
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("shares one load between simultaneous calls", async () => {
    const load = vi.fn(async () => revisionA);
    const cache = createRegistryIndexCache(load, 10, () => 0);

    await expect(Promise.all([cache.get(), cache.get()])).resolves.toEqual([
      revisionA,
      revisionA,
    ]);
    expect(cache.stats()).toEqual({ hits: 1, loads: 1 });
  });

  it("neither serves an expired index nor remembers a failed load", async () => {
    let now = 0;
    const load = vi
      .fn()
      .mockResolvedValueOnce(revisionA)
      .mockRejectedValueOnce(new Error("refresh failed"))
      .mockResolvedValueOnce(revisionB);
    const cache = createRegistryIndexCache(load, 10, () => now);

    await expect(cache.get()).resolves.toBe(revisionA);
    now = 10;
    await expect(cache.get()).rejects.toThrow("refresh failed");
    await expect(cache.get()).resolves.toBe(revisionB);
    expect(cache.stats()).toEqual({ hits: 0, loads: 3 });
  });
});
