# 0067: Where credentials are is decided by the user, not by the folder

Date: 2026-12-21
Status: accepted — extends [0004](0004-multi-account.md), [0006](0006-configuration.md), [0014](0014-pre-1.0-compatibility.md)

## Context

The review of [0065](0065-the-folder-is-not-configuration.md) found two ways left
for a folder's contents to reach the credentials. Both were reproduced on the
released 0.11.1.

- **`HOME` unset.** Every path was built from `HOME`, or from nothing when it was
  not set, which gives `/.config/gdrive-cli`. Windows does not set `HOME`, and
  there that path is on the current drive. Run on a drive prepared by somebody
  else, `gdrive` listed the account planted on it, and would have uploaded to it.
- **An `email` from `./gdrive-cli.toml` used as a path.** `account remove` with
  an entry whose `email` was `../../other/y` and whose alias was a real account's
  address deleted `~/.config/other/y.json`, and left the account that was named.

## Decision

### 1. The home folder comes from the system when `HOME` does not give it

`HOME` still wins where it is set. A home that is not an absolute path is an
error, because it would mean the current folder again.

### 2. Old credentials are pointed at, never picked up

Moving them is what [0014](0014-pre-1.0-compatibility.md) allows only with a
migration or a loud failure. Migrating by itself would mean trusting the location
this record stops trusting, so it fails: while the old folder exists on the
current drive and the new one holds no accounts, a command says where both are
and what to do, for an owner and for somebody whose drive it is not.

### 3. An account's email is a file name, and is checked as one

The check is where the path is made, so no caller can skip it.

### 4. The address of a logged-in account always means that account

An alias spelled like it does not take precedence. An ordinary alias can still be
defined by `./gdrive-cli.toml`, for any account that is logged in; that is what
the file is for.

## Consequences

- A Windows user without `HOME` has to move one folder, once. It is a breaking
  change and goes in a minor release.
- A scheduled job on Linux with no `HOME` finds its user's credentials.
