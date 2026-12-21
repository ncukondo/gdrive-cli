import { execFile, execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { folderEffects } from "../../scripts/check-folder.ts";

/**
 * A command is run in folders whose contents came from somewhere else, so
 * nothing in one may configure it beyond `./gdrive-cli.toml` (decision 0065).
 *
 * This compiles and runs a real binary, because the behaviour is Bun's: neither
 * our source nor the flags we pass would show a change in it.
 */

const TIMEOUT = 60_000;

let dir: string;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "gdrive-binary-"));
  const bun = (args: string[]) => promisify(execFile)("bun", args);
  await Promise.all([
    bun(["scripts/compile.ts", join(dir, "gdrive")]),
    // The state the check exists to catch, asked for by name.
    bun([
      "build",
      "src/index.ts",
      "--compile",
      "--compile-autoload-bunfig",
      "--compile-autoload-dotenv",
      "--outfile",
      join(dir, "autoloading"),
    ]),
  ]);
}, TIMEOUT);

afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("the binary and the folder it is run in", () => {
  it("does the same thing whatever the folder holds", { timeout: TIMEOUT }, async () => {
    expect(await folderEffects([join(dir, "gdrive")])).toEqual([]);
  });

  /** Otherwise a check that looks in the wrong place passes for ever. */
  it("would be caught reading either file", { timeout: TIMEOUT }, async () => {
    const effects = await folderEffects([join(dir, "autoloading")]);
    expect(effects).toEqual([
      "bunfig.toml is read",
      ".env is read",
      ".env.local is read",
      ".env.development is read",
      ".env.development.local is read",
      ".env.production is read",
      ".env.production.local is read",
      ".env.test is read",
      ".env.test.local is read",
    ]);
  });

  it("still takes its settings from the real environment", { timeout: TIMEOUT }, () => {
    const home = join(dir, "home");
    mkdirSync(home);
    const run = (format: string): string =>
      execFileSync(join(dir, "gdrive"), ["account", "list"], {
        cwd: home,
        env: { ...process.env, HOME: home, GDRIVE_CLI_FORMAT: format },
        encoding: "utf8",
      });
    expect(run("json")).toContain('"success"');
    expect(run("text")).not.toContain('"success"');
  });
});
