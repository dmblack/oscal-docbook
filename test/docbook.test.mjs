/** @file Tests for the DocBook node model and its lossless, deterministic serializer. */
import assert from 'node:assert/strict'
import test from 'node:test'
import { DocBookError, element, invalidXmlCharacterIndex, serializeDocument, serializeNodes, text } from '../src/docbook.mjs'

test('serializes text and attributes without changing any character', () => {
  const nodes = [element('para', { role: 'a"b&c<d>\te\nf\rg' }, [text('x & y < z > w\r\n'), element('emphasis'), text('')])]
  assert.equal(serializeNodes(nodes), '<para role="a&quot;b&amp;c&lt;d&gt;&#9;e&#10;f&#13;g">x &amp; y &lt; z &gt; w&#13;\n<emphasis/></para>')
})

test('serializes a complete DocBook 5.0 document deterministically', () => {
  /** Build the same document twice. @returns {string} Serialized document. */
  const build = () => serializeDocument(element('article', {}, [element('title', {}, [text('T')]), element('para', {}, [element('link', { 'xlink:href': 'https://example.org/' }, [text('L')])])]))
  const expected = '<?xml version="1.0" encoding="UTF-8"?>\n<article xmlns="http://docbook.org/ns/docbook" xmlns:xlink="http://www.w3.org/1999/xlink" version="5.0"><title>T</title><para><link xlink:href="https://example.org/">L</link></para></article>\n'
  assert.equal(build(), expected)
  assert.equal(build(), expected)
})

test('finds characters XML 1.0 cannot represent', () => {
  assert.equal(invalidXmlCharacterIndex('tab\tlf\ncr\r ok \u{1F600}'), -1)
  assert.equal(invalidXmlCharacterIndex('a\u0000'), 1)
  assert.equal(invalidXmlCharacterIndex('\u000B'), 0)
  assert.equal(invalidXmlCharacterIndex('ab\uD800'), 2)
  assert.equal(invalidXmlCharacterIndex('\uDC00x'), 0)
  assert.equal(invalidXmlCharacterIndex('x￾'), 1)
  assert.equal(invalidXmlCharacterIndex('￿'), 0)
})

test('refuses to serialize unrepresentable characters instead of dropping them', () => {
  assert.throws(() => serializeNodes([text('a\u0001b')]), { name: 'DocBookError', code: 'docbook.xml-character', index: 1 })
  assert.throws(() => serializeNodes([element('para', { role: '\uD800' })]), (error) => error instanceof DocBookError && /Attribute role of <para>/.test(error.message))
  assert.throws(() => serializeNodes([{ type: 'comment', value: 'x' }]), { code: 'docbook.node-type' })
  assert.throws(() => serializeDocument(text('x')), { code: 'docbook.root' })
})
