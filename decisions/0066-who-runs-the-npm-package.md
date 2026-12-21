# 0066: The npm package is only as safe as what runs it

Date: 2026-12-21
Status: accepted — corrects [0065](0065-the-folder-is-not-configuration.md)

## Context

[0065](0065-the-folder-is-not-configuration.md) says the npm package runs on
Node, and that only `bunx --bun` runs it on Bun. The review of its implementation
found otherwise, and it was measured again:

- plain `bunx` runs the package on Bun when the machine has no `node`. Bun then
  reads the current folder's `bunfig.toml` and `.env`, before our code starts;
- `npx` and `bunx` both run a copy of the package they find in the current
  folder's `node_modules`, whichever runtime they use.

It also states in §3 what `./gdrive-cli.toml` can and cannot name. That was
reasoned from the account lookup and not checked command by command.

## Decision

### 1. Claims about the npm package name the runtime, not the command

It is unaffected when Node runs it. Under Bun, by whatever route, it is not.

### 2. The advice for a folder somebody else filled is an installed `gdrive`

The binary, or `npm i -g` with Node. Not `npx` or `bunx`: what they run is chosen
partly by the folder. Nothing in the package can prevent either, so it is said in
`docs/configuration.md` and the release notes, and will not be worked on.

### 3. 0065 §3 keeps its position and loses its guarantee

`./gdrive-cli.toml` stays, because it is ours, documented and asked for. The list
of what it cannot do is not to be relied on.

## Consequences

- 0065 §1, §2 and §4 stand. The compiled binary was right as built.
