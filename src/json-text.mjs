/** @file Strict, position-aware JSON reader that keeps authored lexemes and rejects ambiguous input. */

/** Default nesting limit; deeper input fails with a precise diagnostic instead of exhausting the call stack. */
export const DEFAULT_MAX_DEPTH = 512

/**
 * Error raised for malformed or ambiguous JSON input.
 * Carries a stable diagnostic code, the UTF-16 offset, the 1-based line/column and, where known, the JSON Pointer.
 */
export class JsonInputError extends Error {
  /**
   * @param {string} code - Stable machine-readable diagnostic code.
   * @param {string} message - Human-readable explanation.
   * @param {{offset: number, line: number, column: number, pointer?: string}} location - Source position.
   */
  constructor(code, message, location) {
    super(message)
    this.name = 'JsonInputError'
    this.code = code
    Object.assign(this, location)
  }
}

/**
 * Escape one JSON Pointer reference token as defined by RFC 6901.
 * @param {string} token - Object member name or decimal array index.
 * @returns {string} Token with `~` and `/` escaped.
 */
export function escapePointerToken(token) {
  return token.replaceAll('~', '~0').replaceAll('/', '~1')
}

/**
 * Compute a 1-based line and column (in UTF-16 code units) for an offset.
 * @param {string} text - Complete source text.
 * @param {number} offset - Zero-based UTF-16 offset.
 * @returns {{offset: number, line: number, column: number}} Position for diagnostics.
 */
export function positionOf(text, offset) {
  let line = 1
  let start = 0
  for (let index = text.indexOf('\n'); index !== -1 && index < offset; index = text.indexOf('\n', index + 1)) {
    line += 1
    start = index + 1
  }
  return { offset, line, column: offset - start + 1 }
}

/**
 * Decode caller-supplied JSON text, refusing malformed UTF-8 instead of substituting replacement characters.
 * @param {string | Uint8Array} source - JSON text or its UTF-8 bytes.
 * @returns {{text: string, bom: boolean}} Text without a leading byte-order mark, and whether one was present.
 */
export function decodeJsonSource(source) {
  let text
  if (typeof source === 'string') text = source
  else if (source instanceof Uint8Array) {
    try {
      text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(source)
    } catch {
      throw new JsonInputError('json.encoding', 'Input is not well-formed UTF-8.', { offset: 0, line: 1, column: 1 })
    }
  } else throw new TypeError('JSON source must be a string or a Uint8Array.')
  const bom = text.startsWith('﻿')
  return { text: bom ? text.slice(1) : text, bom }
}

/**
 * Parse JSON into an ordered, pointer-addressed node tree plus a plain value for schema validation.
 *
 * Node shapes: `{type: 'object', pointer, offset, members: [{key, node}]}`, `{type: 'array', pointer, offset, items}`,
 * `{type: 'string', pointer, offset, value}`, `{type: 'number', pointer, offset, lexeme}`,
 * `{type: 'boolean', pointer, offset, value}` and `{type: 'null', pointer, offset}`.
 * Duplicate member names, invalid grammar, trailing content and excessive nesting are rejected.
 * Number lexemes are retained exactly; the plain value uses `Number` only for schema type checks.
 * Plain objects have a null prototype so member names such as `__proto__` remain ordinary data.
 *
 * @param {string} text - Complete JSON text (without a byte-order mark).
 * @param {{maxDepth?: number}} [options] - Nesting limit.
 * @returns {{root: object, value: unknown}} Node tree and equivalent plain value.
 */
