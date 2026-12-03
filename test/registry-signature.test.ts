import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";

const registryUrl = "https://registry.test/r/index.json";
const manifestUrl =
  "https://github.com/frakment/ui/releases/download/registry/manifest.json";
const signatureUrl =
  "https://github.com/frakment/ui/releases/download/registry/manifest.sigstore.json";
const signerIdentity =
  "^https://github\\.com/frakment/ui/\\.github/workflows/registry-sign\\.yml@refs/heads/main$";
const indexRaw = JSON.stringify({ components: [{ name: "button" }] });
const manifestRaw = JSON.stringify(
  {
    files: {
      "index.json": `sha256:${createHash("sha256").update(indexRaw).digest("hex")}`,
    },
    version: 1,
  },
  null,
  2
);
const signature = { verificationMaterial: {}, content: {} };

vi.mock("sigstore", () => ({
  verify: vi.fn().mockResolvedValue(undefined),
}));

describe("signed registry responses", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it("verifies the signed manifest and checks the response digest", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        const body =
          url === manifestUrl
            ? manifestRaw
            : url === signatureUrl
              ? JSON.stringify(signature)
              : indexRaw;
        return new Response(body, {
          headers: { "Content-Type": "application/json" },
        });
      })
    );

    const { fetchSignedRegistryJson } = await import(
      "../src/registry-signature.ts"
    );
    const sigstore = await import("sigstore");

    await expect(fetchSignedRegistryJson(registryUrl)).resolves.toEqual({
      components: [{ name: "button" }],
    });
    expect(sigstore.verify).toHaveBeenCalledWith(
      signature,
      Buffer.from(manifestRaw),
      {
        certificateIdentityURI: signerIdentity,
        certificateIssuer: "https://token.actions.githubusercontent.com",
      }
    );
  });

  it("rejects a registry response with a digest not in the signed manifest", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        const body =
          url === manifestUrl
            ? manifestRaw
            : url === signatureUrl
              ? JSON.stringify(signature)
              : JSON.stringify({ components: [{ name: "tampered" }] });
        return new Response(body);
      })
    );

    const { fetchSignedRegistryJson } = await import(
      "../src/registry-signature.ts"
    );

    await expect(fetchSignedRegistryJson(registryUrl)).rejects.toThrow(
      "does not match the signed manifest"
    );
  });
});
