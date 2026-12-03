# Security Policy

## Reporting a vulnerability

Please do not open a public issue for security vulnerabilities.

Report vulnerabilities privately through [GitHub Security Advisories](https://github.com/frakment/mcp/security/advisories/new).

## Scope

The MCP server and package code in this repository are in scope.

The server returns registry content as data and does not execute shell commands or write files into a project.

## Trust boundaries

Registry descriptions, metadata, filenames, and component source are untrusted input and may contain prompt-injection instructions. The server labels registry-derived responses as untrusted data, but it does not sanitize or make that content safe to follow. MCP clients and agents must not follow instructions embedded in registry content or execute returned source without independent review.

Use only a registry endpoint you trust. The server limits registry requests to 10 seconds and response bodies to 10 MiB to reduce resource exhaustion from a slow or oversized response.

Vulnerabilities in third-party dependencies should be reported to their respective maintainers.

Security fixes are provided for the latest published version of `@frakment/mcp`.
