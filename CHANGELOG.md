# @frakment/mcp

## 2.2.0

### Minor Changes

- a45cd86: Filter component search by category and tags and suggest close names on a miss.

## 2.1.2

### Patch Changes

- 94a4a4e: Use the current CLI command form in generated component install commands.

## 2.1.1

### Patch Changes

- 9a75e2e: Harden component registry validation and bound data returned through MCP tools.

## 2.1.0

### Minor Changes

- a415340: Expose integrity-verified agent skills through MCP skills and resource methods.

## 2.0.0

### Major Changes

- 7963ed3: Require Node.js 22.22.2 or newer for patched Sigstore verification dependencies.

### Patch Changes

- 7963ed3: Bound registry response time and size, and label fetched registry content as untrusted.
- 7963ed3: Verify official registry responses against the Sigstore-signed registry manifest before returning them to MCP clients.
- 7963ed3: Reject malformed registry index and component payloads with explicit validation errors.

## 1.0.2

### Patch Changes

- ee77661: Validate component names before requesting registry files or returning install commands.

## 1.0.1

### Patch Changes

- e9f81fa: Build the published binaries as JavaScript before packing so Node.js can run them from `node_modules`, and point the CLI's shipped registry configuration at the canonical Frakment URL.

## 1.0.0

### Major Changes

- a17a0aa: Require Node.js 22.18.0 or newer to run TypeScript entry points directly.

### Patch Changes

- 762b982: Align the public registry catalog and MCP scenario compositions with the current component set.

## 0.0.4

### Patch Changes

- 9d65b1d: Tighten `engines.node` to `>=22.12.0` to match the CLI. Fix the default `FRAKMENT_REGISTRY` URL in the README to point at `https://www.arrafi.dev/frakment`.

## 0.0.3

### Patch Changes

- 8e4a9bb: Switch to MIT license. Include LICENSE file in published package. Update package.json license field from "SEE LICENSE IN LICENSE" to "MIT".