export function parseJsonText(text, { maxDepth = DEFAULT_MAX_DEPTH } = {}) {
  let index = 0

  /**
   * Raise a positioned syntax diagnostic.
   * @param {string} code - Diagnostic code.
   * @param {string} message - Explanation.
   * @param {number} [at] - Offset, defaulting to the cursor.
   * @param {string} [pointer] - Enclosing JSON Pointer.
   * @returns {never} Always throws.
   */
  function fail(code, message, at = index, pointer) {
    throw new JsonInputError(code, message, { ...positionOf(text, at), ...(pointer === undefined ? {} : { pointer }) })
  }

  /** Skip the four JSON whitespace characters only. @returns {void} */
  function skipWhitespace() {
    for (;;) {
      const code = text.charCodeAt(index)
      if (code === 0x20 || code === 0x0a || code === 0x0d || code === 0x09) index += 1
      else return
    }
  }

  /**
   * Read one string token starting at an opening quote.
   * @param {string} pointer - Pointer used in diagnostics.
   * @returns {string} Decoded string.
   */
  function readString(pointer) {
    const start = index
    index += 1
    let result = ''
    let segment = index
    for (;;) {
      if (index >= text.length) fail('json.unterminated-string', 'Unterminated string.', start, pointer)
      const code = text.charCodeAt(index)
      if (code === 0x22) {
        result += text.slice(segment, index)
        index += 1
        return result
      }
      if (code < 0x20) fail('json.control-character', `Unescaped control character U+${code.toString(16).toUpperCase().padStart(4, '0')} in string.`, index, pointer)
      if (code !== 0x5c) {
        index += 1
        continue
      }
      result += text.slice(segment, index)
      const escape = text[index + 1]
      const simple = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' }[escape]
      if (simple !== undefined) {
        result += simple
        index += 2
      } else if (escape === 'u') {
        const hex = text.slice(index + 2, index + 6)
        if (!/^[0-9A-Fa-f]{4}$/u.test(hex)) fail('json.invalid-escape', 'Invalid \\u escape.', index, pointer)
        result += String.fromCharCode(Number.parseInt(hex, 16))
        index += 6
      } else fail('json.invalid-escape', 'Invalid escape sequence.', index, pointer)
      segment = index
    }
  }

  /**
   * Read one value at the cursor.
   * @param {string} pointer - JSON Pointer of the value.
   * @param {number} depth - Current container depth.
   * @returns {{node: object, value: unknown}} Node and plain value.
   */
  function readValue(pointer, depth) {
    skipWhitespace()
    const offset = index
    const char = text[index]
    if (char === '{' || char === '[') {
      if (depth >= maxDepth) fail('json.depth-limit', `Nesting exceeds the supported depth of ${maxDepth}.`, offset, pointer)
      index += 1
      skipWhitespace()
      if (char === '{') {
        const members = []
        const value = Object.create(null)
        const seen = new Map()
        if (text[index] === '}') {
          index += 1
          return { node: { type: 'object', pointer, offset, members }, value }
        }
        for (;;) {
          skipWhitespace()
          if (text[index] !== '"') fail('json.expected-name', 'Expected a member name string.', index, pointer)
          const keyOffset = index
          const key = readString(pointer)
          if (seen.has(key)) {
            const childPointer = `${pointer}/${escapePointerToken(key)}`
            const first = positionOf(text, seen.get(key))
            fail('json.duplicate-key', `Duplicate member name ${JSON.stringify(key)}; first occurrence at line ${first.line}, column ${first.column}.`, keyOffset, childPointer)
          }
          seen.set(key, keyOffset)
          skipWhitespace()
          if (text[index] !== ':') fail('json.expected-colon', 'Expected ":" after member name.', index, pointer)
          index += 1
          const child = readValue(`${pointer}/${escapePointerToken(key)}`, depth + 1)
          members.push({ key, node: child.node })
          value[key] = child.value
          skipWhitespace()
          if (text[index] === ',') {
            index += 1
            continue
          }
          if (text[index] === '}') {
            index += 1
            return { node: { type: 'object', pointer, offset, members }, value }
          }
          fail('json.expected-delimiter', 'Expected "," or "}" in object.', index, pointer)
        }
      }
      const items = []
      const value = []
      if (text[index] === ']') {
        index += 1
        return { node: { type: 'array', pointer, offset, items }, value }
      }
      for (;;) {
        const child = readValue(`${pointer}/${items.length}`, depth + 1)
        items.push(child.node)
        value.push(child.value)
        skipWhitespace()
        if (text[index] === ',') {
          index += 1
          continue
        }
        if (text[index] === ']') {
          index += 1
          return { node: { type: 'array', pointer, offset, items }, value }
        }
        fail('json.expected-delimiter', 'Expected "," or "]" in array.', index, pointer)
      }
    }
    if (char === '"') {
      const value = readString(pointer)
      return { node: { type: 'string', pointer, offset, value }, value }
    }
    for (const [literal, value] of [['true', true], ['false', false], ['null', null]])
      if (text.startsWith(literal, index)) {
        index += literal.length
        return { node: value === null ? { type: 'null', pointer, offset } : { type: 'boolean', pointer, offset, value }, value }
      }
    const match = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/uy
    match.lastIndex = index
    const number = match.exec(text)
    if (number) {
      index += number[0].length
      return { node: { type: 'number', pointer, offset, lexeme: number[0] }, value: Number(number[0]) }
    }
    if (index >= text.length) fail('json.unexpected-end', 'Unexpected end of input.', index, pointer)
    return fail('json.unexpected-character', `Unexpected character ${JSON.stringify(char)}.`, index, pointer)
  }

  const result = readValue('', 0)
  skipWhitespace()
  if (index !== text.length) fail('json.trailing-content', 'Unexpected content after the JSON value.')
  return { root: result.node, value: result.value }
}
