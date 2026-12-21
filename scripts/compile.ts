#!/usr/bin/env bun
/**
 * The one place a binary is compiled (decision 0065 §1): `build:bin` runs this
 * file and `build-release.ts` imports it, so what is true of one is true of the
 * other.
 *
 * Usage: `bun scripts/compile.ts <outfile>` — for this machine's platform.
 */
import { execFileSync } from "node:child_process";

const ENTRY = "src/index.ts";

/**
 * A binary Bun compiles otherwise reads `bunfig.toml` and `.env` from the folder
 * it is run in (decision 0065).
 */
const NO_AUTOLOAD = ["--no-compile-autoload-bunfig", "--no-compile-autoload-dotenv"];

/** Compiles the CLI to `outfile`, for `target` or else for this machine. */
export function compile(outfile: string, target?: string): void {
  const args = ["build", ENTRY, "--compile", ...NO_AUTOLOAD, "--outfile", outfile];
  if (target !== undefined) args.push(`--target=${target}`);
  execFileSync("bun", args, { stdio: "inherit" });
}

if (import.meta.main) {
  const [outfile] = process.argv.slice(2);
  if (outfile === undefined) {
    process.stderr.write("usage: bun scripts/compile.ts <outfile>\n");
    process.exit(2);
  }
  compile(outfile);
}
