export interface RegistryComponent {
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
  files?: RegistryFile[];
  name: string;
  registryDependencies?: string[];
}

export interface RegistryIndex {
  components: RegistryComponent[];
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

export const labelRegistryFile = (file: RegistryFile): string =>
  `--- ${file.path}${file.encoding ? ` (encoding: ${file.encoding})` : ""} ---\n${file.content}`;

const componentNamePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const isRegistryComponentName = (value: unknown): value is string =>
  typeof value === "string" && componentNamePattern.test(value);

const isRegistryComponent = (value: unknown): value is RegistryComponent =>
  isRecord(value) &&
  isRegistryComponentName(value.name) &&
  (value.description === undefined || typeof value.description === "string") &&
  (value.title === undefined || typeof value.title === "string");

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((entry) => typeof entry === "string");

const isRegistryFile = (value: unknown): value is RegistryFile =>
  isRecord(value) &&
  typeof value.path === "string" &&
  value.path.length > 0 &&
  typeof value.content === "string" &&
  (value.encoding === undefined || value.encoding === "base64");

const isRegistryComponentPayload = (
  value: unknown
): value is RegistryComponentPayload =>
  isRecord(value) &&
  isRegistryComponentName(value.name) &&
  (value.description === undefined || typeof value.description === "string") &&
  (value.dependencies === undefined || isStringArray(value.dependencies)) &&
  (value.registryDependencies === undefined ||
    isStringArray(value.registryDependencies)) &&
  (value.files === undefined ||
    (Array.isArray(value.files) && value.files.every(isRegistryFile)));

export const getRegistryIndex = (value: unknown): RegistryIndex => {
  if (!isRecord(value) || !Array.isArray(value.components)) {
    throw new Error(
      "Invalid registry index: expected an object with a components array"
    );
  }

  const components: RegistryComponent[] = [];
  for (const [index, component] of value.components.entries()) {
    if (!isRegistryComponent(component)) {
      throw new Error(
        `Invalid registry index: components[${index}] has an invalid shape`
      );
    }
    components.push(component);
  }

  return { components };
};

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
