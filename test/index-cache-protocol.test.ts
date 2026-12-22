import { createHash } from "node:crypto";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const customRegistry = "https://registry.test";
const officialRegistry = "https://www.arrafi.dev/frakment";
const signedArtifactsRoot =
  "https://github.com/frakment/ui/releases/latest/download";

const indexBody = (revision: string) =>
  JSON.stringify({
    components: [{ name: "button", description: `revision ${revision}` }],
  });
const manifestFor = (body: string) =>
  JSON.stringify({
    version: 1,
    files: {
      "index.json": `sha256:${createHash("sha256").update(body).digest("hex")}`,
    },
  });

describe("index cache over MCP", () => {
  const responses = new Map<string, string>();
  const fetchMock = vi.fn<typeof fetch>();
  const verify = vi.fn();
  let now = 0;
  let clientTransport: InMemoryTransport | undefined;

  beforeEach(() => {
    now = 0;
    responses.clear();
    verify.mockReset().mockResolvedValue(undefined);
    fetchMock.mockReset().mockImplementation(async (input) => {
      const url = input instanceof Request ? input.url : String(input);
      const body = responses.get(url);
      if (body === undefined) {
        throw new Error(`Unexpected URL: ${url}`);
      }
      return new Response(body);
    });
    vi.resetModules();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(performance, "now").mockImplementation(() => now);
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.doMock("sigstore", () => ({ verify }));
  });

  afterEach(async () => {
    try {
      await clientTransport?.close();
    } finally {
      clientTransport = undefined;
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
      vi.doUnmock("@modelcontextprotocol/sdk/server/stdio.js");
      vi.doUnmock("sigstore");
      vi.resetModules();
    }
  });

  async function connect(registry: string, ttl: string | undefined) {
    vi.stubEnv("FRAKMENT_REGISTRY", registry);
    vi.stubEnv("MCP_CACHE_TTL", ttl);
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
    clientTransport = clientSide;
    vi.doMock("@modelcontextprotocol/sdk/server/stdio.js", () => ({
      StdioServerTransport: vi.fn(function () {
        return serverSide;
      }),
    }));
    await import("../src/index.ts");
    const client = new Client({ name: "index-cache-test", version: "1.0.0" });
    await client.connect(clientSide);
    return async (name: string, args: Record<string, unknown> = {}) => {
      const result = await client.callTool({ name, arguments: args });
      return (result.content as { text: string }[])[0].text;
    };
  }

  const indexGets = (registry: string) =>
    fetchMock.mock.calls.filter(([url]) => url === `${registry}/r/index.json`)
      .length;

  it.each([undefined, "0"])(
    "shows a new revision on the next call when MCP_CACHE_TTL is %j",
    async (ttl) => {
      const index = `${customRegistry}/r/index.json`;
      responses.set(index, indexBody("A"));
      const call = await connect(customRegistry, ttl);

      expect(await call("list_components")).toContain("revision A");
      responses.set(index, indexBody("B"));
      expect(await call("list_components")).toContain("revision B");
      expect(indexGets(customRegistry)).toBe(2);
    }
  );

  it("skips the GET on a hit and fetches the new revision after expiry", async () => {
    const index = `${customRegistry}/r/index.json`;
    responses.set(index, indexBody("A"));
    responses.set(
      `${customRegistry}/r/button.json`,
      JSON.stringify({ name: "button", files: [] })
    );
    const call = await connect(customRegistry, "60");

    expect(await call("list_components")).toContain("revision A");
    responses.set(index, indexBody("B"));
    expect(await call("search_components", { query: "button" })).toContain(
      "revision A"
    );
    await call("get_install_command", { name: "button" });
    await call("fetch_components", { names: ["button"] });
    await call("component_dependencies", { name: "button" });
    expect(indexGets(customRegistry)).toBe(1);

    now = 60_000;
    expect(await call("list_components")).toContain("revision B");
    expect(indexGets(customRegistry)).toBe(2);
  });

  it("keeps the health tools on a fresh index", async () => {
    responses.set(`${customRegistry}/r/index.json`, indexBody("A"));
    responses.set(
      `${customRegistry}/r/button.json`,
      JSON.stringify({ name: "button", files: [] })
    );
    const call = await connect(customRegistry, "60");

    await call("list_components");
    expect(await call("health_check")).toContain("Registry health: healthy");
    expect(await call("component_health", { name: "button" })).toContain(
      "Component health: healthy"
    );
    expect(indexGets(customRegistry)).toBe(3);
  });

  it("caches an official index only after it matches the signed manifest", async () => {
    const index = `${officialRegistry}/r/index.json`;
    responses.set(`${signedArtifactsRoot}/manifest.json`, manifestFor(indexBody("A")));
    responses.set(`${signedArtifactsRoot}/manifest.sigstore.json`, "{}");
    responses.set(index, indexBody("tampered"));
    const call = await connect(officialRegistry, "60");

    await expect(call("list_components")).rejects.toThrow(
      "Registry response does not match the signed manifest"
    );
    responses.set(index, indexBody("A"));
    expect(await call("list_components")).toContain("revision A");
    expect(await call("list_components")).toContain("revision A");
    expect(verify).toHaveBeenCalledTimes(1);
    expect(indexGets(officialRegistry)).toBe(2);
  });

  it("caches nothing when the manifest signature is rejected", async () => {
    responses.set(`${signedArtifactsRoot}/manifest.json`, manifestFor(indexBody("A")));
    responses.set(`${signedArtifactsRoot}/manifest.sigstore.json`, "{}");
    responses.set(`${officialRegistry}/r/index.json`, indexBody("A"));
    verify.mockRejectedValue(new Error("signature rejected"));
    const call = await connect(officialRegistry, "60");

    await expect(call("list_components")).rejects.toThrow("signature rejected");
    await expect(call("list_components")).rejects.toThrow("signature rejected");
    expect(verify).toHaveBeenCalledTimes(2);
  });
});
