import { constants } from "node:fs"
import { access, chmod, lstat, mkdir, readFile, rename, writeFile } from "node:fs/promises"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

type Environment = Readonly<Record<string, string | undefined>>
const inheritedVariables = ["HOME", "PATH", "TMPDIR", "USER", "LOGNAME", "LANG", "LC_ALL", "LC_CTYPE", "TERM"]
const missing = (error: unknown): boolean => error instanceof Error && "code" in error && error.code === "ENOENT"

/** Keep shell credentials and runtime injection options out of the trial's child processes. */
export const trialEnvironment = (root: string, bun: string, inherited: Environment): Record<string, string> => {
  const environment: Record<string, string> = {}
  for (const name of inheritedVariables) {
    const value = inherited[name]
    if (value !== undefined) environment[name] = value
  }
  return { ...environment, MAGNITUDE_BUN_PATH: bun,
    MAGNITUDE_ICN_PATH: join(root, "inference/target/development/installation.json"),
    MAGNITUDE_DEV_DATA_DIR: join(root, ".trial-data"), MAGNITUDE_DEV_PORT: "11101",
    MAGNITUDE_WEB_DIST: join(root, "web/dist"), OTEL_SDK_DISABLED: "true" }
}

const requireBuild = async (path: string, command: string, executable = false): Promise<void> => {
  try { await access(path, executable ? constants.X_OK : constants.R_OK) }
  catch { throw new Error(`Missing trial build: ${path}. Run ${command} from this checkout.`) }
}

const rejectSymbolicLink = async (path: string): Promise<void> => {
  try {
    if ((await lstat(path)).isSymbolicLink()) throw new Error(`Trial path must not be a symbolic link: ${path}`)
  } catch (error) { if (!missing(error)) throw error }
}

const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** Only the checkout's private profile is changed; malformed settings are never discarded. */
export const prepareTrial = async (root: string): Promise<void> => {
  await requireBuild(join(root, "inference/target/development/installation.json"), "bun run icn:build:release")
  await requireBuild(join(root, "inference/target/development/bin/magnitude-inference"), "bun run icn:build:release", true)
  await requireBuild(join(root, "web/dist/index.html"), "bun run --cwd web build")
  await requireBuild(join(root, `packages/daemon-management/dist/native/darwin-${process.arch}/desktop-host.node`), "bun packages/daemon-management/scripts/build-native.ts")
  const directory = join(root, ".trial-data")
  const path = join(directory, "config.json")
  await rejectSymbolicLink(directory)
  await mkdir(directory, { recursive: true, mode: 0o700 })
  await chmod(directory, 0o700)
  await rejectSymbolicLink(path)
  let config: Record<string, unknown> = {}
  try {
    const parsed: unknown = JSON.parse(await readFile(path, "utf8"))
    if (!object(parsed)) throw new Error("expected an object")
    config = parsed
  } catch (error) {
    if (!missing(error)) throw new Error(`Invalid trial configuration at ${path}; fix it before starting.`, { cause: error })
  }
  const network = object(config.network) ? config.network : {}
  const temporary = join(directory, `.config-${process.pid}-${crypto.randomUUID()}.json`)
  await writeFile(temporary, `${JSON.stringify({ ...config, autoDownloadUpdates: false,
    network: { ...network, enabled: false, bind: "127.0.0.1", requireApiKey: true } }, null, 2)}\n`, { mode: 0o600, flag: "wx" })
  await rename(temporary, path)
}

if (import.meta.main) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
  try {
    if (process.platform !== "darwin") throw new Error("This trial launcher is prepared for macOS only.")
    await prepareTrial(root)
    console.log("Magnitude trial: http://127.0.0.1:11101 (Ctrl+C to stop)")
    const child = Bun.spawn([process.execPath, join(root, "cli/src/index.ts"), "serve"], {
      cwd: root, env: trialEnvironment(root, process.execPath, process.env), stdin: "inherit", stdout: "inherit", stderr: "inherit",
    })
    const interrupt = () => child.kill("SIGINT")
    const terminate = () => child.kill("SIGTERM")
    process.once("SIGINT", interrupt)
    process.once("SIGTERM", terminate)
    process.exitCode = await child.exited
    process.off("SIGINT", interrupt)
    process.off("SIGTERM", terminate)
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  }
}
