/** @file Tests direct upstream input integrity, version identity, complete imports and independent deterministic generation. */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import {
  buildModelResources,
  canonicalJson,
  sha256,
} from '../src/model-resources.mjs'
import { generateResources } from '../scripts/generate-resources.mjs'

/** The maintained source pack is an independent upstream-data input rather than an OSCAL Ops artifact. */
const ROOT = fileURLToPath(new URL('../', import.meta.url))
/** Namespace identity is separate from the model's schema-version value and upstream compiler commit. */
const NAMESPACE = 'http://csrc.nist.gov/ns/oscal/metaschema/1.0'

/**
 * Create tiny formal source fixtures with their own exact locks for refusal tests.
 * @param {import('node:test').TestContext} context - Private cleanup owner.
 * @returns {Promise<{root: string, lock: object}>} Source root and mutable fixture lock.
 */
async function fixture(context) {
  const root = await mkdtemp(join(tmpdir(), 'oscal-docbook-model-'))
  context.after(() => rm(root, { recursive: true, force: true }))
  const files = [
    {
      kind: 'json-schema',
      path: 'models/catalog.json',
      text: JSON.stringify({
        $id: 'http://csrc.nist.gov/ns/oscal/1.2.3/catalog.json',
        type: 'object',
        properties: { catalog: { type: 'object' } },
      }),
    },
    {
      kind: 'metaschema',
      path: 'models/catalog.xml',
      text: `<METASCHEMA xmlns="${NAMESPACE}"><schema-version>1.2.3</schema-version><import href="common.xml"/><!-- <import href="not-a-real-import.xml"/> --></METASCHEMA>`,
    },
    {
      kind: 'metaschema',
      path: 'models/common.xml',
      text: `<METASCHEMA xmlns="${NAMESPACE}"><schema-version>1.2.3</schema-version></METASCHEMA>`,
    },
  ]
  for (const file of files) {
    await mkdir(dirname(join(root, file.path)), { recursive: true })
    await writeFile(join(root, file.path), file.text)
  }
  const lock = {
    version: '1',
    model: 'catalog',
    rootJsonKey: 'catalog',
    oscal: { release: 'v1.2.3', sourceCommit: 'a'.repeat(40) },
    metaschema: {
      root: 'models/catalog.xml',
      namespace: NAMESPACE,
      modelVersion: '1.2.3',
      upstreamCompiler: { commit: 'b'.repeat(40) },
    },
    sources: files.map((file) => ({
      kind: file.kind,
      path: file.path,
      url: `https://example.test/${file.path}`,
      sha256: sha256(file.text),
    })),
  }
  await writeLock(root, lock)
  return { root, lock }
}

/** @param {string} root - Owned fixture directory. @param {object} lock - Explicit metadata. @returns {Promise<void>} Write one deterministic lock. */
async function writeLock(root, lock) {
  await writeFile(join(root, 'sources.lock.json'), canonicalJson(lock))
}

/**
 * Update owned fixture source bytes and their explicit digest together.
 * @param {{root: string, lock: object}} input - Fixture source root and lock.
 * @param {string} path - Existing locked source path.
 * @param {string | Uint8Array} bytes - Replacement source, including exact encoding when relevant.
 * @returns {Promise<void>} Persist a consistent changed fixture, not a production source rewrite.
 */
async function replaceFixtureSource(input, path, bytes) {
  await writeFile(join(input.root, path), bytes)
  input.lock.sources.find((source) => source.path === path).sha256 =
    sha256(bytes)
  await writeLock(input.root, input.lock)
}

/** Original upstream JSON/XML text remains intact while the bundle records exact model and tooling identities. */
test('bundles the complete pinned NIST catalog graph directly from unchanged source definitions', async () => {
  const { bundle, lockSha256 } = await buildModelResources({ root: ROOT })
  assert.equal(bundle.oscal.release, 'v1.2.3')
  assert.equal(bundle.metaschema.modelVersion, '1.2.3')
  assert.equal(bundle.metaschema.namespace, NAMESPACE)
  assert.match(bundle.metaschema.upstreamCompiler.commit, /^[0-9a-f]{40}$/u)
  assert.equal(bundle.status, 'structure-compiler-pending')
  assert.equal(bundle.modules.length, 3)
  assert.equal(
    bundle.inputs.filter((source) => source.kind === 'notice').length,
    1,
  )
  assert.equal(
    sha256(await readFile(join(ROOT, 'sources.lock.json'))),
    lockSha256,
  )
  assert.equal(
    bundle.jsonSchema.text,
    await readFile(join(ROOT, bundle.jsonSchema.path), 'utf8'),
  )
  for (const module of bundle.modules)
    assert.equal(
      module.xmlText,
      await readFile(join(ROOT, module.path), 'utf8'),
    )
  assert.equal(JSON.stringify(bundle).includes(ROOT), false)
})

/** XML comments do not create model dependencies and lock ordering does not affect bundle ordering. */
test('uses formal XML imports and canonicalizes metadata without sorting meaningful arrays', async (context) => {
  const { root, lock } = await fixture(context)
  const before = await buildModelResources({ root })
  lock.sources.reverse()
  await writeLock(root, lock)
  const after = await buildModelResources({ root })
  assert.equal(canonicalJson(before.bundle), canonicalJson(after.bundle))
  assert.notEqual(before.lockSha256, after.lockSha256)
  assert.equal(
    canonicalJson({ z: [2, 1], a: 'same' }),
    canonicalJson({ a: 'same', z: [2, 1] }),
  )
  assert.notEqual(canonicalJson([2, 1]), canonicalJson([1, 2]))
})

