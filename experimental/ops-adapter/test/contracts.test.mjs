/** @file Tests the public library, structural schemas and CLI file/stdio boundary independently of application or publisher code. */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import test from 'node:test'
import Ajv from 'ajv/dist/2020.js'
import {
  ADAPTER_VERSION,
  COMPOSITION_PROFILE,
  composeDocBook,
  prepareOscalDocBook
} from '../src/index.mjs'
import { compositionFixture } from './fixture.mjs'

/** The explicit CLI entry is local to the independent package. */
const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url))

/** The wrapper preserves the original API, original identities and deterministic source-owned composition. */
test('exports stable implementation/profile identities and retains the original callable seam', () => {
  const request = compositionFixture()
  const before = JSON.stringify(request)
  const { version, adapterVersion, compositionProfile, ...result } = composeDocBook(request)
  assert.equal(version, '1')
  assert.equal(adapterVersion, ADAPTER_VERSION)
  assert.equal(compositionProfile, COMPOSITION_PROFILE)
  assert.deepEqual(
    result,
    prepareOscalDocBook({ publication: request.publication, title: request.title })
  )
  assert.deepEqual(composeDocBook(request), composeDocBook(structuredClone(request)))
  assert.equal(JSON.stringify(request), before)
  assert.equal(result.sourceMap.length, 2)
  assert.notEqual(result.sourceMap[0].id, result.sourceMap[1].id)
  assert.deepEqual(
    result.sourceMap.map(({ bindingId }) => bindingId),
    ['/catalog/first', '/catalog/second']
  )
  assert.equal(result.accounting.sourceOccurrences, 2)
  assert.throws(() => composeDocBook({ ...request, version: '2' }), /requires version 1/)
  assert.throws(() => composeDocBook({ ...request, tools: {} }), /requires version 1/)
  assert.throws(() => composeDocBook({ ...request, title: ' ' }), /non-empty job title/)
})

/** Package metadata and declared API identity must agree before creating an independently installable archive. */
test('keeps package and adapter implementation versions aligned', async () => {
  const metadata = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
  assert.equal(metadata.version, ADAPTER_VERSION)
  assert.equal(metadata.private, true)
})

/** Published schemas validate the independent transport shape without pretending to establish source authority. */
test('ships valid request/prepared/result schemas that match the implemented envelope', async () => {
  const ajv = new Ajv({ strict: true, allErrors: true })
  for (const name of ['prepared', 'request', 'result'])
    ajv.addSchema(
      JSON.parse(await readFile(new URL(`../schemas/${name}.schema.json`, import.meta.url), 'utf8'))
    )
  const validateRequest = ajv.getSchema('urn:oscalops:oscal-docbook:request:1')
  const validateResult = ajv.getSchema('urn:oscalops:oscal-docbook:result:1')
  const request = compositionFixture()
  assert.equal(validateRequest(request), true, JSON.stringify(validateRequest.errors))
  assert.equal(validateResult(composeDocBook(request)), true, JSON.stringify(validateResult.errors))
  assert.equal(validateRequest({ ...request, version: '2' }), false)
  assert.equal(validateRequest({ ...request, tools: {} }), false)
  const incomplete = structuredClone(request)
  delete incomplete.publication.occurrences[0].ancestorFieldIds
  assert.equal(validateRequest(incomplete), false)
  assert.throws(() => composeDocBook(incomplete), /inventory disagrees/)
  /** Known page hints must stay within the output contract even when extra verified formal facts are retained. */
  const report = compositionFixture()
  report.publication.report = {
    sections: [
      {
        id: 'first',
        path: '/catalog/first',
        fieldId: 'field-first',
        label: 'First',
        placement: 'body',
        order: 1
      }
    ]
  }
  report.publication.policy.description.basePolicy[0].pageOrientation = 'sideways'
  assert.equal(validateRequest(report), false)
  report.publication.policy.description.basePolicy[0].pageOrientation = 'landscape'
  assert.equal(validateRequest(report), true, JSON.stringify(validateRequest.errors))
  const composedReport = composeDocBook(report)
  assert.equal(validateResult(composedReport), true, JSON.stringify(validateResult.errors))
  assert.equal(composedReport.parts['sf-report-first'].orientation, 'landscape')
})

/** Files and standard streams reproduce the same result while atomic output refuses replacement. */
test('CLI composes exact JSON over stdin/files and preserves existing output on refusal', async (context) => {
  const root = await mkdtemp(join(tmpdir(), 'oscal-docbook-cli-'))
  context.after(() => rm(root, { recursive: true, force: true }))
  const request = compositionFixture()
  const expected = composeDocBook(request)
  const stdin = spawnSync(process.execPath, [cli, '--request', '-'], {
    input: JSON.stringify(request),
    encoding: 'utf8'
  })
  assert.equal(stdin.status, 0, stdin.stderr)
  assert.equal(stdin.stderr, '')
  assert.deepEqual(JSON.parse(stdin.stdout), expected)
  const input = join(root, 'request.json')
  const output = join(root, 'result.json')
  await writeFile(input, JSON.stringify(request))
  const file = spawnSync(process.execPath, [cli, '--request', input, '--output', output], {
    encoding: 'utf8'
  })
  assert.equal(file.status, 0, file.stderr)
  assert.equal(file.stdout, '')
  assert.deepEqual(JSON.parse(await readFile(output, 'utf8')), expected)
  const original = await readFile(output)
  const duplicate = spawnSync(process.execPath, [cli, '--request', input, '--output', output], {
    encoding: 'utf8'
  })
  assert.equal(duplicate.status, 1)
  assert.equal(JSON.parse(duplicate.stderr).error.code, 'COMPOSITION_FAILED')
  assert.deepEqual(await readFile(output), original)
  assert.deepEqual((await readdir(root)).sort(), ['request.json', 'result.json'])
  const malformed = spawnSync(process.execPath, [cli, '--request', '-'], {
    input: '{',
    encoding: 'utf8'
  })
  assert.equal(malformed.status, 1)
  assert.equal(malformed.stdout, '')
  assert.equal(JSON.parse(malformed.stderr).version, '1')
  const invalidUtf8 = spawnSync(process.execPath, [cli, '--request', '-'], {
    input: Buffer.from([255]),
    encoding: 'utf8'
  })
  assert.equal(invalidUtf8.status, 1)
  assert.equal(invalidUtf8.stdout, '')
  assert.equal(JSON.parse(invalidUtf8.stderr).error.code, 'COMPOSITION_FAILED')
  /** Importing the command from a consumer must not register input work or execute its operation. */
  const imported = spawnSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `await import(${JSON.stringify(pathToFileURL(cli).href)}); process.stdout.write('imported')`
    ],
    { encoding: 'utf8', timeout: 5000 }
  )
  assert.ifError(imported.error)
  assert.equal(imported.status, 0, imported.stderr)
  assert.equal(imported.stdout, 'imported')
  const version = spawnSync(process.execPath, [cli, '--version'], { encoding: 'utf8' })
  assert.equal(version.stdout.trim(), ADAPTER_VERSION)
  assert.equal(version.status, 0)
})
