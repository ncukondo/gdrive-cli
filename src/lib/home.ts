import { homedir, userInfo } from "node:os";
import { isAbsolute, resolve } from "node:path";
import { AppError } from "../types/index.ts";
import type { FsAdapter } from "./fs.ts";

/**
 * Where paths pointed before 0.12.0 when `HOME` was unset, as it normally is on
 * Windows: the root of whichever drive the command was run on.
 */
const OLD_CONFIG_DIR = "/.config/gdrive-cli";

/**
 * The user's home folder. Everything the CLI trusts is under it, so it never
 * depends on the folder or drive a command is run in (decision 0067 §1).
 */
export function getHomeDir(): string {
  // `homedir()` repeats an empty `HOME`; `userInfo()` asks the system.
  const home = process.env["HOME"] || homedir() || userInfo().homedir;
  if (!isAbsolute(home)) {
    throw new AppError("CONFIG_ERROR", `The home folder "${home}" is not a full path. Set HOME.`);
  }
  return home.replace(/[\\/]+$/, "");
}

/**
 * Fails where an earlier version left its files on this drive and there are no
 * accounts in the home folder yet. They are named and not used: whoever prepared
 * the drive can put them there too (decision 0067 §2).
 */
export function refuseOldLocation(fs: Pick<FsAdapter, "existsSync">): void {
  if (process.env["HOME"]) return;
  const current = `${getHomeDir()}/.config/gdrive-cli`;
  if (fs.existsSync(`${current}/accounts`) || !fs.existsSync(OLD_CONFIG_DIR)) return;
  throw new AppError(
    "CONFIG_ERROR",
    `Found ${resolve(OLD_CONFIG_DIR)}, where gdrive 0.11.1 and earlier kept its files when HOME ` +
      `was not set. They now belong in ${resolve(current)}. If you logged in on this drive ` +
      `yourself, move that folder there. If the drive is somebody else's, do not: run gdrive ` +
      `from another drive.`,
  );
}
