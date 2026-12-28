/** @file Verifies transpilation with the pinned oscal-metaschema-docbook mapping: treatments, references, provisional clashes, refusals and accounting. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { metadata } from 'oscal-metaschema-typescript-v1.2.3/v1.2.3/component'
import { transpile, TranspileError } from '../src/transpile.mjs'
import { compileValidator, loadSchema } from '../src/validation.mjs'

const mappingText = readFileSync(fileURLToPath(import.meta.resolve('oscal-metaschema-docbook/mappings/v1.2.3/component.json')), 'utf8')
const validate = compileValidator(await loadSchema('oscal-metaschema-typescript-v1.2.3/v1.2.3/component.schema.json', metadata.schema))
const RNG = fileURLToPath(new URL('../vendor/docbook/5.0/docbook.rng', import.meta.url))

/**
 * A schema-valid component-definition, optionally changed.
 * @param {(definition: object) => void} [change] - Changes the component-definition object in place.
 * @returns {string} JSON text.
 */
function document(change = () => {}) {
  const definition = {
    uuid: '11111111-1111-4111-8111-111111111111',
    metadata: {
      title: 'Example *component* definition',
      'last-modified': '2026-12-28T00:00:00+10:00',
      version: '1.0.0',
      'oscal-version': '1.2.3',
      roles: [{ id: 'owner', title: 'Owner' }],
      parties: [{ uuid: '22222222-2222-4222-8222-222222222222', type: 'organization', name: 'Example Organisation' }],
      'responsible-parties': [{ 'role-id': 'owner', 'party-uuids': ['22222222-2222-4222-8222-222222222222'] }],
    },
    'back-matter': {
      resources: [{ uuid: '33333333-3333-4333-8333-333333333333', title: 'Terms of reference', description: 'The adopted terms.', rlinks: [{ href: 'https://example.org/terms', 'media-type': 'text/html' }] }],
    },
  }
  change(definition)
  return JSON.stringify({ 'component-definition': definition })
}

/**
 * Transpile a document with the component mapping.
 * @param {string} source - JSON text.
 * @returns {{xml: string, map: object}} Result.
 */
const run = (source) => transpile({ source, mappingText, validate })

/**
 * Whether jing is on the path, to validate output against the DocBook 5.0 schema.
 * @returns {boolean} True when available.
 */
function hasJing() {
  try { execFileSync('jing', [], { stdio: 'ignore' }) } catch (error) { return error.status !== undefined && error.code !== 'ENOENT' }
  return true
}

test('a component-definition becomes a valid DocBook article with every value accounted for', { skip: !hasJing() && 'jing is not installed' }, () => {
  const { xml, map } = run(document())
  const folder = mkdtempSync(join(tmpdir(), 'oscal-docbook-'))
  try {
    writeFileSync(join(folder, 'out.xml'), xml)
    execFileSync('jing', [RNG, join(folder, 'out.xml')])
  } finally { rmSync(folder, { recursive: true, force: true }) }
  assert.match(xml, /<article [^>]*xml:id="oscal-11111111-1111-4111-8111-111111111111"/u)
  assert.match(xml, /<info><title>Example <emphasis>component<\/emphasis> definition<\/title><\/info>/u)
  assert.equal(map.ids['oscal-33333333-3333-4333-8333-333333333333'], '/component-definition/back-matter/resources/0')
  assert.equal(map.accounting['/component-definition/uuid'], 'xml:id')
  assert.equal(map.accounting['/component-definition/metadata/title'], 'printed')
})

test('a value NIST checks against an index is a reference to its target', () => {
  const { xml, map } = run(document())
  assert.match(xml, /<xref linkend="oscal-role-owner"\/>/u)
  assert.match(xml, /<xref linkend="oscal-22222222-2222-4222-8222-222222222222"\/>/u)
  assert.equal(map.accounting['/component-definition/metadata/responsible-parties/0/role-id'], 'reference')
})

test('open clashes with a provisional treatment are applied and reported', () => {
  const { xml, map } = run(document((d) => { d.metadata.remarks = 'After the sections.' }))
  const clashes = new Set(map.provisional.map((use) => use.clash))
  assert.ok(clashes.has('order:oscal-metadata:assembly:metadata'))
  assert.ok(clashes.has('placement:oscal-metadata:assembly:back-matter/assembly:resource#title'))
  assert.match(xml, /<bibliomisc><phrase role="label">Media Type<\/phrase>: <phrase xml:id="[^"]+"><phrase role="string">text\/html<\/phrase><\/phrase><\/bibliomisc>/u)
  assert.match(xml, /<section xml:id="[^"]+--metadata--remarks"><title>Remarks<\/title><para>After the sections.<\/para><\/section>/u)
})

test('a document reaching an open clash without a provisional treatment is refused', () => {
  const withHashes = document((d) => { d['back-matter'].resources[0].rlinks[0].hashes = [{ algorithm: 'SHA-256', value: 'a'.repeat(64) }] })
  assert.throws(() => run(withHashes), (error) => error instanceof TranspileError && error.code === 'clash.open' && /rlink#hashes/u.test(error.clash))
  const withList = document((d) => { d['back-matter'].resources[0].description = '- one\n- two' })
  assert.throws(() => run(withList), (error) => error.code === 'clash.open' && /resource#description/u.test(error.clash))
})

test('an internal link that names no object fails', () => {
  const source = document((d) => { d.metadata.remarks = 'See [the terms](#44444444-4444-4444-8444-444444444444).' })
  assert.throws(() => run(source), (error) => error.code === 'links.resolve-or-fail')
})

test('a document the NIST schema rejects is refused before transpiling', () => {
  assert.throws(() => run(document((d) => { delete d.metadata.version })), (error) => error.code === 'source.json-schema')
})
