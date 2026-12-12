import { expect, test } from 'vitest'
import { resolve } from 'node:path'
import { resolveLocalBinarySource } from './binary-source'

test('uses the explicitly selected local engine installation', () => {
  expect(resolveLocalBinarySource(' /reviewed/installation.json ')).toEqual({
    _tag: 'Installation', path: '/reviewed/installation.json',
  })
})

test('requires the checkout engine when no override is supplied', () => {
  expect(resolveLocalBinarySource()).toEqual({
    _tag: 'Installation',
    path: resolve(import.meta.dirname, '../../../../inference/target/development/installation.json'),
  })
})

test('treats a blank override as the local checkout installation', () => {
  expect(resolveLocalBinarySource('  ')).toEqual(resolveLocalBinarySource())
})
