// Counts registry index requests made by the built server over stdio, with the
// cache off and on, against a local HTTP fixture. Run it with `npm run bench`.
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const componentCount = 500;
const rounds = 6;
const ttlSeconds = 5;
const serverFile = fileURLToPath(
  new URL("../dist/src/index.js", import.meta.url)
);
const tools = [
  ["list_components", {}],
  ["search_components", { query: "button" }],
  ["get_install_command", { name: "button" }],
];

async function run(ttl) {
  let gets = 0;
  let revision = "A";
  const http = createServer((request, response) => {
    if (request.url !== "/r/index.json") {
      response.writeHead(404).end();
      return;
    }
    gets++;
    const components = Array.from({ length: componentCount }, (_, i) => ({
      name: i === 0 ? "button" : `part-${i}`,
      description: i === 0 ? `revision ${revision}` : `Fixture part ${i}`,
    }));
    response.end(JSON.stringify({ components }));
  });
  http.listen(0, "127.0.0.1");
  await once(http, "listening");

  const client = new Client({ name: "index-cache-bench", version: "1.0.0" });
  const call = async ([name, args]) => {
    const result = await client.callTool({ name, arguments: args });
    assert.notEqual(result.isError, true);
    return result.content[0].text;
  };

  try {
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [serverFile],
        env: {
          FRAKMENT_REGISTRY: `http://127.0.0.1:${http.address().port}`,
          MCP_CACHE_TTL: String(ttl),
        },
        stderr: "ignore",
      })
    );

    const start = performance.now();
    for (let i = 0; i < rounds; i++) {
      for (const tool of tools) {
        await call(tool);
      }
    }
    const elapsedMs = Math.round(performance.now() - start);
    const indexGets = gets;

    // Change the registry: cache off must show it now, cache on after expiry.
    revision = "B";
    const next = (await call(tools[0])).includes("revision B");
    await sleep(ttl * 1_000);
    const afterTtl = (await call(tools[0])).includes("revision B");
    assert.equal(next, ttl === 0);
    assert.equal(afterTtl, true);

    return {
      MCP_CACHE_TTL: ttl,
      toolCalls: rounds * tools.length,
      indexGets,
      elapsedMs,
      newRevisionOnNextCall: next,
      newRevisionAfterTtl: afterTtl,
    };
  } finally {
    await client.close();
    http.close();
  }
}

console.table([await run(0), await run(ttlSeconds)]);
