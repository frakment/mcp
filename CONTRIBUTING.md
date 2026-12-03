# Contributing to Frakment MCP

Thanks for contributing to the Frakment MCP server.

## How the repositories fit together

This repository contains the source for `@frakment/mcp`, which connects AI clients to the Frakment web registry.

The deployed website, registry, and public documentation are maintained in the [Frakment UI repository](https://github.com/frakment/ui).

When a change affects MCP behavior, setup, tools, or public configuration, update the [MCP documentation](https://github.com/frakment/ui/blob/main/apps/content/docs/utilities/mcp.mdx) in the UI repository.

Internal tests, CI, and refactors that do not change user-facing behavior do not require a documentation update.

## Development

Use Node.js 22.22.2 or newer.

GitHub Actions runs the required checks for pull requests. Running them locally is optional.

To check locally with npm:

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

Contributors without write access can contribute through a fork and pull request.

Contributors with write access may push to branches allowed by the repository's GitHub permissions. Changes to `main` must go through a pull request.

Pull requests to `main` require one approval and any CI checks required by the repository. The same rules apply regardless of contributor role.

See the [Frakment governance guide](https://github.com/frakment/.github/blob/main/GOVERNANCE.md) for organization governance and repository permission principles.

Coordinate related source and UI documentation updates so they ship together; link their pull requests when both changes use pull requests.
