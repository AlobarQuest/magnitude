import { afterEach, describe, expect, it } from "vitest"
import { BunContext } from "@effect/platform-bun"
import { Effect, Option } from "effect"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { makeUpdatePreferences } from "./update-preferences"

const temporary: string[] = []
afterEach(async () => { await Promise.all(temporary.splice(0).map(root => rm(root, { recursive: true, force: true }))) })

const readPreference = async (contents?: string) => {
  const root = await mkdtemp(join(tmpdir(), "magnitude-update-preference-"))
  temporary.push(root)
  if (contents !== undefined) await writeFile(join(root, "config.json"), contents)
  return Effect.runPromise(makeUpdatePreferences(root).pipe(Effect.flatMap(preferences => preferences.read), Effect.provide(BunContext.layer)))
}

describe("fork trial update defaults", () => {
  it("does not auto-download when the configuration is missing", async () => {
    expect((await readPreference()).autoDownload).toBe(false)
  })
  it("does not auto-download when the preference is absent", async () => {
    expect((await readPreference("{}")).autoDownload).toBe(false)
  })
  it("retains explicit preferences and version pins", async () => {
    const preference = await readPreference(JSON.stringify({ autoDownloadUpdates: true, pinnedVersion: "0.3.20" }))
    expect(preference.autoDownload).toBe(true)
    expect(Option.getOrUndefined(preference.pinnedVersion)).toBe("0.3.20")
  })
})
