/** @file Verifies strict JSON reading: ambiguity rejection, lexeme retention, pointers and precise diagnostics. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { decodeJsonSource, escapePointerToken, JsonInputError, parseJsonText } from '../src/json-text.mjs'

/**
 * Assert that parsing fails with a specific diagnostic.
 * @param {string} text - JSON text.
 * @param {object} expected - Expected subset of error properties.
 * @param {object} [options] - Parser options.
 * @returns {void}
 */
function rejects(text, expected, options) {
  assert.throws(
    () => parseJsonText(text, options),
    (error) => {
      assert.ok(error instanceof JsonInputError)
      for (const [key, value] of Object.entries(expected)) assert.equal(error[key], value, key)
      return true
    },
  )
}

test('rejects duplicate member names, including escape-spelled duplicates, with both positions', () => {
  rejects('{"a":1,"a":2}', { code: 'json.duplicate-key', pointer: '/a', line: 1, column: 8 })
  rejects('{"x":{"\\u0061":1,\n "a":2}}', { code: 'json.duplicate-key', pointer: '/x/a', line: 2, column: 2 })
  assert.throws(() => parseJsonText('{"a":1,"a":2}'), /first occurrence at line 1, column 2/u)
})

test('retains exact number lexemes without precision loss', () => {
  const { root } = parseJsonText('[1.0, 12345678901234567890, 1e400, -0, 0.1]')
  assert.deepEqual(root.items.map((item) => item.lexeme), ['1.0', '12345678901234567890', '1e400', '-0', '0.1'])
  rejects('01', { code: 'json.trailing-content' })
  rejects('[1.]', { code: 'json.expected-delimiter' })
  rejects('-', { code: 'json.unexpected-character' })
})

test('treats prototype-like member names as ordinary data', () => {
  const { value, root } = parseJsonText('{"__proto__":{"polluted":true},"constructor":1}')
  assert.equal(Object.getPrototypeOf(value), null)
  assert.deepEqual(Object.keys(value), ['__proto__', 'constructor'])
  assert.equal(({}).polluted, undefined)
  assert.deepEqual(root.members.map((member) => member.key), ['__proto__', 'constructor'])
})

test('assigns RFC 6901 pointers in source order', () => {
  const { root } = parseJsonText('{"a/b":[{"c~d":"x"}],"":true}')
  const [slash, empty] = root.members
  assert.equal(slash.node.pointer, '/a~1b')
  assert.equal(slash.node.items[0].members[0].node.pointer, '/a~1b/0/c~0d')
  assert.equal(empty.node.pointer, '/')
  assert.equal(escapePointerToken('~/'), '~0~1')
})

test('decodes escapes exactly and keeps lone surrogate escapes for later XML diagnostics', () => {
  const { value } = parseJsonText('["\\"\\\\\\/\\b\\f\\n\\r\\t", "\\ud83d\\ude00", "\\ud800"]')
  assert.deepEqual(value, ['"\\/\b\f\n\r\t', '😀', '\ud800'])
  rejects('"\\x"', { code: 'json.invalid-escape' })
  rejects('"\\u12"', { code: 'json.invalid-escape' })
  rejects('"a\nb"', { code: 'json.control-character', line: 1, column: 3 })
  rejects('"abc', { code: 'json.unterminated-string' })
})

test('rejects trailing content, invalid literals and excessive nesting precisely', () => {
  rejects('{} {}', { code: 'json.trailing-content', column: 4 })
  rejects('[tru]', { code: 'json.unexpected-character' })
  rejects('', { code: 'json.unexpected-end' })
  rejects('[[[1]]]', { code: 'json.depth-limit', pointer: '/0/0' }, { maxDepth: 2 })
  assert.doesNotThrow(() => parseJsonText('[[1]]', { maxDepth: 2 }))
  assert.doesNotThrow(() => parseJsonText(`${'['.repeat(500)}${']'.repeat(500)}`))
})

test('decodes UTF-8 strictly and reports a leading byte-order mark', () => {
  assert.deepEqual(decodeJsonSource(new TextEncoder().encode('\uFEFF{}')), { text: '{}', bom: true })
  assert.deepEqual(decodeJsonSource('{}'), { text: '{}', bom: false })
  assert.throws(() => decodeJsonSource(new Uint8Array([0x22, 0xff, 0x22])), (error) => error.code === 'json.encoding')
  assert.throws(() => decodeJsonSource(42), TypeError)
})
