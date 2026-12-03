# Contributing to Frakment MCP

Thanks for contributing to the Frakment MCP server.

## How the repositories fit together

This repository contains the source for `@frakment/mcp`, which connects AI clients to the Frakment web registry.

The deployed website, registry, and public documentation are maintained in the [Frakment UI repository](https://github.com/frakment/ui).

When a change affects MCP behavior, setup, tools, or public configuration, update the [MCP documentation](https://github.com/frakment/ui/blob/main/apps/content/docs/utilities/mcp.mdx) in a linked UI contribution.

Internal tests, CI, and refactors that do not change user-facing behavior do not require a documentation update.

## Development

Use Node.js 22.18.0 or newer.

Install dependencies and run the checks with npm:

```bash
npm ci
npm test
npm run typecheck
npm run build
```

Or use pnpm:

```bash
pnpm install --frozen-lockfile
pnpm test
pnpm run typecheck
pnpm run build
```

When dependencies change, update both `package-lock.json` and `pnpm-lock.yaml` with `npm install` and `pnpm install`.

## Releases

Use Changesets for user-facing changes to the published package.

Create a changeset with `npm run changeset` or `pnpm changeset`.

## Contributions

Follow the [Frakment Code of Conduct](https://github.com/frakment/.github/blob/main/CODE_OF_CONDUCT.md) and [Support guide](https://github.com/frakment/.github/blob/main/SUPPORT.md).

Anyone may contribute without joining the GitHub organization.

Contributors who are not repository owners must submit changes through pull requests.

Owners and maintainers should use pull requests whenever another reviewer is available.

A repository owner may push directly only for repository administration or urgent maintenance, and only when active branch protection rules explicitly permit the push.

This narrow exception never permits bypassing required reviews, status checks, or other protections; if repository rules require a pull request, one is still mandatory.

See the [Frakment governance guide](https://github.com/frakment/.github/blob/main/GOVERNANCE.md) for organization governance and repository permission principles.

Link the UI documentation pull request to the MCP source pull request so both changes can be reviewed and released together.

## Sign-off (DCO)

Every human-authored commit must be signed off with the Developer Certificate of Origin (DCO):

```bash
git commit -s -m "fix: describe the change"
```

The sign-off certifies that you have the right to submit your contribution under the project's license; it does not transfer copyright. See the [DCO text](https://github.com/frakment/ui/blob/main/docs/legal/DCO.txt).

The DCO workflow checks contributor commits and skips Dependabot-generated pull requests.
