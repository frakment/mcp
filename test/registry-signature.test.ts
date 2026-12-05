import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { bundleFromJSON, type SerializedBundle } from "@sigstore/bundle";
import { TrustedRoot } from "@sigstore/protobuf-specs";
import {
  toSignedEntity,
  toTrustMaterial,
  Verifier,
  type VerificationPolicy,
} from "@sigstore/verify";

const registryUrl = "https://registry.test/r/index.json";
const manifestUrl =
  "https://github.com/frakment/ui/releases/latest/download/manifest.json";
const signatureUrl =
  "https://github.com/frakment/ui/releases/latest/download/manifest.sigstore.json";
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
// Frozen public release and Sigstore trust-root fixtures keep these checks offline.
const cryptographicManifestRaw = readFileSync(
  new URL("./fixtures/manifest.json", import.meta.url),
  "utf8"
).replace(/\r\n/g, "\n");
const cryptographicBundle = JSON.parse(
  readFileSync(
    new URL("./fixtures/manifest.sigstore.json", import.meta.url),
    "utf8"
  )
) as SerializedBundle;
const trustedRoot = TrustedRoot.fromJSON(
  JSON.parse(
    readFileSync(
      new URL("./fixtures/sigstore-trusted-root.json", import.meta.url),
      "utf8"
    )
  )
);
const identityPolicy: VerificationPolicy = {
  subjectAlternativeName:
    /^https:\/\/github\.com\/frakment\/ui\/\.github\/workflows\/registry-sign\.yml@refs\/heads\/main$/u,
  extensions: {
    issuer: "https://token.actions.githubusercontent.com",
  },
};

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

describe("real Sigstore registry signature fixtures", () => {
  it("verifies the official registry manifest with offline trust material", () => {
    const fetchMock = vi.fn<typeof fetch>(() => {
      throw new Error("Network access is disabled for this fixture test");
    });
    vi.stubGlobal("fetch", fetchMock);
    const verifier = new Verifier(toTrustMaterial(trustedRoot));
    const signedEntity = toSignedEntity(
      bundleFromJSON(cryptographicBundle),
      Buffer.from(cryptographicManifestRaw)
    );

    expect(() => verifier.verify(signedEntity, identityPolicy)).not.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects altered manifest bytes with the same signed bundle", () => {
    const fetchMock = vi.fn<typeof fetch>(() => {
      throw new Error("Network access is disabled for this fixture test");
    });
    vi.stubGlobal("fetch", fetchMock);
    const verifier = new Verifier(toTrustMaterial(trustedRoot));
    const signedEntity = toSignedEntity(
      bundleFromJSON(cryptographicBundle),
      Buffer.from(`${cryptographicManifestRaw}\n`)
    );

    expect(() => verifier.verify(signedEntity, identityPolicy)).toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a modified cryptographic signature", () => {
    const fetchMock = vi.fn<typeof fetch>(() => {
      throw new Error("Network access is disabled for this fixture test");
    });
    vi.stubGlobal("fetch", fetchMock);
    const verifier = new Verifier(toTrustMaterial(trustedRoot));
    const tamperedBundle = structuredClone(cryptographicBundle) as {
      messageSignature: { signature: string };
    };
    const bundleSignature = tamperedBundle.messageSignature.signature;
    tamperedBundle.messageSignature.signature = `${
      bundleSignature[0] === "A" ? "B" : "A"
    }${bundleSignature.slice(1)}`;
    const signedEntity = toSignedEntity(
      bundleFromJSON(tamperedBundle),
      Buffer.from(cryptographicManifestRaw)
    );

    expect(() => verifier.verify(signedEntity, identityPolicy)).toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
