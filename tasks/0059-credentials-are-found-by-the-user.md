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
- `src/commands/account.ts`, `src/commands/auth.ts`, and `src/commands/init.ts`,
  the one command that reads the accounts without loading the config
- their tests, and the three docs above

## Out of scope

- An ordinary alias defined in `./gdrive-cli.toml`: stays (0067 §4).
- Moving old credentials automatically: will not be done (0067 §2).
- A message where both places hold accounts: will not be done. It could never be
  cleared on a drive that is somebody else's. The docs and the release notes say
  that the home folder is used.
- An address that is no longer logged in, spelled by an alias: 0067 §4 is about
  logged-in accounts. Will not be done.

## TDD plan

1. **Red** — with `HOME` unset, the config folder is under the system's home.
2. **Red** — a relative `HOME` is a `CONFIG_ERROR`. On Windows so is one with no
   drive or share, such as `\Users\me`: it is on whichever drive is current. So is
   having no home at all.
3. **Red** — with files of ours in the old place on the drive and no `accounts`
   folder in the new one, loading the config fails and names both; with either
   condition gone, it does not. An `accounts` folder that is empty counts, because
   that is what logging out leaves. An old folder that is empty does not, because
   that is what following the message leaves. `gdrive init` fails the same way. A
   home of `/`, where the two places are one, does not.
4. **Red** — `account remove` through an entry whose email has a path separator
   deletes nothing and fails.
5. **Red** — `account remove`, `-a` and `account use`, given a logged-in
   account's address that an alias also spells, act on that account, in any letter
   case. `account alias` refuses to make such an alias.
6. **Green**, then docs.

## Acceptance criteria

- [ ] The five cases above
- [ ] `HOME` set to a full path: every path is what it was
- [ ] On Windows without `HOME`: an account planted on the current drive is not
      listed, and old credentials there produce the message
- [ ] `bun run test` and `bun run typecheck` pass
- [ ] Affected docs updated

## Verification

- Automated: `bun run test src`. `bun run test:e2e` — nothing added; Google is
  not involved.
- Manual: the Windows binary, run through `cmd.exe` on a `subst` drive.
