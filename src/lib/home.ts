import { homedir, userInfo } from "node:os";
import nodePath from "node:path";
import { AppError } from "../types/index.ts";
import type { FsAdapter } from "./fs.ts";

/**
 * Where paths pointed before 0.12.0 when `HOME` was unset, as it normally is on
 * Windows: the root of whichever drive the command was run on.
 */
const OLD_CONFIG_DIR = "/.config/gdrive-cli";

/** What the CLI keeps there. An empty folder is only what moving these leaves. */
const OUR_FILES = ["accounts", "client_secret.json", "config.toml"];

/**
 * Whether a path means the same place from every folder and drive. On Windows
 * `isAbsolute` is not enough: it accepts `\Users\me`, which is on the current
 * drive. There the root has to name a drive or a share.
 */
export function isFixedPath(path: string, on: typeof nodePath.posix = nodePath): boolean {
  if (!on.isAbsolute(path)) return false;
  return on.sep === "/" || on.parse(path).root.length > 1;
}

/** The system's own answer. An empty `HOME` counts as unset, but `homedir()` repeats it. */
function systemHome(): string {
  try {
    return homedir() || userInfo().homedir;
  } catch {
    // A user with no entry in the password file.
    return "";
  }
}

/**
 * The user's home folder, without a trailing slash. Everything the CLI trusts is
 * under it, so it never depends on the folder or drive a command is run in
 * (decision 0067 §1).
 */
export function getHomeDir(): string {
  const home = process.env["HOME"] || systemHome();
  if (home === "") {
    throw new AppError("CONFIG_ERROR", "Cannot find your home folder. Set HOME to it.");
  }
  if (!isFixedPath(home)) {
    throw new AppError("CONFIG_ERROR", `The home folder "${home}" is not a full path. Set HOME.`);
  }
  return home.replace(/[\\/]+$/, "");
}

/**
 * Fails where an earlier version left its files on this drive and the home folder
 * has no `accounts` yet. They are named and not used: whoever prepared the drive
 * can put them there too (decision 0067 §2).
 */
export function refuseOldLocation(fs: Pick<FsAdapter, "existsSync">): void {
  if (process.env["HOME"]) return;
  const old = nodePath.resolve(OLD_CONFIG_DIR);
  const current = nodePath.resolve(`${getHomeDir()}/.config/gdrive-cli`);
  if (current === old) return;
  if (fs.existsSync(`${current}/accounts`)) return;
  if (!OUR_FILES.some((name) => fs.existsSync(`${OLD_CONFIG_DIR}/${name}`))) return;
  throw new AppError(
    "CONFIG_ERROR",
    `Found ${old}, where gdrive 0.11.1 and earlier kept its files when HOME was not set. ` +
      `They now belong in ${current}. If you logged in here yourself, move what is in the old ` +
      `folder into the new one. If somebody else prepared this drive, do not: run gdrive from ` +
      `another drive, or set HOME.`,
  );
}
