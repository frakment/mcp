import { debuglog } from "node:util";

import type { RegistryIndex } from "./server.ts";

// Prints to stderr when NODE_DEBUG=frakment-mcp is set; silent otherwise.
const debug = debuglog("frakment-mcp");

/**
 * Reads MCP_CACHE_TTL as whole seconds. Unset, empty and "0" disable caching.
 * Anything else that is not a whole number also disables it, with a warning,
 * so a typo never makes the server serve older data than expected.
 */
export function registryIndexTtlMs(value: string | undefined): number {
  if (!value) {
    return 0;
  }
  const ttlMs = /^\d+$/u.test(value) ? Number(value) * 1_000 : Number.NaN;
  if (!Number.isSafeInteger(ttlMs)) {
    console.error(
      "Ignoring MCP_CACHE_TTL: expected a whole number of seconds. Index caching is disabled."
    );
    return 0;
  }
  return ttlMs;
}

/**
 * Keeps the last index that `load` returned for `ttlMs`. `load` owns fetching,
 * signature verification and validation, so an index that fails any of them
 * rejects and is never stored. An expired index is never served, even when the
 * refresh fails.
 */
export function createRegistryIndexCache(
  load: () => Promise<RegistryIndex>,
  ttlMs: number,
  now: () => number = () => performance.now()
) {
  let cached: { expiresAt: number; index: RegistryIndex } | undefined;
  let pending: Promise<RegistryIndex> | undefined;
  let hits = 0;
  let loads = 0;

  function count(result: "hit" | "load") {
    if (result === "hit") {
      hits++;
    } else {
      loads++;
    }
    debug("registry index %s (hits=%d loads=%d)", result, hits, loads);
  }

  return {
    async get(): Promise<RegistryIndex> {
      if (ttlMs <= 0) {
        count("load");
        return load();
      }
      if (cached && now() < cached.expiresAt) {
        count("hit");
        return cached.index;
      }
      if (pending) {
        // Another call is already refreshing; share it instead of fetching twice.
        count("hit");
        return pending;
      }
      count("load");
      pending = load()
        .then((index) => {
          cached = { expiresAt: now() + ttlMs, index };
          return index;
        })
        .finally(() => {
          pending = undefined;
        });
      return pending;
    },
    /** `loads` counts fetches started; `hits` counts calls that started none. */
    stats: () => ({ hits, loads }),
  };
}
