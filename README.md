# @frakment/mcp

[![npm](https://img.shields.io/npm/v/@frakment/mcp?style=for-the-badge&color=000)](https://www.npmjs.com/package/@frakment/mcp)
[![License](https://img.shields.io/badge/license-MIT-blue?style=for-the-badge)](./LICENSE)

Model Context Protocol server for the [Frakment](https://github.com/frakment/ui) component registry.

Frakment-authored MCP server code is licensed under MIT, which permits commercial use, modification, distribution, and sublicensing. Third-party dependencies retain their own licenses.

Exposes registry search, component source, compositions, and CLI install commands as MCP tools.

The MCP server does not write files into a project or execute the returned commands.

The MCP server exposes the Frakment React component registry.

## Install

```bash
npx -y @frakment/mcp
```

Or run it with pnpm:

```bash
pnpm dlx @frakment/mcp
```

Requires Node.js >= 22.22.2.

Or pin it as a dev dependency:

```bash
npm install --save-dev @frakment/mcp
# or
pnpm add --save-dev @frakment/mcp
```

## Configure your MCP client

<!-- context-drift-ignore-next-line CD001 -->
Add to `claude_desktop_config.json` (macOS: `~/Library/Application Support/Claude/`, Windows: `%APPDATA%\Claude\`):

```json
{
  "mcpServers": {
    "frakment": {
      "command": "npx",
      "args": ["-y", "@frakment/mcp"]
    }
  }
}
```

For Cursor, add the same block to `~/.cursor/mcp.json`.

<!-- context-drift-ignore-next-line CD001 -->
For VS Code with GitHub Copilot, save this as `.vscode/mcp.json`:

```json
{
  "servers": {
    "frakment": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@frakment/mcp"]
    }
  }
}
```

## Tools

| Tool                  | Input                    | Output                                                                       |
| --------------------- | ------------------------ | ---------------------------------------------------------------------------- |
| `list_components`     | none                     | List of every web component with name and description.                       |
| `view_component`      | `{ "name": "button" }`   | Structured source files and dependency metadata; binary assets are labeled base64. |
| `search_components`   | `{ "query": "chat" }`    | Web components matching name or description; queries are limited to 256 characters. |
| `get_install_command` | `{ "name": "button" }`   | The exact web component install command.                                     |
| `list_scenarios`      | none                     | Ready-made compositions of web components.                                   |
| `compose`             | `{ "scenario": "chat" }` | Curated components, install command, and dependency note.                    |

`get_install_command` accepts only component names present in the current registry; call `list_components` first to choose a name.

The MCP server returns the command but does not execute it.

`view_component` returns structured component metadata and per-file records with validated relative paths and bounded content; its text response also marks registry data as untrusted.

## Skills extension

The server implements SEP-2640 `skills/list` and `skills/get` and exposes skill files through `resources/list` and `resources/read`.

Skill listings include frontmatter, resource URIs, SHA-256 digests, byte sizes, trust tiers, and provenance metadata.

Clients should verify each resource's digest and size and confirm the parsed `SKILL.md` frontmatter matches the listed frontmatter before activating a skill.

`Verified` means the official skills manifest or official component registry signature was verified; `Community` labels component skills generated from a custom registry; `Experimental` is used when a signed manifest declares that tier.

`FRAKMENT_REGISTRY` affects only component registry tools and generated component skills; published Skills always come from Frakment's signed release manifest, even when a custom component registry is configured.

The signed registry and Skills manifests are published as assets of the latest versioned Frakment GitHub release; Frakment does not create a separate `registry` release or tag.

A verified signature establishes provenance and integrity, not that the instructions are safe.

The server does not execute skill instructions, run tests, or modify project files.

## Environment

| Variable            | Default                           | Purpose                                                    |
| ------------------- | --------------------------------- | ---------------------------------------------------------- |
| `FRAKMENT_REGISTRY` | `https://www.arrafi.dev/frakment` | Component registry root URL only. Do not include the registry API suffix. Custom component endpoints are not covered by Frakment's Sigstore signature policy; published Skills remain sourced from the signed official release. |

## Development

From the repository root:

```bash
npm ci
npm test
npm run typecheck
npm run build
```

You can use pnpm instead:

```bash
pnpm install --frozen-lockfile
pnpm test
pnpm run typecheck
pnpm run build
```

The server speaks JSON-RPC over stdin/stdout and works with MCP clients that support stdio subprocess servers.

Clients without MCP support can use the registry HTTPS endpoints and CLI directly.

User-facing documentation is deployed from the [Frakment UI repository](https://github.com/frakment/ui). When a change affects the MCP server's behavior, setup, tools, or public configuration, coordinate an update to the [MCP documentation](https://github.com/frakment/ui/blob/main/apps/content/docs/utilities/mcp.mdx) in that repository.

See the [contribution guide](https://github.com/frakment/mcp/blob/main/CONTRIBUTING.md) for the contribution workflow, validation commands, release guidance, and cross-repository documentation guidance.

Community support and behavior reports follow the [Frakment Support guide](https://github.com/frakment/.github/blob/main/SUPPORT.md) and [Code of Conduct](https://github.com/frakment/.github/blob/main/CODE_OF_CONDUCT.md). For vulnerability reports, see the [MCP security policy](https://github.com/frakment/mcp/blob/main/SECURITY.md).

## License

The MCP server's own source is MIT licensed; see [LICENSE](./LICENSE). Third-party dependencies retain their respective licenses.
