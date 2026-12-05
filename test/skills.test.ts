import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

import {
  createComponentSkill,
  getSkillsManifest,
  toProtocolSkill,
} from "../src/skills.ts";

const skillContent = Buffer.from(
  "---\nname: frakment-usage\ndescription: Usage instructions\n---\n",
  "utf8"
);
const skillDigest = `sha256:${createHash("sha256").update(skillContent).digest("hex")}`;
const manifest = {
  skills: [
    {
      frontmatter: {
        description: "Usage instructions",
        name: "frakment-usage",
        version: "1.0.1",
      },
      resources: [
        {
          digest: skillDigest,
          mimeType: "text/markdown",
          path: "skills/frakment-usage/SKILL.md",
          size: skillContent.byteLength,
          uri: "skill://frakment/frakment-usage/SKILL.md",
        },
      ],
      trustTier: "Verified",
      uri: "skill://frakment/frakment-usage/SKILL.md",
    },
  ],
  version: 1,
};

describe("MCP skills helpers", () => {
  it("validates a signed skills manifest and preserves its frontmatter", () => {
    expect(getSkillsManifest(manifest).skills[0]?.frontmatter).toEqual(
      manifest.skills[0].frontmatter
    );
  });

  it("rejects resources that escape their skill directory", () => {
    const invalid = structuredClone(manifest);
    invalid.skills[0].resources[0].path = "skills/frakment-usage/../secret";

    expect(() => getSkillsManifest(invalid)).toThrow("Invalid resource");
  });

  it("creates hashed, size-bearing component skills with trust metadata", () => {
    const skill = createComponentSkill({ name: "button" }, true);
    if (!skill) {
      throw new Error("Expected a skill for a short component slug");
    }
    const resource = skill.resources[0];
    const protocolSkill = toProtocolSkill(skill);

    expect(skill.frontmatter.name).toBe("frakment-component-button");
    expect(resource?.size).toBe(resource?.content?.byteLength);
    expect(resource?.digest).toBe(
      `sha256:${createHash("sha256").update(resource?.content ?? Buffer.alloc(0)).digest("hex")}`
    );
    expect(protocolSkill._meta["dev.frakment.skills/trustTier"]).toBe(
      "Verified"
    );
  });

  it("omits a component skill when its slug exceeds the skill name limit", () => {
    expect(
      createComponentSkill({ name: "a".repeat(46) }, true)
    ).toBeUndefined();
  });
});
