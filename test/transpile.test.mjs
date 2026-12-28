/**
 * @file Verifies transpilation with the pinned oscal-metaschema-docbook mapping against NIST's published OSCAL examples
 * (usnistgov/oscal-content v1.6.0, pinned in oscal-content.lock.json). Each example's observed outcome is pinned: the
 * documents that convert, and the open clash or identity limit that refuses the others.
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { metadata as componentMetadata } from 'oscal-metaschema-typescript-v1.2.3/v1.2.3/component'
import { metadata as sspMetadata } from 'oscal-metaschema-typescript-v1.2.3/v1.2.3/ssp'
import { transpile, TranspileError } from '../src/transpile.mjs'
import { compileValidator, loadSchema } from '../src/validation.mjs'

const ROOT = new URL('../', import.meta.url)
const lock = JSON.parse(readFileSync(new URL('oscal-content.lock.json', ROOT), 'utf8'))
const RNG = fileURLToPath(new URL('vendor/docbook/5.0/docbook.rng', ROOT))

/**
 * The mapping text and NIST JSON Schema validator for a model.
 * @param {'component' | 'ssp'} model - Package export name.
 * @param {object} metadata - The model's metadata.
 * @returns {Promise<{mappingText: string, validate: Function}>} Model inputs.
 */
async function modelInputs(model, metadata) {
  return {
    mappingText: readFileSync(fileURLToPath(import.meta.resolve(`oscal-metaschema-docbook/mappings/v1.2.3/${model}.json`)), 'utf8'),
    validate: compileValidator(await loadSchema(`oscal-metaschema-typescript-v1.2.3/v1.2.3/${model}.schema.json`, metadata.schema)),
  }
}
const models = { 'component-definition': await modelInputs('component', componentMetadata), 'system-security-plan': await modelInputs('ssp', sspMetadata) }

/**
 * A pinned NIST example's bytes, checked against the lock.
 * @param {string} name - File name, such as `ssp-example.json`.
 * @returns {Buffer} Bytes.
 */
function example(name) {
  const entry = lock.sources.find((source) => source.path.endsWith(`/${name}`))
  assert.ok(entry, `${name} is not in oscal-content.lock.json`)
  const bytes = readFileSync(new URL(entry.path, ROOT))
  assert.equal(createHash('sha256').update(bytes).digest('hex'), entry.sha256, `${entry.path} does not match the lock`)
  return bytes
}

/**
 * Transpile JSON with the mapping for its root.
 * @param {Buffer | string} source - Document.
 * @returns {{xml: string, map: object}} Result.
 */
function run(source) {
  const root = Object.keys(JSON.parse(source.toString())).find((key) => key !== '$schema')
  return transpile({ source, ...models[root] })
}

/**
 * Whether jing is on the path, to validate output against the DocBook 5.0 schema.
 * @returns {boolean} True when available.
 */
function hasJing() {
  try { execFileSync('jing', [], { stdio: 'ignore' }) } catch (error) { return error.code !== 'ENOENT' }
  return true
}

/**
 * Validate DocBook against the vendored DocBook 5.0 RELAX NG schema; throws with jing's report.
 * @param {string} xml - Document.
 * @returns {void}
 */
function assertDocBook(xml) {
  const folder = mkdtempSync(join(tmpdir(), 'oscal-docbook-'))
  try {
    writeFileSync(join(folder, 'out.xml'), xml)
    execFileSync('jing', [RNG, join(folder, 'out.xml')])
  } finally { rmSync(folder, { recursive: true, force: true }) }
}

/**
 * The value at a JSON Pointer.
 * @param {unknown} value - Document.
 * @param {string} pointer - Pointer.
 * @returns {unknown} Value.
 */
function at(value, pointer) {
  return pointer.split('/').slice(1).reduce((node, token) => node[token.replaceAll('~1', '/').replaceAll('~0', '~')], value)
}

test('the vendored NIST examples match oscal-content.lock.json', () => {
  for (const entry of lock.sources) assert.equal(createHash('sha256').update(readFileSync(new URL(entry.path, ROOT))).digest('hex'), entry.sha256, entry.path)
})

