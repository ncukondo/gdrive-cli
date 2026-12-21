# Task 0059: Credentials are found by the user, not by the folder

Status: in-progress
Depends on: 0058
Parallel: no — touches `lib/config.ts`, `lib/auth.ts` and both account commands.

## Goal

Neither the drive nor a `./gdrive-cli.toml` decides which credential file is
read, written or deleted.

## Context

- Relevant decisions: [`0067`](../decisions/0067-credentials-are-found-by-the-user-not-the-folder.md),
  [`0004`](../decisions/0004-multi-account.md), [`0014`](../decisions/0014-pre-1.0-compatibility.md).
- Relevant docs: `docs/authentication.md`, `docs/configuration.md`, `docs/accounts.md`.
- The repository is public and the fix is unreleased: the pull request says what
  changes and no more, as in 0058.
- Windows can be tested from WSL on the author's machine: `cmd.exe` runs the
  cross-compiled binary, and `subst` gives a drive to run it on.

## Scope

- `src/lib/home.ts` (new) — the home folder, and the check for old credentials
- `src/lib/config.ts`, `src/lib/auth.ts`, `src/lib/account.ts`
- `src/commands/account.ts`, `src/commands/auth.ts`
- their tests, and the three docs above

## Out of scope

- An ordinary alias defined in `./gdrive-cli.toml`: stays (0067 §4).
- Moving old credentials automatically: will not be done (0067 §2).

## TDD plan

1. **Red** — with `HOME` unset, the config folder is under the system's home.
2. **Red** — a relative `HOME` is a `CONFIG_ERROR`.
3. **Red** — with old credentials on the drive and none in the new place, loading
   the config fails and names both; with either condition gone, it does not.
4. **Red** — `account remove` through an entry whose email has a path separator
   deletes nothing and fails.
5. **Red** — `account remove`, `-a` and `account use`, given a logged-in
   account's address that an alias also spells, act on that account.
6. **Green**, then docs.

## Acceptance criteria

- [ ] The five cases above
- [ ] `HOME` set: every path is what it was
- [ ] On Windows without `HOME`: an account planted on the current drive is not
      listed, and old credentials there produce the message
- [ ] `bun run test` and `bun run typecheck` pass
- [ ] Affected docs updated

## Verification

- Automated: `bun run test src`. `bun run test:e2e` — nothing added; Google is
  not involved.
- Manual: the Windows binary, run through `cmd.exe` on a `subst` drive.
