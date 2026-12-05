import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchRegistryJson } from "../src/fetch-registry-json.ts";

describe("fetchRegistryJson", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("parses a successful JSON response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>().mockResolvedValue(
        new Response(JSON.stringify({ ok: true }))
      )
    );

    await expect(
      fetchRegistryJson("https://registry.test/index.json")
    ).resolves.toEqual({ ok: true });
  });

  it("rejects a response that exceeds the streamed byte limit", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>().mockResolvedValue(
        new Response(new Uint8Array(10 * 1024 * 1024 + 1), {
          headers: { "content-length": "1" },
        })
      )
    );

    await expect(
      fetchRegistryJson("https://registry.test/index.json")
    ).rejects.toThrow("exceeds 10 MiB");
  });

  it("supports smaller per-request response limits", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>().mockResolvedValue(
        new Response(new Uint8Array(1_025), {
          headers: { "content-length": "1" },
        })
      )
    );

    await expect(
      fetchRegistryJson("https://registry.test/index.json", 1_024)
    ).rejects.toThrow("exceeds");
  });

  it("aborts requests that exceed the timeout", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn<typeof fetch>(
      (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener(
            "abort",
            () => reject(new DOMException("Aborted", "AbortError")),
            { once: true }
          );
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    const request = fetchRegistryJson("https://registry.test/index.json");
    const rejection = expect(request).rejects.toThrow(
      "Registry request timed out after 10 seconds"
    );
    await vi.advanceTimersByTimeAsync(10_000);

    await rejection;
    expect(fetchMock.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  });
});
