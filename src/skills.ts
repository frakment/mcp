import { createHash } from "node:crypto";

import type { RegistryComponent } from "./server.ts";

export type SkillTrustTier = "Verified" | "Community" | "Experimental";

export interface SkillResource {
  content?: Buffer;
  digest: string;
  mimeType: string;
  path?: string;
  size: number;
  uri: string;
}

export interface SkillRecord {
  frontmatter: Record<string, unknown>;
  provenance: string;
  resources: SkillResource[];
  trustTier: SkillTrustTier;
  uri: string;
}

export interface SkillManifestEntry {
  frontmatter: Record<string, unknown>;
  resources: (SkillResource & { path: string })[];
  trustTier: SkillTrustTier;
  uri: string;
}

export interface SkillsManifest {
  skills: SkillManifestEntry[];
  version: 1;
}

const skillNamePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const componentSkillPrefix = "frakment-component-";
const digestPattern = /^sha256:[a-f0-9]{64}$/u;
const metadataPrefix = "dev.frakment.skills/";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isTrustTier(value: unknown): value is SkillTrustTier {
  return (
    value === "Verified" ||
    value === "Community" ||
    value === "Experimental"
  );
}

function isSafeRelativePath(value: string): boolean {
  return (
    !value.startsWith("/") &&
    !value.includes("\\") &&
    value.split("/").every(
      (segment) =>
        segment !== "." &&
        segment !== ".." &&
        /^[A-Za-z0-9._-]+$/u.test(segment)
    )
  );
}

export function getSkillsManifest(value: unknown): SkillsManifest {
  if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.skills)) {
    throw new Error("Invalid skills manifest");
  }

  const seenSkillUris = new Set<string>();
  const skills: SkillManifestEntry[] = [];

  for (const [skillIndex, rawSkill] of value.skills.entries()) {
    if (
      !isRecord(rawSkill) ||
      typeof rawSkill.uri !== "string" ||
      !isRecord(rawSkill.frontmatter) ||
      typeof rawSkill.frontmatter.name !== "string" ||
      typeof rawSkill.frontmatter.description !== "string" ||
      !rawSkill.frontmatter.description.trim() ||
      !Array.isArray(rawSkill.resources) ||
      !isTrustTier(rawSkill.trustTier)
    ) {
      throw new Error(`Invalid skills manifest entry at index ${skillIndex}`);
    }

    const name = rawSkill.frontmatter.name;
    const expectedUri = `skill://frakment/${name}/SKILL.md`;
    if (
      !skillNamePattern.test(name) ||
      name.length > 64 ||
      rawSkill.uri !== expectedUri ||
      seenSkillUris.has(rawSkill.uri)
    ) {
      throw new Error(`Invalid skill URI at index ${skillIndex}`);
    }

    if (rawSkill.resources.length === 0 || rawSkill.resources.length > 512) {
      throw new Error(`Invalid resources for skill "${name}"`);
    }

    const seenResourceUris = new Set<string>();
    let totalSize = 0;
    const resources: SkillManifestEntry["resources"] = [];
    for (const [resourceIndex, rawResource] of rawSkill.resources.entries()) {
      if (
        !isRecord(rawResource) ||
        typeof rawResource.uri !== "string" ||
        typeof rawResource.digest !== "string" ||
        !digestPattern.test(rawResource.digest) ||
        typeof rawResource.size !== "number" ||
        !Number.isInteger(rawResource.size) ||
        rawResource.size < 0 ||
        typeof rawResource.mimeType !== "string" ||
        typeof rawResource.path !== "string" ||
        !isSafeRelativePath(rawResource.path)
      ) {
        throw new Error(
          `Invalid resource at ${skillIndex}:${resourceIndex} in skills manifest`
        );
      }

      const skillPrefix = `skill://frakment/${name}/`;
      if (
        !rawResource.uri.startsWith(skillPrefix) ||
        rawResource.uri.slice(skillPrefix.length) !==
          rawResource.path.slice(`skills/${name}/`.length) ||
        !rawResource.path.startsWith(`skills/${name}/`) ||
        seenResourceUris.has(rawResource.uri)
      ) {
        throw new Error(
          `Invalid resource URI at ${skillIndex}:${resourceIndex}`
        );
      }

      seenResourceUris.add(rawResource.uri);
      totalSize += rawResource.size;
      resources.push({
        digest: rawResource.digest,
        mimeType: rawResource.mimeType,
        path: rawResource.path,
        size: rawResource.size,
        uri: rawResource.uri,
      });
    }

    if (
      totalSize > 16_777_216 ||
      !seenResourceUris.has(expectedUri)
    ) {
      throw new Error(`Invalid resource set for skill "${name}"`);
    }

    seenSkillUris.add(rawSkill.uri);
    skills.push({
      frontmatter: rawSkill.frontmatter,
      resources,
      trustTier: rawSkill.trustTier,
      uri: rawSkill.uri,
    });
  }

  return { skills, version: 1 };
}

function makeResource(uri: string, content: Buffer): SkillResource {
  return {
    content,
    digest: `sha256:${createHash("sha256").update(content).digest("hex")}`,
    mimeType: "text/markdown",
    size: content.byteLength,
    uri,
  };
}

export function createComponentSkill(
  component: RegistryComponent,
  isOfficialRegistry: boolean
): SkillRecord | undefined {
  const name = `${componentSkillPrefix}${component.name}`;
  if (!skillNamePattern.test(name) || name.length > 64) {
    return undefined;
  }

  const description = `Read-only guidance for the Frakment ${component.name} component.`;
  const frontmatter = { description, name };
  const docsUrl = `https://www.arrafi.dev/frakment/docs/components/web/${component.name}`;
  const body = [
    `# Frakment ${component.name} component`,
    "",
    `Use this skill when working with the \`${component.name}\` component.`,
    "",
    ...(isOfficialRegistry
      ? [`Read the component documentation at ${docsUrl}.`, ""]
      : []),
    `Inspect the component source with \`view_component({ "name": "${component.name}" })\` before proposing code.`,
    "Keep examples and variants consistent with the documented API.",
    "The MCP server is read-only: it does not run tests or modify project files.",
    "Do not claim an example was tested unless an authorized host tool actually ran the project's tests.",
    "",
    "This skill provides instructions only and does not grant filesystem or terminal permissions.",
  ].join("\n");
  const content = Buffer.from(
    `---\nname: ${name}\ndescription: ${JSON.stringify(description)}\n---\n\n${body}\n`,
    "utf8"
  );
  const uri = `skill://frakment/${name}/SKILL.md`;

  return {
    frontmatter,
    provenance: isOfficialRegistry
      ? "Sigstore-verified Frakment registry"
      : "Custom registry; provenance not verified",
    resources: [makeResource(uri, content)],
    trustTier: isOfficialRegistry ? "Verified" : "Community",
    uri,
  };
}

export function toProtocolSkill(skill: SkillRecord) {
  return {
    _meta: {
      [`${metadataPrefix}provenance`]: skill.provenance,
      [`${metadataPrefix}trustTier`]: skill.trustTier,
    },
    frontmatter: skill.frontmatter,
    resources: skill.resources.map(({ digest, size, uri }) => ({
      digest,
      size,
      uri,
    })),
    uri: skill.uri,
  };
}
