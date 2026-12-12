import { afterEach, describe, expect, it } from "bun:test"
import { access, chmod, mkdir, mkdtemp, readFile, rm, stat, symlink, writeFile } from "node:fs/promises"
import { constants } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { prepareTrial, trialEnvironment } from "./trial"

const temporary: string[] = []
afterEach(async () => { await Promise.all(temporary.splice(0).map(root => rm(root, { recursive: true, force: true }))) })

const fixture = async (): Promise<string> => {
  const root = await mkdtemp(join(tmpdir(), "magnitude-trial-"))
  temporary.push(root)
  for (const file of ["inference/target/development/installation.json", "inference/target/development/bin/magnitude-inference", "web/dist/index.html", `packages/daemon-management/dist/native/darwin-${process.arch}/desktop-host.node`]) {
    const path = join(root, file)
    await mkdir(join(path, ".."), { recursive: true })
    await writeFile(path, file.endsWith("installation.json") ? "{}" : "fixture")
    if (file.endsWith("magnitude-inference")) await chmod(path, 0o700)
  }
  return root
}

describe("local trial launcher", () => {
  it("drops credentials and runtime injection variables from the child environment", () => {
    const environment = trialEnvironment("/checkout", "/trusted/bun", {
      HOME: "/home/devon", PATH: "/usr/bin", LANG: "en_US.UTF-8", BWS_ACCESS_TOKEN: "private", GITHUB_TOKEN: "private",
      ANTHROPIC_API_KEY: "private", NODE_OPTIONS: "--require=hostile", BUN_OPTIONS: "hostile", MAGNITUDE_ICN_PATH: "/unreviewed",
    })
    expect(environment).toEqual({ HOME: "/home/devon", PATH: "/usr/bin", LANG: "en_US.UTF-8",
      MAGNITUDE_BUN_PATH: "/trusted/bun", MAGNITUDE_ICN_PATH: "/checkout/inference/target/development/installation.json",
      MAGNITUDE_DEV_DATA_DIR: "/checkout/.trial-data", MAGNITUDE_DEV_PORT: "11101", MAGNITUDE_WEB_DIST: "/checkout/web/dist", OTEL_SDK_DISABLED: "true" })
  })

  it("creates a private local-only config and preserves unrelated trial settings", async () => {
    const root = await fixture()
    await mkdir(join(root, ".trial-data"))
    await writeFile(join(root, ".trial-data/config.json"), JSON.stringify({ appearance: "dark", autoDownloadUpdates: true, network: { enabled: true, apiKey: "existing" } }))
    await prepareTrial(root)
    const config = JSON.parse(await readFile(join(root, ".trial-data/config.json"), "utf8"))
    expect(config).toEqual({ appearance: "dark", autoDownloadUpdates: false, network: { enabled: false, bind: "127.0.0.1", requireApiKey: true, apiKey: "existing" } })
    expect((await stat(join(root, ".trial-data/config.json"))).mode & 0o777).toBe(0o600)
    await expect(access(join(root, ".magnitude/config.json"), constants.F_OK)).rejects.toThrow()
  })

  it("fails before creating state if the native engine is missing", async () => {
    const root = await fixture()
    await rm(join(root, "inference/target/development/bin/magnitude-inference"))
    await expect(prepareTrial(root)).rejects.toThrow("bun run icn:build:release")
    await expect(access(join(root, ".trial-data"))).rejects.toThrow()
  })

  it("does not replace malformed existing configuration", async () => {
    const root = await fixture()
    await mkdir(join(root, ".trial-data"))
    await writeFile(join(root, ".trial-data/config.json"), "invalid")
    await expect(prepareTrial(root)).rejects.toThrow("Invalid trial configuration")
    expect(await readFile(join(root, ".trial-data/config.json"), "utf8")).toBe("invalid")
  })

  it("rejects a linked trial data directory", async () => {
    const root = await fixture()
    const target = await mkdtemp(join(tmpdir(), "magnitude-trial-target-"))
    temporary.push(target)
    await symlink(target, join(root, ".trial-data"))
    await expect(prepareTrial(root)).rejects.toThrow("must not be a symbolic link")
    await expect(access(join(target, "config.json"))).rejects.toThrow()
  })
})