test('NIST ifa_ssp-example becomes a valid DocBook article with every value accounted for', { skip: !hasJing() && 'jing is not installed' }, () => {
  const source = example('ifa_ssp-example.json')
  const document = JSON.parse(source)
  const { xml, map } = run(source)
  assertDocBook(xml)
  assert.match(xml, /<info><title>IFA GoodRead System Security Plan<\/title><pubdate>2023-05-19T14:46:54-04:00<\/pubdate><\/info>/u)
  for (const [id, pointer] of Object.entries(map.ids)) assert.notEqual(at(document, pointer), undefined, `${id} binds ${pointer}`)
  assert.equal(map.accounting['/system-security-plan/uuid'], 'xml:id')
})

test('NIST ifa_ssp-example: values NIST checks against an index are references; others are reported', () => {
  const { xml, map } = run(example('ifa_ssp-example.json'))
  assert.match(xml, /<xref linkend="oscal-role-owner"\/>/u)
  assert.equal(Object.values(map.accounting).filter((how) => how === 'reference').length, 10)
  // NIST's index of organization parties is conditional, so it has no anchor and the value prints as authored.
  assert.deepEqual([...new Set(map.unresolved.map((ref) => ref.index))], ['index-metadata-party-organizations-uuid'])
})

test('NIST ifa_ssp-example: open clashes are applied provisionally or reported as undecided', () => {
  const { map } = run(example('ifa_ssp-example.json'))
  const used = new Set(map.provisional.map((use) => use.clash))
  for (const clash of ['order:oscal-metadata:assembly:metadata', 'order:oscal-ssp:assembly:system-implementation'])
    assert.ok(used.has(clash), clash)
  // The system-user and authorized-privilege titles are decided name fields (review proposal name-fields-title).
  assert.ok(![...used].some((clash) => clash.startsWith('name-field:')), [...used].join(', '))
  assert.deepEqual(map.undecided, [])
})

for (const name of ['ssp-example.json', 'ifa_ssp.json', 'oscal_leveraged-example_ssp.json', 'oscal_leveraging-example_ssp.json', 'example-component.json']) {
  test(`NIST ${name} is refused at the open clash for resource remarks`, () => {
    assert.throws(() => run(example(name)), (error) => error instanceof TranspileError && error.code === 'clash.open' &&
      error.clash === 'placement:oscal-metadata:assembly:back-matter/assembly:resource#remarks')
  })
}

test('NIST ssp-example without its resource remarks converts, with the bibliography provisional treatments', { skip: !hasJing() && 'jing is not installed' }, () => {
  // The example with one member removed, to reach the provisional bibliography treatments past the open remarks clash.
  const document = JSON.parse(example('ssp-example.json'))
  for (const resource of document['system-security-plan']['back-matter'].resources) delete resource.remarks
  const { xml, map } = run(JSON.stringify(document))
  assertDocBook(xml)
  const used = new Set(map.provisional.map((use) => use.clash))
  // The resource title is a decided match (review proposal resource-title), no longer a provisional treatment.
  assert.ok(!used.has('placement:oscal-metadata:assembly:back-matter/assembly:resource#title'))
  assert.match(xml, /<biblioentry [^>]*><title xml:id="[^"]*--title">Enterprise Logging and Auditing System Security Plan<\/title>/u)
  assert.ok(used.has('placement:oscal-metadata:assembly:back-matter/assembly:resource/assembly:rlink#@media-type'))
  assert.match(xml, /<bibliomisc><phrase role="label">Media Type<\/phrase>: /u)
})

test('NIST example-component-definition is refused: two statements share one uuid, which cannot be two xml:id values', () => {
  assert.throws(() => run(example('example-component-definition.json')), (error) => error.code === 'identity.duplicate-uuid' &&
    /implemented-requirements\/1\/statements\/0/u.test(error.pointer))
})

test('a document the NIST schema rejects is refused before transpiling', () => {
  const document = JSON.parse(example('ifa_ssp-example.json'))
  delete document['system-security-plan'].metadata.version
  assert.throws(() => run(JSON.stringify(document)), (error) => error.code === 'source.json-schema')
})
