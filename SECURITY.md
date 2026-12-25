# Security Policy

## Supported Versions

| Version | Supported |
| --- | --- |
| `0.2.x` | Yes |
| `< 0.2.0` | No |

## Reporting a Vulnerability

Please do **not** open a public issue for security vulnerabilities.

Instead, report vulnerabilities privately using **GitHub Security Advisories** ("Report a vulnerability" in the **Security** tab of this repository).

Please include:
- A clear description of the vulnerability and its potential impact
- Steps to reproduce or a minimal proof of concept
- Any suggested remediation, if you have one

We aim to acknowledge reports within a few days and coordinate a fix before public disclosure.

## Notes on Local Execution

- `testgen verify` temporarily modifies the target component file to apply each mutant and restores the original contents in a `finally` block (as well as on `SIGINT`, `SIGTERM`, and `SIGHUP`). Always commit or stash local changes before running mutation testing.
- The `--test-cmd` flag executes the command string you supply in your local shell — only run commands you trust, and never pass untrusted input (such as PR titles or issue bodies) into `--test-cmd` in CI.
- The MCP server runs over stdio locally and starts the local Vite harness server (`http://localhost:5173` by default).
