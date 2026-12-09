/* eslint-disable @typescript-eslint/explicit-function-return-type -- Executable tests declare contracts through JSDoc. */
/** @file Proves raw-source preparation with explicit facts independently of application, HTML assets and publishing tools. */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import {
  composeDocBook,
  inventorySourceOccurrences,
  prepareOscalPublication
} from '../src/index.mjs'
import { compositionFixture } from './fixture.mjs'

/** @param {string} text - Exact source bytes. @returns {string} Lowercase SHA-256 identity. */
function digest(text) {
  return createHash('sha256').update(text).digest('hex')
}

/**
 * Select synthetic trusted formal inputs without retaining a precomputed occurrence inventory or source snapshot.
 * @returns {import('../types/index.js').SourcePreparationRequest} Explicit source preparation input.
 */
function preparationFixture() {
  const { publication } = compositionFixture()
  return {
    sourceText: ` ${JSON.stringify(publication.source.document, null, 4)}\n`,
    assets: {
      selector: publication.selector,
      profile: publication.profile,
      documentType: publication.documentType,
      schemaManifest: publication.schemaManifest,
      policy: publication.policy,
      report: publication.report
    }
  }
}

/** Supplied facts suffice to prepare and compose without a checkout root, stylesheet registry or XML converter. */
test('prepares raw JSON and composes the same source-owned DocBook with explicit assets only', async () => {
  const input = preparationFixture()
  const before = structuredClone(input)
  const prepared = await prepareOscalPublication(input)
  assert.deepEqual(input, before)
  assert.equal(prepared.version, '1')
  assert.equal(prepared.source.inputSha256, digest(input.sourceText))
  assert.equal(
    prepared.source.jsonText,
    `${JSON.stringify(JSON.parse(input.sourceText), null, 2)}\n`
  )
  assert.equal(prepared.source.sha256, digest(prepared.source.jsonText))
  assert.equal(prepared.intermediateXml, null)
  assert.deepEqual(prepared.occurrences, compositionFixture().publication.occurrences)
  const original = compositionFixture()
  assert.deepEqual(
    composeDocBook({ version: '1', title: original.title, publication: prepared }),
    composeDocBook(original)
  )
  prepared.schemaManifest.fields[0].title = 'Detached consumer'
  assert.equal(input.assets.schemaManifest.fields[0].title, 'first')
  assert.equal((await prepareOscalPublication(input)).schemaManifest.fields[0].title, 'first')
})

/** Markup uses the explicit converter exactly once; cancellation and conversion failures remain observable. */
test('converts populated formal markup and freezes facts before awaiting a converter', async () => {
  const input = preparationFixture()
  input.assets.schemaManifest.fields[0].metaschema = { asType: 'markup-line' }
  const controller = new AbortController()
  let conversions = 0
  const xml =
    '<catalog xmlns="http://csrc.nist.gov/ns/oscal/1.0"><first>Same value</first></catalog>'
  const prepared = await prepareOscalPublication(input, {
    signal: controller.signal,
    /** Verify exact normalized conversion input and simulate a caller changing its original assets while conversion runs. */
    convertMarkup: async (request, signal) => {
      conversions += 1
      assert.equal(signal, controller.signal)
      assert.equal(request.jsonText, `${JSON.stringify(JSON.parse(input.sourceText), null, 2)}\n`)
      assert.deepEqual(request.selector, input.assets.selector)
      assert.equal(request.documentType, 'catalog')
      input.assets.schemaManifest.fields[0].title = 'Concurrent caller mutation'
      return xml
    }
  })
  assert.equal(conversions, 1)
  assert.equal(prepared.intermediateXml, xml)
  assert.equal(prepared.schemaManifest.fields[0].title, 'first')
  assert.deepEqual(prepared.source.document, JSON.parse(input.sourceText))
  await assert.rejects(prepareOscalPublication(input), /explicit OSCAL XML converter/u)
  await assert.rejects(
    prepareOscalPublication(input, {
      /** Refuse conversion explicitly rather than constructing a partial source snapshot. */
      convertMarkup: async () => {
        throw new Error('Converter unavailable')
      }
    }),
    /Converter unavailable/u
  )
  await assert.rejects(
    prepareOscalPublication(input, {
      signal: controller.signal,
      /** A converter may observe cancellation while working; preparation must not return a completed snapshot. */
      convertMarkup: async () => {
        controller.abort(new Error('Preparation cancelled'))
        return xml
      }
    }),
    /Preparation cancelled/u
  )
})

