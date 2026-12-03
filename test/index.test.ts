import { describe, expect, it } from "vitest";

import {
  getRegistryComponentPayload,
  getRegistryIndex,
  getScenario,
  labelRegistryFile,
} from "../src/server.ts";

describe("MCP registry helpers", () => {
  it("formats base64 registry files with an encoding label", () => {
    expect(
      labelRegistryFile({
        content: "AAAA",
        encoding: "base64",
        path: "public/avatar.avif",
      })
    ).toBe("--- public/avatar.avif (encoding: base64) ---\nAAAA");
  });

  it("formats plain registry files without encoding metadata", () => {
    expect(
      labelRegistryFile({
        content: "export {};",
        path: "components/ui/example.tsx",
      })
    ).toBe("--- components/ui/example.tsx ---\nexport {};");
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
    { name: "button", dependencies: "react" },
    { name: "button", registryDependencies: [null] },
  ])("rejects a malformed component payload: %j", (value) => {
    expect(() => getRegistryComponentPayload(value)).toThrow(
      "Invalid registry component payload"
    );
  });
});
