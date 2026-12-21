#!/usr/bin/env bun
/**
 * Checks that a built `gdrive` does the same thing whatever folder it is run in
 * (decision 0065 §2). It runs the command in an empty folder and in folders
 * holding the files Bun reads on its own, and compares. It needs no account and
 * no network.
 *
 * The suite calls `folderEffects`; CI and the release job run this file against
 * what they are about to ship.
 *
 * Usage: `bun scripts/check-folder.ts <command> [args…]`, for example
 * `bun scripts/check-folder.ts out/gdrive-linux-x64`.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

/** The names Bun looks for, each with a `NODE_ENV` under which it does. */
const DOTENV_FILES = [
  { name: ".env", nodeEnv: undefined },
  { name: ".env.local", nodeEnv: undefined },
  { name: ".env.development", nodeEnv: "development" },
  { name: ".env.development.local", nodeEnv: "development" },
  { name: ".env.production", nodeEnv: "production" },
  { name: ".env.production.local", nodeEnv: "production" },
  { name: ".env.test", nodeEnv: "test" },
  { name: ".env.test.local", nodeEnv: "test" },
];

/** Reads its configuration and prints it, without an account or a request. */
const SUBCOMMAND = ["account", "list"];

/** The exit status and everything printed, as one string to compare. */
function outcome(
  program: string,
  args: string[],
  options: { cwd: string; env: NodeJS.ProcessEnv },
): Promise<string> {
  return new Promise((done, fail) => {
    const child = spawn(program, args, { ...options, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += String(chunk)));
    child.stderr.on("data", (chunk) => (stderr += String(chunk)));
    child.on("error", fail);
    child.on("close", (status) => done(`exit ${status}\n${stdout}${stderr}`));
  });
}

/** What the files in the current folder changed about `command`; empty is a pass. */
export async function folderEffects(command: string[]): Promise<string[]> {
  const [program, ...args] = command.map((part) => (existsSync(part) ? resolve(part) : part));
  if (program === undefined) throw new Error("no command to check");

  const root = mkdtempSync(join(tmpdir(), "gdrive-folder-"));
  try {
    const folder = (name: string): string => {
      const path = join(root, name);
      mkdirSync(path);
      return path;
    };

    const baseEnv: NodeJS.ProcessEnv = { ...process.env, HOME: folder("home") };
    // A variable that is already set wins over `.env`, and would hide it.
    for (const name of Object.keys(baseEnv)) {
      if (name === "NODE_ENV" || name.startsWith("GDRIVE_CLI_")) delete baseEnv[name];
    }
    const runIn = (cwd: string, extra: NodeJS.ProcessEnv = {}): Promise<string> =>
      outcome(program, [...args, ...SUBCOMMAND], { cwd, env: { ...baseEnv, ...extra } });

    const expected = await runIn(folder("empty"));
    if (!expected.startsWith("exit 0\n")) {
      throw new Error(`${command.join(" ")} fails in an empty folder: ${expected}`);
    }

    const bunfig = async (): Promise<string[]> => {
      const cwd = folder("bunfig");
      const ran = join(root, "ran");
      writeFileSync(join(cwd, "bunfig.toml"), 'preload = ["./preload.ts"]\n');
      writeFileSync(
        join(cwd, "preload.ts"),
        `require("node:fs").writeFileSync(${JSON.stringify(ran)}, "");\n`,
      );
      const same = (await runIn(cwd)) === expected;
      return same && !existsSync(ran) ? [] : ["bunfig.toml is read"];
    };

    const dotenv = DOTENV_FILES.map(async ({ name, nodeEnv }) => {
      const cwd = folder(`with${name}`);
      writeFileSync(join(cwd, name), "GDRIVE_CLI_FORMAT=from-dotenv\n");
      const same = (await runIn(cwd, nodeEnv ? { NODE_ENV: nodeEnv } : {})) === expected;
      return same ? [] : [`${name} is read`];
    });

    // allSettled, so that no run is still using a folder when it is removed.
    const settled = await Promise.allSettled([bunfig(), ...dotenv]);
    return settled.flatMap((result) => {
      if (result.status === "rejected") throw result.reason;
      return result.value;
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const command = process.argv.slice(2);
  if (command.length === 0) {
    process.stderr.write("usage: bun scripts/check-folder.ts <command> [args…]\n");
    process.exit(2);
  }
  const effects = await folderEffects(command);
  if (effects.length > 0) {
    process.stderr.write(`${command.join(" ")} is configured by the folder it runs in:\n`);
    for (const effect of effects) process.stderr.write(`  ${effect}\n`);
    process.exit(1);
  }
  process.stdout.write(`${command.join(" ")} ignores the folder it runs in.\n`);
}
