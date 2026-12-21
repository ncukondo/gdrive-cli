# Authentication

How to get `gdrive` talking to your Google account. Design rationale lives in
[`../decisions/0005`](../decisions/0005-auth-and-scopes.md).

## 1. Google Cloud setup

`gdrive` talks to Google with **your own** OAuth client, so you control the
project and its quota.

1. Open the [Google Cloud Console](https://console.cloud.google.com/) and create
   (or pick) a project.
2. Enable five APIs: **Google Drive API**, **Google Docs API**,
   **Google Sheets API**, and — for `gdrive forms` and `gdrive slides` —
   **Google Forms API** and **Google Slides API**. Neither of the last two needs
   an extra OAuth scope (the `drive` scope already covers both), so enabling the
   API is the only step; an existing login keeps working.
3. Configure the **OAuth consent screen**. For personal use pick *External* and
   add your own address under *Test users* — a testing app does not need
   verification.
4. Create credentials → **OAuth client ID** → application type
   **Desktop app**. Copy the **Client ID** and **Client secret**.

## 2. Provide the client credentials

Either let `gdrive auth` prompt for them the first time (it writes
`~/.config/gdrive-cli/client_secret.json`), drop the JSON you downloaded from
the console at that path (the `{ "installed": { … } }` shape is accepted), or
export environment variables:

```sh
export GOOGLE_CLIENT_ID="....apps.googleusercontent.com"
export GOOGLE_CLIENT_SECRET="..."
```

**The prompt needs a terminal on stdin.** With no tty there — a CI job, a cron
entry, anything piped — a missing client is `AUTH_REQUIRED` and exit 2 rather
than a process waiting on input nobody will type
([`../decisions/0005`](../decisions/0005-auth-and-scopes.md) states the purpose
as preserving automation). A fresh install at a terminal, having named no
format, is prompted.

## 3. Log in

```sh
gdrive auth              # same as `gdrive auth login`
```

`gdrive` starts a local HTTP server on a free port and prints a consent URL —
**you open it**; nothing here launches a browser. It receives the authorization
code on the redirect, exchanges it for tokens, calls the userinfo endpoint to
detect the account email, and stores the token under that email. The first
account authenticated becomes the default account.

**The URL goes to stderr**, and `gdrive auth` refuses to start when stderr is
not a terminal
([`../decisions/0059`](../decisions/0059-the-browser-flow-needs-a-reader.md)).
That is the stream a person reads, so the two redirections do what you would
want: `gdrive auth > token.json` prints the URL — and the `Client ID:` prompt,
if there is one — on your terminal, and writes only the envelope to the file.
`gdrive auth 2> log`, where the URL would land in the file and nobody would see
it, is `AUTH_REQUIRED` and exit 2 instead of a process that never returns. A
cron entry or a CI job, which has neither, gets the same refusal in a second.

The rule is **stderr must be a terminal**, so anything that redirects or pipes
it — `2> log`, `2>&1 | tee log`, `|& less` — is refused rather than left
waiting. Redirecting *stdout* is fine and is the case worth having.

Nothing probes for a browser: `DISPLAY` is unset on a Mac that has Safari and
`BROWSER` is unset almost everywhere, and a wrong guess would leave a machine
with no way to log in at all. The terminal stands for "a person is here".

`gdrive -f json auth` is refused too — logging in means a person opening a URL,
and a caller that asked for a machine answer is not one. Drop the flag and it
logs in; the refusal says so.

```console
$ gdrive auth -f text
Authenticated as me@gmail.com (set as default account)
```

```json
{ "success": true,
  "data": { "authenticated": true, "email": "me@gmail.com", "default": true } }
```

Repeat for each additional account — see [`accounts.md`](accounts.md).

## Scopes

| Scope | Why |
|-------|-----|
| `https://www.googleapis.com/auth/drive` | read and modify Drive files |
| `https://www.googleapis.com/auth/documents` | read and edit Google Docs |
| `https://www.googleapis.com/auth/spreadsheets` | read and edit Google Sheets |
| `https://www.googleapis.com/auth/userinfo.email` | detect the account email |

The full `drive` scope (not `drive.file`) is required so the CLI can operate on
files it did not create; Google's consent screen labels it as sensitive. Adding
a scope later means re-running `gdrive auth` for each account.

## Where things are stored

```
~/.config/gdrive-cli/
├── client_secret.json          # OAuth client, shared by all accounts
├── config.toml                 # default account, aliases, defaults
└── accounts/
    ├── work@example.com.json   # per-account tokens (chmod 600)
    └── me@gmail.com.json
```

`~` is `HOME` where that is set. It has to be a full path, which on Windows means
one with a drive or a network share. Where `HOME` is not set, as is normal on
Windows, `~` is your user folder: `C:\Users\you`.

Version 0.11.1 and earlier used the root of the current drive instead when `HOME`
was not set, such as `C:\.config\gdrive-cli`. Those files are no longer used, even
where you have some in both places. If `gdrive` finds them, and there is no
`accounts` folder in the new place, it stops and names both. If you logged in there
yourself, move what is in the old folder into the new one. If somebody else
prepared the drive, leave the files alone, and run `gdrive` from another drive or
set `HOME`.

A token file records the email, access and refresh tokens, expiry, and granted
scopes. Access tokens are refreshed automatically from the refresh token, so
you only log in once per account.

## `gdrive auth status`

```console
$ gdrive auth status -f text
Account: me@gmail.com [default]
Token expires: 2026-07-24T07:16:56.079Z
Scopes: documents, userinfo.email, openid, drive, spreadsheets
```

```json
{ "success": true, "data": {
  "authenticated": true,
  "email": "me@gmail.com",
  "alias": null,
  "default": true,
  "expires_at": "2026-07-24T07:16:56.079Z",
  "scopes": ["documents", "userinfo.email", "openid", "drive", "spreadsheets"]
} }
```

Quiet mode prints the email.

## `gdrive auth logout [<email|alias>]`

Revokes the token with Google and deletes the local token file. Without an
argument it logs out the resolved account.

```console
$ gdrive auth logout -f text work
Logged out work@example.com
```

```json
{ "success": true, "data": { "email": "work@example.com", "logged_out": true } }
```

`gdrive account remove` is the same operation and additionally drops the
account's alias entry from the config.

## Troubleshooting

| Symptom | Code | What to do |
|---------|------|------------|
| Never logged in, or no OAuth client configured | `AUTH_REQUIRED` (exit 2) | Run `gdrive auth`; set the client ID/secret |
| Stored token file is corrupt or truncated | `AUTH_REQUIRED` (exit 2) | Re-run `gdrive auth` for that account |
| `client_secret.json` is malformed | `AUTH_REQUIRED` (exit 2) | Re-download it, or set `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` |
| Refresh fails — token revoked or expired | `AUTH_EXPIRED` (exit 2) | Re-run `gdrive auth` for that account |
| `-a name` names an account that has no token | `ACCOUNT_NOT_FOUND` (exit 2) | `gdrive account list` to see what is authenticated |
| Drive refuses a write on a file you can only read | `PERMISSION_DENIED` (exit 1) | Not an auth problem — ask the owner or a shared-drive organizer for `writer` |
| "Request had insufficient authentication scopes" | `AUTH_REQUIRED` (exit 2) | The token predates a scope change; re-run `gdrive auth` for that account |
| Consent screen says the app is unverified | — | Add your address as a *Test user* on the consent screen |