/** Explicit normalization runs before both formal inventory and conversion, while the original bytes retain their own identity. */
test('normalizes an explicit source projection before inventory and preserves the original source hash', async () => {
  const input = preparationFixture()
  input.sourceText = JSON.stringify({ first: 'Same value', second: 'Same value' })
  const prepared = await prepareOscalPublication(input, {
    /** Wrap an explicitly supplied standalone object without discovering its shape or model from ambient state. */
    normalizeDocument: (document) => ({ catalog: document })
  })
  assert.equal(prepared.source.inputSha256, digest(input.sourceText))
  assert.deepEqual(prepared.source.document, compositionFixture().publication.source.document)
  assert.deepEqual(prepared.occurrences, compositionFixture().publication.occurrences)
})

/** Malformed source, inconsistent provider bytes and populated unknown fields fail before accepting a portable snapshot. */
test('rejects invalid source, mismatched asset hashes and unmapped populated data', async () => {
  const input = preparationFixture()
  await assert.rejects(prepareOscalPublication({ ...input, sourceText: '{' }), /valid JSON/u)
  await assert.rejects(
    prepareOscalPublication({ ...input, sourceText: 'null' }),
    /document object/u
  )
  await assert.rejects(
    prepareOscalPublication({ ...input, sourceText: '{"catalog":{"unknown":false}}' }),
    /\/catalog\/unknown/u
  )
  const corrupt = structuredClone(input)
  corrupt.assets.schemaManifest.xmlText += 'changed'
  await assert.rejects(prepareOscalPublication(corrupt), /schema manifest bytes/u)
  const corruptPolicy = structuredClone(input)
  corruptPolicy.assets.policy.xmlText += 'changed'
  await assert.rejects(prepareOscalPublication(corruptPolicy), /publication policy bytes/u)
  await assert.rejects(
    prepareOscalPublication(input, { signal: AbortSignal.abort(new Error('Stopped')) }),
    /Stopped/u
  )
})

/** One inventory implementation retains recursive ancestry, empty arrays, escaped pointers, false and zero. */
test('inventories exact recursive transitions and notifies reconciliation observers without merging equal values', () => {
  const fields = [
    {
      fieldId: 'groups',
      path: '/catalog/groups',
      parentPath: '/catalog',
      jsonName: 'groups',
      containerKind: 'array',
      itemKind: 'object',
      nodeKind: 'element'
    },
    {
      fieldId: 'id',
      path: '/catalog/groups/id',
      parentPath: '/catalog/groups',
      jsonName: 'id',
      containerKind: 'scalar',
      nodeKind: 'attribute'
    },
    {
      fieldId: 'recursive-groups',
      path: '/catalog/groups/groups',
      parentPath: '/catalog/groups',
      jsonName: 'groups',
      containerKind: 'array',
      itemKind: 'object',
      nodeKind: 'element',
      recursion: { targetPath: '/catalog/groups', targetInstancePath: '/catalog/groups' }
    },
    {
      fieldId: 'escaped',
      path: '/catalog/a~1b~0c',
      parentPath: '/catalog',
      jsonName: 'a/b~c',
      containerKind: 'array',
      itemKind: 'scalar',
      nodeKind: 'element'
    }
  ]
  const document = {
    catalog: { groups: [{ id: 'same', groups: [{ id: 'same', groups: [] }] }], 'a/b~c': [false, 0] }
  }
  const observed = []
  const inventory = inventorySourceOccurrences(
    document,
    { rootJsonKey: 'catalog', fields },
    /** Observe exact source ownership and scalar values without running a separate traversal. */
    (field, occurrence, value) => observed.push({ fieldId: field.fieldId, occurrence, value })
  )
  assert.deepEqual(inventory.unmappedPointers, [])
  assert.equal(inventory.occurrences.length, 7)
  assert.equal(observed.length, 7)
  assert.deepEqual(inventory.occurrences.at(-1).pointer, '/catalog/a~1b~0c/1')
  assert.deepEqual(inventory.occurrences[4], {
    pointer: '/catalog/groups/0/groups/0/groups',
    bindingId: '/catalog/groups/0/groups/0/groups',
    fieldId: 'recursive-groups',
    schemaPath: '/catalog/groups/groups',
    ancestorFieldIds: ['groups', 'recursive-groups'],
    kind: 'empty-array'
  })
  assert.throws(
    () =>
      inventorySourceOccurrences(document, {
        rootJsonKey: 'catalog',
        fields: [...fields, fields[0]]
      }),
    /manifest is ambiguous/u
  )
})
