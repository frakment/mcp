export interface RegistryComponent {
  category?: string;
  tags?: string[];
  description?: string;
  name: string;
  title?: string;
}

export interface RegistryFile {
  content: string;
  encoding?: "base64";
  path: string;
}

export interface RegistryComponentPayload {
  dependencies?: string[];
  description?: string;
  files: RegistryFile[];
  name: string;
  registryDependencies?: string[];
}

export interface RegistryIndex {
  components: RegistryComponent[];
}

export interface StructuredRegistryFile {
  content: string;
  encoding?: "base64";
  path: string;
}

export interface Scenario {
  components: string[];
  description: string;
  install: string;
  note: string;
}

export const scenarios: Record<string, Scenario> = {
  "agent-timeline": {
    components: ["trace", "code-block"],
    description: "Agent activity view with trace steps and code output",
    install: "trace code-block",
    note: "trace pulls collapsible and shimmer; code-block pulls button.",
  },
  chat: {
    components: ["message", "avatar"],
    description: "Chat interface with auto-scroll and animated turns",
    install: "message",
    note: "message includes the message, bubble, scroll, and animated message primitives. Add avatar separately.",
  },
  "code-output": {
    components: ["code-block"],
    description: "Syntax-highlighted code with copy actions and line diffs",
    install: "code-block",
    note: "code-block pulls button and icons.",
  },
  "empty-state": {
    components: ["empty", "button"],
    description: "Zero-data placeholder with optional call-to-action",
    install: "empty button",
    note: "empty is standalone.",
  },
  "login-form": {
    components: ["field", "label", "input", "button", "checkbox"],
    description: "Accessible login form with remember-me toggle",
    install: "field input button checkbox",
    note: "field pulls label and separator; the CLI resolves dependencies for all components.",
  },
  "search-input": {
    components: ["input-group", "input", "button", "spinner"],
    description: "Search input with inline button and loading state",
    install: "input-group spinner",
    note: "input-group pulls input, textarea, and button.",
  },
  "settings-panel": {
    components: ["field", "switch", "toggle-group", "separator"],
    description: "Settings panel with boolean toggles and grouped options",
    install: "field switch toggle-group separator",
    note: "field pulls label and separator; toggle-group pulls toggle.",
  },
};

export const getScenario = (name: string): Scenario | undefined =>
  scenarios[name];

const componentNamePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const maxRegistryComponents = 500;
const maxRegistryDescriptionLength = 1_000;
const maxRegistryTitleLength = 256;
const maxRegistryFiles = 64;
const maxRegistryFilePathLength = 512;
const maxRegistryFileBytes = 256 * 1024;
const maxRegistryComponentFileBytes = 1024 * 1024;
const maxRegistryMetadataEntries = 100;
const maxRegistryMetadataEntryLength = 256;
const forbiddenControlCharacters = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/gu;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const isRegistryComponentName = (value: unknown): value is string =>
  typeof value === "string" && componentNamePattern.test(value);

function isSafeRelativePath(value: string): boolean {
  return (
    value.length <= maxRegistryFilePathLength &&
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

function isBoundedStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= maxRegistryMetadataEntries &&
    value.every(
      (entry) =>
        typeof entry === "string" &&
        entry.length <= maxRegistryMetadataEntryLength
    )
  );
}

const isRegistryComponent = (value: unknown): value is RegistryComponent =>
  isRecord(value) &&
  isRegistryComponentName(value.name) &&
  (value.description === undefined ||
    (typeof value.description === "string" &&
      value.description.length <= maxRegistryDescriptionLength)) &&
  (value.title === undefined ||
    (typeof value.title === "string" &&
      value.title.length <= maxRegistryTitleLength));

const isRegistryFile = (value: unknown): value is RegistryFile =>
  isRecord(value) &&
  typeof value.path === "string" &&
  isSafeRelativePath(value.path) &&
  typeof value.content === "string" &&
  Buffer.byteLength(value.content, "utf8") <= maxRegistryFileBytes &&
  (value.encoding === undefined || value.encoding === "base64");

const isRegistryComponentPayload = (
  value: unknown
): value is RegistryComponentPayload =>
  isRecord(value) &&
  isRegistryComponentName(value.name) &&
  (value.description === undefined ||
    (typeof value.description === "string" &&
      value.description.length <= maxRegistryDescriptionLength)) &&
  (value.dependencies === undefined ||
    isBoundedStringArray(value.dependencies)) &&
  (value.registryDependencies === undefined ||
    isBoundedStringArray(value.registryDependencies)) &&
  Array.isArray(value.files) &&
  value.files.length <= maxRegistryFiles &&
  value.files.every(isRegistryFile) &&
  value.files.reduce(
    (total, file) =>
      isRegistryFile(file)
        ? total + Buffer.byteLength(file.content, "utf8")
        : total,
    0
  ) <= maxRegistryComponentFileBytes;

export const getRegistryIndex = (value: unknown): RegistryIndex => {
  if (
    !isRecord(value) ||
    !Array.isArray(value.components) ||
    value.components.length > maxRegistryComponents
  ) {
    throw new Error(
      `Invalid registry index: expected an object with at most ${maxRegistryComponents} components`
    );
  }

  const components: RegistryComponent[] = [];
  const seenNames = new Set<string>();
  for (const [index, component] of value.components.entries()) {
    if (
      !isRegistryComponent(component) ||
      seenNames.has(component.name)
    ) {
      throw new Error(
        `Invalid registry index: components[${index}] has an invalid shape or duplicate name`
      );
    }
    seenNames.add(component.name);
    components.push(component);
  }

  return { components };
};

export const toStructuredRegistryFile = (
  file: RegistryFile
): StructuredRegistryFile => ({
  content: file.content.replace(
    forbiddenControlCharacters,
    (character) =>
      `\\u${character.codePointAt(0)?.toString(16).padStart(4, "0") ?? "0000"}`
  ),
  ...(file.encoding ? { encoding: file.encoding } : {}),
  path: file.path,
});

export const getRegistryComponentPayload = (
  value: unknown
): RegistryComponentPayload => {
  if (!isRegistryComponentPayload(value)) {
    throw new Error(
      "Invalid registry component payload: expected valid component fields"
    );
  }
  return value;
};

export const maxIndexResponseBytes = 2 * 1024 * 1024;
export const maxComponentResponseBytes = 2 * 1024 * 1024;
export const maxToolOutputBytes = 1024 * 1024;

// One insertion, deletion, replacement or adjacent transposition.
export function nearName(a: string, b: string): boolean {
  if (a.length < 3 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) {
    return a.length > b.length
      ? a.slice(i + 1) === b.slice(i)
      : a.slice(i) === b.slice(i + 1);
  }
  return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}
