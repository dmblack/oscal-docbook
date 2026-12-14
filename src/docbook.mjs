/** @file Minimal DocBook 5.0 node model and deterministic XML serializer that never drops or alters text. */

/** DocBook 5.0 namespace, declared on every serialized document root. */
export const DOCBOOK_NAMESPACE = 'http://docbook.org/ns/docbook'

/** XLink namespace, used by `xlink:href` and `xlink:title` on links. */
export const XLINK_NAMESPACE = 'http://www.w3.org/1999/xlink'

/**
 * Error raised when a node cannot be serialized as well-formed XML 1.0 without changing its content.
 * Carries a stable diagnostic code and the offending UTF-16 index within the value.
 */
export class DocBookError extends Error {
  /**
   * @param {string} code - Stable machine-readable diagnostic code.
   * @param {string} message - Human-readable explanation.
   * @param {{index?: number}} [details] - Position of the offending character within the value.
   */
  constructor(code, message, details = {}) {
    super(message)
    this.name = 'DocBookError'
    this.code = code
    Object.assign(this, details)
  }
}

/**
 * Create a text node. Text is kept exactly; escaping happens only during serialization.
 * @param {string} value - Character content.
 * @returns {{type: 'text', value: string}} Text node.
 */
export function text(value) {
  return { type: 'text', value }
}

/**
 * Create an element node in the DocBook namespace.
 * Attribute order is the order given, so serialization is deterministic for a deterministic caller.
 * @param {string} name - Local element name, such as `para`.
 * @param {Record<string, string>} [attributes] - Attribute values keyed by qualified name, such as `xlink:href`.
 * @param {Array<object>} [children] - Child element and text nodes.
 * @returns {{type: 'element', name: string, attributes: Record<string, string>, children: Array<object>}} Element node.
 */
export function element(name, attributes = {}, children = []) {
  return { type: 'element', name, attributes: Object.assign(Object.create(null), attributes), children }
}

/**
 * Find the first character that XML 1.0 cannot represent, even as a character reference.
 * These are C0 controls other than tab, line feed and carriage return; lone surrogates; U+FFFE and U+FFFF.
 * @param {string} value - Candidate character content or attribute value.
 * @returns {number} UTF-16 index of the first unrepresentable character, or -1 when every character is allowed.
 */
export function invalidXmlCharacterIndex(value) {
  for (let index = 0; index < value.length; index += 1) {
    const unit = value.charCodeAt(index)
    if (unit < 0x20) {
      if (unit !== 0x09 && unit !== 0x0a && unit !== 0x0d) return index
    } else if (unit >= 0xd800 && unit <= 0xdbff) {
      const next = value.charCodeAt(index + 1)
      if (!(next >= 0xdc00 && next <= 0xdfff)) return index
      index += 1
    } else if ((unit >= 0xdc00 && unit <= 0xdfff) || unit === 0xfffe || unit === 0xffff) {
      return index
    }
  }
  return -1
}

/**
 * Reject a value that XML 1.0 cannot carry.
 * @param {string} value - Character content or attribute value.
 * @param {string} context - Where the value appears, for the diagnostic.
 * @returns {void}
 */
function assertXmlCharacters(value, context) {
  const index = invalidXmlCharacterIndex(value)
  if (index !== -1) {
    const unit = value.charCodeAt(index).toString(16).toUpperCase().padStart(4, '0')
    throw new DocBookError('docbook.xml-character', `${context} contains U+${unit} at index ${index}, which XML 1.0 cannot represent`, { index })
  }
}

/**
 * Escape character content. Carriage returns become references so XML end-of-line handling cannot change them.
 * @param {string} value - Character content.
 * @returns {string} Escaped content.
 */
function escapeText(value) {
  return value.replace(/[&<>\r]/g, /** Replace one reserved character. @param {string} character - Matched character. @returns {string} Its reference. */ (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\r': '&#13;' })[character])
}

/**
 * Escape an attribute value. Whitespace controls become references so attribute normalization cannot change them.
 * @param {string} value - Attribute value.
 * @returns {string} Escaped value for a double-quoted attribute.
 */
function escapeAttribute(value) {
  return value.replace(/[&<>"\t\n\r]/g, /** Replace one reserved character. @param {string} character - Matched character. @returns {string} Its reference. */ (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\t': '&#9;', '\n': '&#10;', '\r': '&#13;' })[character])
}

/**
 * Serialize nodes without adding or removing whitespace.
 * @param {Array<object>} nodes - Element and text nodes.
 * @param {Record<string, string>} [rootAttributes] - Extra attributes for each top-level element, such as namespace declarations.
 * @returns {string} XML text.
 */
export function serializeNodes(nodes, rootAttributes) {
  let output = ''
  for (const node of nodes) {
    if (node.type === 'text') {
      assertXmlCharacters(node.value, 'Text')
      output += escapeText(node.value)
    } else if (node.type === 'element') {
      output += `<${node.name}`
      for (const [name, value] of Object.entries({ ...rootAttributes, ...node.attributes })) {
        assertXmlCharacters(value, `Attribute ${name} of <${node.name}>`)
        output += ` ${name}="${escapeAttribute(value)}"`
      }
      output += node.children.length === 0 ? '/>' : `>${serializeNodes(node.children)}</${node.name}>`
    } else {
      throw new DocBookError('docbook.node-type', `Unknown node type ${String(node.type)}`)
    }
  }
  return output
}

/**
 * Serialize one root element as a complete DocBook 5.0 document.
 * @param {object} root - Root element, such as `article` or `book`.
 * @returns {string} XML document with declaration, namespaces and `version="5.0"`, ending with a line feed.
 */
export function serializeDocument(root) {
  if (root?.type !== 'element') throw new DocBookError('docbook.root', 'A DocBook document needs one root element')
  const namespaces = { xmlns: DOCBOOK_NAMESPACE, 'xmlns:xlink': XLINK_NAMESPACE, version: '5.0' }
  return `<?xml version="1.0" encoding="UTF-8"?>\n${serializeNodes([root], namespaces)}\n`
}
