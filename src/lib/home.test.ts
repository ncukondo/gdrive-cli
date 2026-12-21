import { homedir } from "node:os";
import { posix, resolve, win32 } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getAccountsDir, getConfigDir } from "./auth.ts";
import { getDefaultConfigPath, loadConfig } from "./config.ts";
import { handleInit } from "../commands/init.ts";
import { isFixedPath } from "./home.ts";
import { createFakeFs } from "../../tests/helpers/fake-fs.ts";

/** Where credentials are is the user's to decide, never the folder's (decision 0067). */

const system = vi.hoisted(() => {
  const state: { home?: () => string } = {};
  return state;
});

vi.mock("node:os", async (original) => {
  const os = await original<typeof import("node:os")>();
  return {
    ...os,
    homedir: () => (system.home ?? os.homedir)(),
    userInfo: () => (system.home ? { ...os.userInfo(), homedir: system.home() } : os.userInfo()),
  };
});

let savedHome: string | undefined;

beforeEach(() => {
  savedHome = process.env["HOME"];
});

afterEach(() => {
  delete system.home;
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

describe("a system with an unusual home folder", () => {
  it("is told to set HOME where it has none", () => {
    delete process.env["HOME"];
    system.home = () => {
      throw new Error("ENOENT: uv_os_get_passwd");
    };
    expect(() => getConfigDir()).toThrow(expect.objectContaining({ code: "CONFIG_ERROR" }));
    expect(() => getConfigDir()).toThrow("Set HOME");
  });

  it("is not asked to move files to where they are, where it is the root", () => {
    delete process.env["HOME"];
    system.home = () => "/";
    const secret = "/.config/gdrive-cli/client_secret.json";
    expect(loadConfig(createFakeFs({ [secret]: "{}" })).accounts).toEqual([]);
  });
});

describe("a path that means the same place wherever a command is run", () => {
  it.each(["C:\\Users\\me", "C:/Users/me", "C:\\", "\\\\server\\share\\me", "//server/share/me"])(
    "is %s on Windows",
    (path) => {
      expect(isFixedPath(path, win32)).toBe(true);
    },
  );

  // The first four are on whichever drive is current.
  it.each(["\\", "/", "\\Users\\me", "/home/me", "C:", "C:me", "me", "."])(
    "is not %s on Windows",
    (path) => {
      expect(isFixedPath(path, win32)).toBe(false);
    },
  );

  it("is anything from the root elsewhere", () => {
    expect(isFixedPath("/home/me", posix)).toBe(true);
    expect(isFixedPath("/", posix)).toBe(true);
    expect(isFixedPath("me", posix)).toBe(false);
  });
});

describe("credentials an earlier version left at the root of the drive", () => {
  const old = "/.config/gdrive-cli/accounts/me@gmail.com.json";

  it("stop a command that would otherwise find no account, and name both places", () => {
    delete process.env["HOME"];
    const load = () => loadConfig(createFakeFs({ [old]: "{}" }));
    expect(load).toThrow(expect.objectContaining({ code: "CONFIG_ERROR" }));
    expect(load).toThrow(`Found ${resolve("/.config/gdrive-cli")},`);
    expect(load).toThrow(`belong in ${resolve(getConfigDir())}.`);
  });

  it("still do so where the new place holds a config and no accounts", () => {
    delete process.env["HOME"];
    const fs = createFakeFs({ [old]: "{}", [getDefaultConfigPath()]: "" });
    expect(() => loadConfig(fs)).toThrow(expect.objectContaining({ code: "CONFIG_ERROR" }));
  });

  it("stop `init`, which would otherwise start again without them", async () => {
    delete process.env["HOME"];
    const fs = createFakeFs({ [old]: "{}" });
    const init = handleInit({
      fs,
      listAccounts: () => [],
      path: getDefaultConfigPath(),
      format: "text",
      quiet: false,
      write: () => {},
    });
    await expect(init).rejects.toMatchObject({ code: "CONFIG_ERROR" });
    expect(fs.existsSync(getDefaultConfigPath())).toBe(false);
  });

  it.each(["client_secret.json", "config.toml"])("are found by %s alone", (name) => {
    delete process.env["HOME"];
    const fs = createFakeFs({ [`/.config/gdrive-cli/${name}`]: "" });
    expect(() => loadConfig(fs)).toThrow(expect.objectContaining({ code: "CONFIG_ERROR" }));
  });

  it("are gone once they were moved as told, though the empty folder is left", () => {
    delete process.env["HOME"];
    const fs = createFakeFs({ [`${getConfigDir()}/client_secret.json`]: "{}" });
    fs.mkdirSync("/.config/gdrive-cli");
    expect(loadConfig(fs).accounts).toEqual([]);
  });

  it("are found where $HOME is empty, which is no home folder either", () => {
    process.env["HOME"] = "";
    expect(() => loadConfig(createFakeFs({ [old]: "{}" }))).toThrow("Found ");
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
