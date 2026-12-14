/** @file Checks the business rules register: its schema, references to tests, documents and diagnostic codes, and its generated document. */
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import Ajv from 'ajv'
import addFormats from 'ajv-formats'
import { DOCUMENT_PATH, REGISTER_PATH, headingAnchor, renderBusinessRules } from '../scripts/render-business-rules.mjs'

/** Repository root. */
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
/** Parsed register. */
const register = JSON.parse(readFileSync(REGISTER_PATH, 'utf8'))
/** Owners each layer may name. */
const LAYER_OWNERS = {
  standard: ['NIST', 'DocBook', 'W3C', 'IETF'],
  library: ['oscal-docbook'],
  delegated: ['caller', 'publication profile', 'publisher', 'consumer', 'marking scheme', 'host policy']
}

/**
 * Diagnostic codes raised in the library source: quoted `area.name` strings in the areas the library reports.
 * @returns {Set<string>} Codes found in src/.
 */
function sourceCodes() {
  const codes = new Set()
  for (const file of readdirSync(path.join(ROOT, 'src')).filter((name) => name.endsWith('.mjs'))) {
    for (const match of readFileSync(path.join(ROOT, 'src', file), 'utf8').matchAll(/'((?:json|markup|docbook)\.[a-z-]+)'/g)) codes.add(match[1])
  }
  return codes
}

test('the register matches its JSON Schema', () => {
  const ajv = new Ajv({ allErrors: true, strict: true })
  addFormats(ajv)
  const validate = ajv.compile(JSON.parse(readFileSync(path.join(ROOT, 'rules/business-rules.schema.json'), 'utf8')))
  assert.equal(validate(register), true, JSON.stringify(validate.errors, null, 1))
})

test('rule IDs are unique and each owner belongs to its layer', () => {
  const ids = register.rules.map((rule) => rule.id)
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), [])
  for (const rule of register.rules) {
    assert.ok(register.owners[rule.owner], `${rule.id}: unknown owner ${rule.owner}`)
    assert.ok(LAYER_OWNERS[rule.layer].includes(rule.owner), `${rule.id}: owner ${rule.owner} is not in layer ${rule.layer}`)
    if (rule.decided) assert.ok(rule.decided <= register.date, `${rule.id}: decided after the register date`)
  }
})

test('every rule is enforced by a named test or says what will enforce it', () => {
  for (const rule of register.rules) {
    assert.ok(rule.enforcement.tests.length || rule.enforcement.pending, `${rule.id}: no enforcement`)
    for (const reference of rule.enforcement.tests) {
      const file = path.join(ROOT, reference.file)
      assert.ok(existsSync(file), `${rule.id}: missing ${reference.file}`)
      const source = readFileSync(file, 'utf8')
      assert.match(source, new RegExp(`\\btest\\(\\s*'${reference.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'`), `${rule.id}: no test named "${reference.name}" in ${reference.file}`)
    }
  }
})

test('every diagnostic code the library raises belongs to exactly one rule', () => {
  const claimed = register.rules.flatMap((rule) => rule.codes ?? [])
  assert.deepEqual(claimed.filter((code, i) => claimed.indexOf(code) !== i), [], 'codes claimed by more than one rule')
  assert.deepEqual([...sourceCodes()].sort(), [...new Set(claimed)].sort())
})

test('document links point at existing headings', () => {
  for (const rule of register.rules.filter((r) => r.docs)) {
    const [file, anchor] = rule.docs.split('#')
    const target = path.join(ROOT, file)
    assert.ok(existsSync(target), `${rule.id}: missing ${file}`)
    if (!anchor) continue
    const anchors = [...readFileSync(target, 'utf8').matchAll(/^#{1,6} (.+)$/gm)].map((match) => headingAnchor(match[1]))
    assert.ok(anchors.includes(anchor), `${rule.id}: no heading #${anchor} in ${file}`)
  }
})

test('the generated document is current', () => {
  assert.equal(readFileSync(DOCUMENT_PATH, 'utf8'), renderBusinessRules(register), 'run npm run rules:render')
})

test('rendering escapes Markdown syntax in register text', () => {
  const rule = {
    id: 'markup.example',
    title: 'Uses <div> and *stars*',
    statement: 'A | pipe and [brackets].',
    layer: 'library',
    owner: 'oscal-docbook',
    status: 'open',
    basis: [{ kind: 'decision', source: 'Project decision', locator: 'here' }],
    enforcement: { tests: [], pending: 'later' }
  }
  const output = renderBusinessRules({ ...register, rules: [rule] })
  assert.match(output, /\*\*Uses \\<div\\> and \\\*stars\\\*\.\*\* A \\\| pipe and \\\[brackets\\\]\./)
})
