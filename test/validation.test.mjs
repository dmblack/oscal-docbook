/** @file Verifies schema loading integrity and validation against the unmodified NIST schema shipped by the pinned package. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { metadata } from 'oscal-metaschema-typescript-v1.2.3/v1.2.3/catalog'
import { parseJsonText } from '../src/json-text.mjs'
import { compileValidator, loadSchema } from '../src/validation.mjs'

/** Package export of the original NIST catalog schema. */
const SCHEMA = 'oscal-metaschema-typescript-v1.2.3/v1.2.3/catalog.schema.json'

/** Compiled once; compilation is deterministic and side-effect free. */
const validate = compileValidator(await loadSchema(SCHEMA, metadata.schema))

/**
 * Build a minimal schema-valid catalog, optionally extended.
 * @param {{catalog?: object, metadata?: object}} [extra] - Members merged into the catalog and its metadata.
 * @returns {unknown} Parsed plain value, as produced by the strict reader.
 */
function catalog(extra = {}) {
  const value = {
    catalog: {
      uuid: '35566cd4-7331-43ba-b023-988c38d62673',
      metadata: { title: 'Catalog', 'last-modified': '2026-12-09T00:00:00Z', version: '1', 'oscal-version': '1.2.3', ...extra.metadata },
      ...extra.catalog,
    },
  }
  return parseJsonText(JSON.stringify(value)).value
}

test('loads the schema only when its bytes and id match the package provenance', async () => {
  await assert.rejects(loadSchema(SCHEMA, { ...metadata.schema, sha256: '0'.repeat(64) }), /does not match package provenance/u)
  await assert.rejects(loadSchema(SCHEMA, { ...metadata.schema, schemaId: 'urn:other' }), /does not match package provenance/u)
})

test('accepts a minimal valid catalog', () => {
  assert.deepEqual(validate(catalog()), [])
})

test('reports every violation with a JSON Pointer', () => {
  const errors = validate(catalog({ catalog: { uuid: 'not-a-uuid', unexpected: true }, metadata: { 'last-modified': 'yesterday' } }))
  const found = errors.map((error) => `${error.pointer} ${error.keyword}`)
  assert.ok(found.includes('/catalog additionalProperties'))
  assert.ok(found.includes('/catalog/uuid pattern'))
  assert.ok(found.includes('/catalog/metadata/last-modified format'))
})

test('treats prototype-like member names as data rather than schema bypasses', () => {
  const errors = validate(parseJsonText('{"catalog":{"__proto__":{}}}').value)
  assert.ok(errors.some((error) => error.keyword === 'additionalProperties' && error.params.additionalProperty === '__proto__'))
})

test('applies the NIST schema exactly, including its known missing required flags (usnistgov/OSCAL#2312)', () => {
  // The v1.2.x schemas omit `required` for flags of assemblies with a choice. This library does not
  // compensate; if a pinned release fixes the schema, these expectations must change deliberately.
  assert.deepEqual(validate(catalog({ catalog: { params: [{ label: 'frequency' }] } })), [])
  assert.deepEqual(validate(catalog({ metadata: { parties: [{ name: 'Organization' }] } })), [])
  const roles = validate(catalog({ metadata: { roles: [{ title: 'Owner' }] } }))
  assert.deepEqual(roles.map((error) => `${error.pointer} ${error.params.missingProperty}`), ['/catalog/metadata/roles/0 id'])
})
