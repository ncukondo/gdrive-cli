# Task 0058: The binary stops reading the runtime's files from the current folder

Status: in-progress
Depends on: —
Parallel: yes (worktree-safe) — touches no file 0047 or 0048 owns.

## Goal

A `bunfig.toml` or `.env` in the folder where `gdrive` is run has no effect, for
the binaries and for the npm package when Node runs it.

## Context

- Relevant decisions: [`0065`](../decisions/0065-the-folder-is-not-configuration.md)
  (the position, and what was measured), [`0003`](../decisions/0003-distribution.md)
  (what is shipped), [`0037`](../decisions/0037-tests-assert-behaviour.md) (the
  test runs the binary; it does not look for a flag).
- [`0066`](../decisions/0066-who-runs-the-npm-package.md) corrects 0065 on who runs
  the npm package. It came out of the first review.
- Relevant docs: `docs/configuration.md`, "Environment variables".
- **The repository is public and the fix is unreleased.** The pull request, its
  commits and its review say what changes and no more. The impact is described
  in the release notes, which are published with the fix.
- Measured: on Linux, `strace` shows a binary compiled with the two flags opens
  nothing in the current folder except `gdrive-cli.toml`.

## Scope

- `scripts/compile.ts` (new) — the one place a binary is compiled
- `scripts/build-release.ts`, `package.json`'s `build:bin` — use it
- `scripts/check-folder.ts` (new) — the probe, for the suite and for workflows
- `tests/integration/current-folder.test.ts` (new)
- `.github/workflows/ci.yml`, `.github/workflows/release.yml` — probe what ships
- `docs/configuration.md`

## Out of scope

- The npm package on Bun (`bunx --bun`, or `bunx` without Node), and the copy of
  the package `npx` and `bunx` take from the current folder: will not be done
  ([`0066`](../decisions/0066-who-runs-the-npm-package.md)). The docs say so.
- `./gdrive-cli.toml`: stays (0065 §3).
- The version bump, the `CHANGELOG.md` entry and the tag: outside the pull
  request, as for every release.

## TDD plan

1. **Red** — run the binary `build:bin` makes in a folder with a `bunfig.toml`
   that preloads a file, and with a `.env*` that sets `GDRIVE_CLI_FORMAT`. Both
   take effect.
2. **Red** — the probe reports a binary compiled with autoloading on, so that a
   pass means something.
3. **Green** — `scripts/compile.ts`, used by both build commands.
4. The npm build on Node passes the same probe, with no change.

## Acceptance criteria

- [ ] The probe finds nothing on the `build:bin` binary, a `build:release`
      binary, and the installed npm package
- [ ] The probe fails on a binary compiled with autoloading on
- [ ] A variable set in the real environment still works
- [ ] `bun run dev` still sees the clone's `.env`. (The test scripts never did:
      `bun run` does not hand `.env` to the vitest it starts, measured. They take
      `GDRIVE_CLI_E2E_FOLDER` from the real environment, and still do.)
- [ ] The five release assets keep their names, and `SHA256SUMS` its format
- [ ] `bun run test` and `bun run typecheck` pass
- [ ] Affected docs updated

## Verification

- Automated: `bun run test tests/integration/current-folder.test.ts`.
  `bun run test:e2e` — nothing added; Google is not involved.
- Manual, against a real account: none needed for the fix. After the release, the
  installed binary is probed on this machine, and one read-only command is run.
