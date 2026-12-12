import { afterEach, expect, test } from 'bun:test'
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { downloadRg } from './download'

const fetch = globalThis.fetch
const directories: string[] = []
afterEach(async () => {
  globalThis.fetch = fetch
  await Promise.all(directories.splice(0).map(directory => rm(directory, { recursive: true, force: true })))
})

test('rejects a tampered archive before writing or extracting it', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'magnitude-ripgrep-test-'))
  directories.push(directory)
  const source = await mkdtemp(join(tmpdir(), 'magnitude-ripgrep-payload-'))
  directories.push(source)
  await writeFile(join(source, 'rg'), 'tampered executable')
  const archive = join(source, 'payload.tar.gz')
  const tar = Bun.spawn(['tar', '-czf', archive, '-C', source, 'rg'])
  expect(await tar.exited).toBe(0)
  const bytes = await Bun.file(archive).arrayBuffer()
  globalThis.fetch = Object.assign(async () => new Response(bytes), { preconnect: fetch.preconnect })
  await expect(downloadRg(directory, 'aarch64-apple-darwin')).rejects.toThrow('SHA-256 mismatch')
  expect(await readdir(directory)).toEqual([])
})

test('rejects an unreviewed target without making a network request', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'magnitude-ripgrep-test-'))
  directories.push(directory)
  let requests = 0
  globalThis.fetch = Object.assign(async () => {
    requests++
    return new Response('unreviewed archive')
  }, { preconnect: fetch.preconnect })
  await expect(downloadRg(directory, 'unreviewed-platform')).rejects.toThrow('No reviewed SHA-256')
  expect(requests).toBe(0)
})