/** Changed bytes and incompatible model versions fail rather than silently regenerating a different source identity. */
test('rejects changed inputs, duplicate paths and model version mismatches', async (context) => {
  const { root, lock } = await fixture(context)
  const source = lock.sources[0]
  await writeFile(join(root, source.path), '{}')
  await assert.rejects(buildModelResources({ root }), /digest mismatch/u)
  source.sha256 = sha256('{}')
  await writeLock(root, lock)
  await assert.rejects(
    buildModelResources({ root }),
    /schema model or release identity/u,
  )
  lock.sources.push({ ...source })
  await writeLock(root, lock)
  await assert.rejects(
    buildModelResources({ root }),
    /schema model or release identity/u,
  )
  const another = await fixture(context)
  another.lock.sources.push({ ...another.lock.sources[0] })
  await writeLock(another.root, another.lock)
  await assert.rejects(
    buildModelResources({ root: another.root }),
    /duplicate source metadata/u,
  )
  const versioned = await fixture(context)
  versioned.lock.metaschema.modelVersion = '1.2.2'
  await writeLock(versioned.root, versioned.lock)
  await assert.rejects(
    buildModelResources({ root: versioned.root }),
    /source lock/u,
  )
})

/** Complete import closure and bounded paths are explicit source contracts rather than implicit filesystem/network searches. */
test('rejects unlocked imports and path traversal', async (context) => {
  const { root, lock } = await fixture(context)
  lock.sources = lock.sources.filter(
    (source) => source.path !== 'models/common.xml',
  )
  await writeLock(root, lock)
  await assert.rejects(
    buildModelResources({ root }),
    /Unlocked Metaschema import/u,
  )
  lock.sources[0].path = '../outside.json'
  await writeLock(root, lock)
  await assert.rejects(
    buildModelResources({ root }),
    /Invalid locked source path/u,
  )
})

/** Namespace rebinding cannot introduce false formal dependencies or disguise a model version. */
test('rejects namespace changes on formal identity and import elements', async (context) => {
  for (const element of ['schema-version', 'import']) {
    const input = await fixture(context)
    const path = 'models/catalog.xml'
    const original = await readFile(join(input.root, path), 'utf8')
    await replaceFixtureSource(
      input,
      path,
      original.replace(`<${element}`, `<${element} xmlns="urn:other"`),
    )
    await assert.rejects(
      buildModelResources({ root: input.root }),
      /formal-element namespace/u,
    )
  }
})

/** UTF-8 source retention includes BOM, CRLF and Unicode, while malformed encodings fail rather than replace bytes. */
test('retains exact UTF-8 source bytes and rejects malformed encoding', async (context) => {
  const input = await fixture(context)
  const path = 'models/common.xml'
  const text = `\uFEFF<METASCHEMA xmlns="${NAMESPACE}">\r\n<schema-version>1.2.3</schema-version><!-- Ελληνικά 日本語 -->\r\n</METASCHEMA>`
  await replaceFixtureSource(input, path, text)
  const { bundle } = await buildModelResources({ root: input.root })
  const retained = bundle.modules.find((module) => module.path === path).xmlText
  assert.deepEqual(
    Buffer.from(retained),
    await readFile(join(input.root, path)),
  )
  await replaceFixtureSource(input, path, Buffer.from([0xc3, 0x28]))
  await assert.rejects(
    buildModelResources({ root: input.root }),
    /encoded data/u,
  )
})

/** A locked import graph must be acyclic and contain exactly the reachable modules. */
test('rejects cyclic and unreachable Metaschema modules', async (context) => {
  const cyclic = await fixture(context)
  await replaceFixtureSource(
    cyclic,
    'models/common.xml',
    `<METASCHEMA xmlns="${NAMESPACE}"><schema-version>1.2.3</schema-version><import href="catalog.xml"/></METASCHEMA>`,
  )
  await assert.rejects(
    buildModelResources({ root: cyclic.root }),
    /Cyclic Metaschema imports/u,
  )
  const unreachable = await fixture(context)
  await replaceFixtureSource(
    unreachable,
    'models/catalog.xml',
    `<METASCHEMA xmlns="${NAMESPACE}"><schema-version>1.2.3</schema-version></METASCHEMA>`,
  )
  await assert.rejects(
    buildModelResources({ root: unreachable.root }),
    /unreachable Metaschema modules/u,
  )
})

/** Generated evidence contains byte identities for the actual running implementation and preserves completed artifact directories. */
test('records exact generation inputs and refuses replacing existing completed output', async (context) => {
  const { root } = await fixture(context)
  const output = join(root, 'output')
  const receipt = await generateResources({ root, output })
  const bytes = await readFile(join(output, 'model.json'))
  assert.equal(receipt.artifacts[0].sha256, sha256(bytes))
  assert.equal(receipt.artifacts[0].sizeBytes, bytes.length)
  assert.equal(receipt.toolchain.nodeVersion, process.version)
  assert.equal(
    receipt.toolchain.packageLockSha256,
    sha256(await readFile(join(ROOT, 'package-lock.json'))),
  )
  assert.equal(JSON.stringify(receipt).includes(root), false)
  await assert.rejects(generateResources({ root, output }), /ENOTEMPTY|EEXIST/u)
  assert.deepEqual(await readFile(join(output, 'model.json')), bytes)
})

/** Separate processes vary ambient execution context and compare complete output inventories and bytes. */
test(
  'rebuilds identical source bundles in independent processes',
  { timeout: 60_000 },
  () => {
    const result = spawnSync(
      process.execPath,
      [join(ROOT, 'scripts/verify-reproducibility.mjs')],
      {
        cwd: tmpdir(),
        encoding: 'utf8',
        timeout: 55_000,
      },
    )
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /byte-identical source-bundle generations/u)
  },
)
