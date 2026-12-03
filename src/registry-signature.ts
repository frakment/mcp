import { createHash } from "node:crypto";
import type { Bundle } from "sigstore";

import {
  fetchRegistryJson,
  fetchRegistryJsonWithRaw,
} from "./fetch-registry-json.ts";

const manifestUrl =
  "https://github.com/frakment/ui/releases/download/registry/manifest.json";
const signatureUrl =
  "https://github.com/frakment/ui/releases/download/registry/manifest.sigstore.json";
const signerIdentity =
  "^https://github\\.com/frakment/ui/\\.github/workflows/registry-sign\\.yml@refs/heads/main$";
const sigstoreIssuer = "https://token.actions.githubusercontent.com";
const manifestCacheDurationMs = 60_000;

interface RegistryManifest {
  files: Record<string, string>;
  version: 1;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

let manifestPromise: Promise<RegistryManifest> | undefined;
let manifestExpiresAt = 0;

async function getSignedManifest(): Promise<RegistryManifest> {
  const [manifestResponse, signature] = await Promise.all([
    fetchRegistryJsonWithRaw<unknown>(manifestUrl),
    fetchRegistryJson<Bundle>(signatureUrl),
  ]);
  const sigstore = await import("sigstore");
  await sigstore.verify(signature, Buffer.from(manifestResponse.raw), {
    certificateIdentityURI: signerIdentity,
    certificateIssuer: sigstoreIssuer,
  });

  const manifest: unknown = manifestResponse.value;
  if (
    !isRecord(manifest) ||
    manifest.version !== 1 ||
    !isRecord(manifest.files)
  ) {
    throw new Error("Signed registry manifest has an invalid format");
  }

  const files: Record<string, string> = {};
  for (const [name, digest] of Object.entries(manifest.files)) {
    if (
      !/^(?:index|[a-z0-9]+(?:-[a-z0-9]+)*)\.json$/u.test(name) ||
      typeof digest !== "string" ||
      !/^sha256:[a-f0-9]{64}$/u.test(digest)
    ) {
      throw new Error("Signed registry manifest has an invalid file entry");
    }
    files[name] = digest;
  }

  return { files, version: 1 };
}

export async function fetchSignedRegistryJson<T>(url: string): Promise<T> {
  if (!manifestPromise || Date.now() >= manifestExpiresAt) {
    const request = getSignedManifest();
    manifestPromise = request;
    manifestExpiresAt = Date.now() + manifestCacheDurationMs;
    void request.catch(() => {
      if (manifestPromise === request) {
        manifestPromise = undefined;
      }
    });
  }
  const [manifest, response] = await Promise.all([
    manifestPromise,
    fetchRegistryJsonWithRaw<T>(url),
  ]);
  const fileName = new URL(url).pathname.split("/").pop();
  const expectedDigest = fileName ? manifest.files[fileName] : undefined;
  const actualDigest = `sha256:${createHash("sha256")
    .update(response.raw, "utf8")
    .digest("hex")}`;
  if (!expectedDigest || expectedDigest !== actualDigest) {
    throw new Error("Registry response does not match the signed manifest");
  }

  return response.value;
}
