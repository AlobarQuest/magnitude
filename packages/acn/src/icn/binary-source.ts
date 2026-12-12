import { resolve } from 'node:path'

/** This trial fork must never substitute an unreviewed upstream engine. */
export const resolveLocalBinarySource = (explicit?: string): {
  readonly _tag: 'Installation'
  readonly path: string
} => ({
  _tag: 'Installation',
  path: explicit?.trim() || resolve(
    import.meta.dirname,
    '../../../../inference/target/development/installation.json',
  ),
})
