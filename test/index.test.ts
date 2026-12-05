import { describe, expect, it } from "vitest";

import {
  getRegistryComponentPayload,
  getRegistryIndex,
  getScenario,
  toStructuredRegistryFile,
} from "../src/server.ts";

describe("MCP registry helpers", () => {
  it("preserves structured file metadata and escapes control characters", () => {
    expect(
      toStructuredRegistryFile({
        content: "before\u001bafter",
        encoding: "base64",
        path: "public/avatar.avif",
      })
    ).toEqual({
      content: "before\\u001bafter",
      encoding: "base64",
      path: "public/avatar.avif",
    });
  });

  it("returns a known composition", () => {
    expect(getScenario("chat")?.install).toBe("message");
  });

  it("rejects an unknown composition", () => {
    expect(getScenario("missing")).toBeUndefined();
  });

  it("normalizes registry payloads", () => {
    expect(
      getRegistryIndex({
        components: [{ description: "Button", name: "button" }],
      }).components
    ).toEqual([{ description: "Button", name: "button" }]);

    expect(
      getRegistryComponentPayload({
        files: [{ content: "export {};", path: "components/ui/button.tsx" }],
        name: "button",
      }).name
    ).toBe("button");
  });

  it.each([null, [], {}, { components: null }, { components: {} }])(
    "rejects a malformed registry index: %j",
    (value) => {
      expect(() => getRegistryIndex(value)).toThrow("Invalid registry index");
    }
  );

  it.each([
    { components: [null] },
    { components: [{ name: 1 }] },
    { components: [{ name: "button", description: null }] },
    { components: [{ name: "button" }, { name: "button" }] },
    { components: [{ name: "button", description: "x".repeat(1_001) }] },
    { components: Array.from({ length: 501 }, (_, index) => ({ name: `item-${index}` })) },
  ])("rejects malformed registry entries: %j", (value) => {
    expect(() => getRegistryIndex(value)).toThrow("Invalid registry index");
  });

  it.each([
    null,
    [],
    { name: "button", files: {} },
    { name: "button" },
    { name: "button", files: [{ path: "button.tsx" }] },
    { name: "button", files: [{ path: "button.tsx", encoding: "utf8" }] },
    { name: "button", files: [{ path: "../button.tsx", content: "export {};" }] },
    { name: "button", files: [{ path: "button\u001b.tsx", content: "export {};" }] },
    {
      name: "button",
      files: [{ path: "button.tsx", content: "x".repeat(256 * 1024 + 1) }],
    },
    { name: "button", dependencies: "react" },
    { name: "button", registryDependencies: [null] },
  ])("rejects a malformed component payload: %j", (value) => {
    expect(() => getRegistryComponentPayload(value)).toThrow(
      "Invalid registry component payload"
    );
  });
});
