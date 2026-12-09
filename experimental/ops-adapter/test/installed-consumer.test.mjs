/* eslint-disable @typescript-eslint/explicit-function-return-type -- Executable tests declare return contracts through JSDoc. */
/** @file Proves a clean installed composition consumer and a Python stdio caller need no application or Sheetfed imports. */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import Ajv from 'ajv/dist/2020.js'
import { composeDocBook, prepareOscalPublication } from '../src/index.mjs'
import { compositionFixture } from './fixture.mjs'

/** Package tests never need the application root or its generated assets. */
const packageRoot = fileURLToPath(new URL('../', import.meta.url))
/** Large captured requests may produce large DocBook/binding results; keep subprocess capture explicit and bounded. */
const MAX_RESULT_BYTES = 96 * 1024 * 1024

/**
 * Run explicit npm package operations without executing install lifecycle scripts.
 * @param {string[]} args - Exact npm arguments.
 * @param {string} cwd - Package or isolated consumer directory.
 * @returns {string} Command output used as verification evidence.
 */
function npm(args, cwd) {
  return execFileSync('npm', args, {
    cwd,
    encoding: 'utf8',
    timeout: 120_000,
    maxBuffer: 4 * 1024 * 1024
  })
}

/** External installation is explicit because it exercises npm's dependency cache and a separate language runtime. */
test(
  'packed library and Python stdio caller reproduce source-owned DocBook outside the checkout',
  {
    skip:
      process.env.OSCAL_DOCBOOK_TEST_INSTALL !== '1' &&
      'Set OSCAL_DOCBOOK_TEST_INSTALL=1 for the independent install and Python proof.',
    timeout: 180_000
  },
  async (context) => {
    const root = await mkdtemp(join(tmpdir(), 'oscal-docbook-installed-'))
    context.after(() => rm(root, { recursive: true, force: true }))
    const core = await readFile(join(packageRoot, 'src/compose.mjs'), 'utf8')
    assert.match(
      core,
      /export function prepareOscalDocBook\(/u,
      'Pack the single independent implementation, never a staging compatibility bridge'
    )
    assert.doesNotMatch(core, /from ['"](?:\.\.\/){2,}/u)
    const packed = JSON.parse(
      npm(['pack', '--json', '--ignore-scripts', '--pack-destination', root], packageRoot)
    )[0]
    assert.equal(packed.name, '@oscalops/oscal-docbook')
    assert.ok(packed.files.some(({ path }) => path === 'src/compose.mjs'))
    assert.equal(
      packed.files.some(({ path }) => /^(?:test|node_modules)\//u.test(path)),
      false
    )
    const consumer = join(root, 'consumer')
    await mkdir(consumer)
    /** Bind the isolated consumer to the tarball and the package's exact runtime dependency graph. */
    const consumerPackage = {
      name: 'independent-docbook-consumer',
      version: '1.0.0',
      private: true,
      type: 'module',
      dependencies: { [packed.name]: `file:${join(root, packed.filename)}` }
    }
    await writeFile(join(consumer, 'package.json'), JSON.stringify(consumerPackage))
    /** npm ci caches tarballs without registry metadata; retain the lock so this proof needs no packument cache. */
    const sourceLock = JSON.parse(await readFile(join(packageRoot, 'package-lock.json'), 'utf8'))
    const runtimePackages = Object.fromEntries(
      Object.entries(sourceLock.packages).filter(([path, metadata]) => path && !metadata.dev)
    )
    const libraryMetadata = { ...sourceLock.packages[''] }
    delete libraryMetadata.devDependencies
    await writeFile(
      join(consumer, 'package-lock.json'),
      JSON.stringify({
        name: consumerPackage.name,
        version: consumerPackage.version,
        lockfileVersion: 3,
        requires: true,
        packages: {
          '': {
            name: consumerPackage.name,
            version: consumerPackage.version,
            dependencies: consumerPackage.dependencies
          },
          ...runtimePackages,
          [`node_modules/${packed.name}`]: {
            ...libraryMetadata,
            resolved: consumerPackage.dependencies[packed.name],
            integrity: packed.integrity
          }
        }
      })
    )
    npm(['ci', '--ignore-scripts', '--no-audit', '--no-fund', '--omit=dev', '--offline'], consumer)
    /** A caller may supply a captured production-prepared composition request without importing its preparer here. */
    const request = process.env.OSCAL_DOCBOOK_TEST_REQUEST
      ? JSON.parse(await readFile(process.env.OSCAL_DOCBOOK_TEST_REQUEST, 'utf8'))
      : compositionFixture()
    /** Validate the external request against the shipped structural contract before proving transport equivalence. */
    const validator = new Ajv({ strict: true, allErrors: true })
    for (const name of ['prepared', 'request'])
      validator.addSchema(
        JSON.parse(await readFile(join(packageRoot, `schemas/${name}.schema.json`), 'utf8'))
      )
    const validateRequest = validator.getSchema('urn:oscalops:oscal-docbook:request:1')
    assert.equal(validateRequest(request), true, JSON.stringify(validateRequest.errors))
    const expected = composeDocBook(request)
    const libraryPath = join(consumer, 'library-consumer.mjs')
    await writeFile(
      libraryPath,
      `/** Compose explicit stdin data using only the installed package export. */
import { composeDocBook } from '@oscalops/oscal-docbook'
let text = ''
for await (const chunk of process.stdin) text += chunk
process.stdout.write(JSON.stringify(composeDocBook(JSON.parse(text))))
`
    )
    const library = spawnSync(process.execPath, [libraryPath], {
      cwd: consumer,
      input: JSON.stringify(request),
      encoding: 'utf8',
      maxBuffer: MAX_RESULT_BYTES
    })
    assert.equal(library.status, 0, library.stderr)
    assert.ok(
      JSON.stringify(JSON.parse(library.stdout)) === JSON.stringify(expected),
      'Installed library must reproduce the exact result without logging captured source content on mismatch'
    )
    /** Prepare original JSON from supplied trusted facts in the clean installation, without reading checkout assets or a precomputed inventory. */
    const preparationPath = join(consumer, 'preparation-consumer.mjs')
    await writeFile(
      preparationPath,
      `/** @file Prepares and composes using only an installed package and explicit trusted data. */
import { prepareOscalPublication, composeDocBook } from '@oscalops/oscal-docbook'
let text = ''
for await (const chunk of process.stdin) text += chunk
const request = JSON.parse(text)
const { selector, profile, documentType, schemaManifest, policy, report } = request.publication
const publication = await prepareOscalPublication({
  sourceText: request.publication.source.jsonText,
  assets: { selector, profile, documentType, schemaManifest, policy, report }
}, {
  /** Explicit captured formal XML substitutes for a separately installed converter in this transport proof. */
  convertMarkup: async () => request.publication.intermediateXml
})
process.stdout.write(JSON.stringify({ publication, result: composeDocBook({ ...request, publication }) }))
`
    )
    const { selector, profile, documentType, schemaManifest, policy, report } = request.publication
    const prepared = await prepareOscalPublication(
      {
        sourceText: request.publication.source.jsonText,
        assets: { selector, profile, documentType, schemaManifest, policy, report }
      },
      {
        /** Match the installed consumer's explicit converter capability. */
        convertMarkup: async () => request.publication.intermediateXml
      }
    )
    const preparedConsumer = spawnSync(process.execPath, [preparationPath], {
      cwd: consumer,
      input: JSON.stringify(request),
      encoding: 'utf8',
      maxBuffer: MAX_RESULT_BYTES
    })
    assert.equal(preparedConsumer.status, 0, preparedConsumer.stderr)
    assert.ok(
      JSON.stringify(JSON.parse(preparedConsumer.stdout)) ===
        JSON.stringify({
          publication: prepared,
          result: composeDocBook({ ...request, publication: prepared })
        }),
      'Installed source preparation must reproduce the exact snapshot and composition independently of the checkout'
    )
    /** The compiled application backend uses CommonJS; its installed export must resolve to the same implementation. */
    const commonjs = spawnSync(
      process.execPath,
      [
        '--input-type=commonjs',
        '-e',
        "/** Verify the installed CommonJS export without a checkout-relative import. */ const api = require('@oscalops/oscal-docbook'); process.stdout.write(JSON.stringify({ version: api.ADAPTER_VERSION, preparation: typeof api.prepareOscalPublication, composition: typeof api.composeDocBook }))"
      ],
      { cwd: consumer, encoding: 'utf8' }
    )
    assert.equal(commonjs.status, 0, commonjs.stderr)
    assert.deepEqual(JSON.parse(commonjs.stdout), {
      version: expected.adapterVersion,
      preparation: 'function',
      composition: 'function'
    })
    /** Invoke npm's installed executable itself so symlink entry-point behavior is part of the boundary proof. */
    const installedBin = join(consumer, 'node_modules/.bin/oscal-docbook')
    const bin = spawnSync(installedBin, ['--request', '-'], {
      cwd: consumer,
      input: JSON.stringify(request),
      encoding: 'utf8',
      maxBuffer: MAX_RESULT_BYTES
    })
    assert.equal(bin.status, 0, bin.stderr)
    assert.ok(
      JSON.stringify(JSON.parse(bin.stdout)) === JSON.stringify(expected),
      'Installed executable must reproduce the exact result without logging captured source content on mismatch'
    )
    const binVersion = spawnSync(installedBin, ['--version'], { cwd: consumer, encoding: 'utf8' })
    assert.equal(binVersion.status, 0, binVersion.stderr)
    assert.equal(binVersion.stdout.trim(), expected.adapterVersion)
    const python = spawnSync(
      'python3',
      [
        '-c',
        `"""Invoke the installed JSON CLI with Python's standard library, without importing JavaScript application code."""
import json
import subprocess
import sys

# Form: explicit executable and CLI arguments. Function: transport the supplied JSON over standard input.
result = subprocess.run([sys.argv[1], '--request', '-'], input=sys.stdin.read(), text=True, capture_output=True, check=True)
publication = json.loads(result.stdout)
# Form: selected public output fields. Function: compare the identical portable document and source ownership evidence.
sys.stdout.write(json.dumps({key: publication[key] for key in ('document', 'sourceMap', 'accounting')}))
`,
        installedBin
      ],
      {
        cwd: consumer,
        input: JSON.stringify(request),
        encoding: 'utf8',
        maxBuffer: MAX_RESULT_BYTES
      }
    )
    assert.equal(python.status, 0, python.stderr)
    assert.ok(
      JSON.stringify(JSON.parse(python.stdout)) ===
        JSON.stringify({
          document: expected.document,
          sourceMap: expected.sourceMap,
          accounting: expected.accounting
        }),
      'Python caller must reproduce the exact document, bindings and accounting without logging captured source content on mismatch'
    )
    const installed = JSON.parse(npm(['ls', '--omit=dev', '--all', '--json'], consumer))
    const names = []
    /**
     * Collect the installed runtime closure without inferring which dependencies a publisher would require.
     * @param {object} tree - npm's installed dependency tree.
     * @returns {void} Appends names for assertions below.
     */
    function collect(tree) {
      for (const [name, dependency] of Object.entries(tree.dependencies ?? {})) {
        names.push(name)
        collect(dependency)
      }
    }
    collect(installed)
    assert.ok(names.includes('@oscalops/oscal-docbook'))
    assert.ok(names.includes('fast-xml-parser'))
    assert.equal(
      names.some((name) => /^(?:oscalops|sheetfed|electron|react|typescript|ajv)$/u.test(name)),
      false
    )
  }
)
