import { homedir } from "node:os";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getAccountsDir, getConfigDir } from "./auth.ts";
import { getDefaultConfigPath, loadConfig } from "./config.ts";
import { createFakeFs } from "../../tests/helpers/fake-fs.ts";

/** Where credentials are is the user's to decide, never the folder's (decision 0067). */

let savedHome: string | undefined;

beforeEach(() => {
  savedHome = process.env["HOME"];
});

afterEach(() => {
  if (savedHome === undefined) delete process.env["HOME"];
  else process.env["HOME"] = savedHome;
});

describe("the home folder", () => {
  it("is $HOME where that is set", () => {
    process.env["HOME"] = "/home/test";
    expect(getConfigDir()).toBe("/home/test/.config/gdrive-cli");
    expect(getDefaultConfigPath()).toBe("/home/test/.config/gdrive-cli/config.toml");
  });

  it.each([undefined, ""])("is the system's own answer where $HOME is %j", (home) => {
    delete process.env["HOME"];
    const expected = `${homedir()}/.config/gdrive-cli`;
    if (home !== undefined) process.env["HOME"] = home;
    expect(getConfigDir()).toBe(expected);
    expect(getDefaultConfigPath()).toBe(`${expected}/config.toml`);
  });

  it("is refused where it would depend on the current folder", () => {
    process.env["HOME"] = "somewhere";
    expect(() => getConfigDir()).toThrow(expect.objectContaining({ code: "CONFIG_ERROR" }));
  });
});

describe("credentials an earlier version left at the root of the drive", () => {
  const old = "/.config/gdrive-cli/accounts/me@gmail.com.json";

  it("stop a command that would otherwise find no account, and name both places", () => {
    delete process.env["HOME"];
    const load = () => loadConfig(createFakeFs({ [old]: "{}" }));
    expect(load).toThrow(expect.objectContaining({ code: "CONFIG_ERROR" }));
    expect(load).toThrow("/.config/gdrive-cli");
    expect(load).toThrow(getConfigDir());
  });

  it("are passed over once there are accounts in the new place", () => {
    delete process.env["HOME"];
    const fs = createFakeFs({ [old]: "{}", [`${getAccountsDir()}/me@gmail.com.json`]: "{}" });
    expect(loadConfig(fs).accounts).toEqual([]);
  });

  it("are nobody's concern where $HOME is set, since it was always used", () => {
    process.env["HOME"] = "/home/test";
    expect(loadConfig(createFakeFs({ [old]: "{}" })).accounts).toEqual([]);
  });
});
