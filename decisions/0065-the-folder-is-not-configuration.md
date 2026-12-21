# 0065: The folder a command runs in does not configure the runtime

Date: 2026-12-21
Status: accepted — extends [0003](0003-distribution.md), [0006](0006-configuration.md)

## Context

A binary made by `bun build --compile` reads `bunfig.toml` and `.env` from the
folder it is run in, unless it is compiled not to. Neither was asked for, and
neither is in [0006](0006-configuration.md)'s list of where configuration comes
from. Both were measured on the released binaries:

- a `bunfig.toml` naming a `preload` file runs that file, before any of our code
  and for any command, `gdrive --version` included;
- `.env`, `.env.local` and `.env.development` set environment variables. With
  `HTTPS_PROXY` and `GOOGLE_CLOUD_UNIVERSE_DOMAIN`, which `googleapis` honours,
  `gdrive ls` sent its request to a host of the file's choosing.

This CLI is run in folders whose contents came from somewhere else: an unpacked
attachment, a download. It holds a token for the user's whole Drive. A file in
such a folder must not be able to act with it.

The npm package runs on Node, which reads neither file.

## Decision

### 1. No shipped form reads the runtime's own files from the current folder

Every binary is compiled with both kinds of autoloading off, and every binary is
compiled in one place, so that a second build command cannot lack what the first
one has.

### 2. The check runs the artifact

A probe runs the command in an empty folder and in one that holds the hostile
files, and requires the same result. It runs in the suite, against a binary
compiled the way releases are, and again in CI and the release job against the
npm package as installed and the binary about to be published. The behaviour
belongs to Bun and `latest` is what builds a release, so reading our own flags
would not notice a change in what they mean.

### 3. `./gdrive-cli.toml` stays

It is ours, documented, and asked for. It can choose the default format and
choose among accounts that are already authenticated; it can name neither a host
nor a credential file, nor code to run. A key that could would need a new record.

### 4. Development keeps `.env`

`bun run` in a clone still loads that clone's `.env`. That is Bun acting for a
person who runs this repository's code already.

## Out of scope (deferred)

- **`bunx --bun`.** It runs the npm package on Bun, which reads the folder before
  the package starts, so nothing in the package can prevent it. This will not be
  done; the release notes and `docs/configuration.md` say so. Plain `bunx` uses
  Node and is unaffected.

## Consequences

- Somebody who relied on a `.env` beside the binary has to export the variables.
  It was never documented.
- The suite compiles a binary, which takes about a second.
