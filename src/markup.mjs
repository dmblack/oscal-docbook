/**
 * @file Renders OSCAL `markup-line` and `markup-multiline` Markdown as DocBook 5.0 nodes.
 *
 * Syntax follows the Metaschema markup specification (https://pages.nist.gov/metaschema/specification/datatypes/):
 * CommonMark without link references, plus `"quoted"` text, `~subscript~`, `^superscript^`,
 * `{{ insert: type, id-ref }}` and GFM pipe tables in multiline markup. Where the specification is silent, the
 * delimiter and insert rules follow NIST's reference parser, metaschema-java (`FlexmarkConfiguration`,
 * `InsertAnchorExtension`, `HtmlQuoteTagExtension`). The resulting structure must fit NIST's markup XSDs.
 * Anything without a defined DocBook representation fails with a `MarkupError` instead of being dropped or guessed.
 */
import { fromMarkdown } from 'mdast-util-from-markdown'
import { gfmTableFromMarkdown } from 'mdast-util-gfm-table'
import { gfmTable } from 'micromark-extension-gfm-table'
import { markdownLineEnding } from 'micromark-util-character'
import { classifyCharacter } from 'micromark-util-classify-character'
import { element, invalidXmlCharacterIndex, text } from './docbook.mjs'

/** Character codes used by the syntax extension. */
const CODE = { quotationMark: 34, caret: 94, tilde: 126, leftBrace: 123, rightBrace: 125, horizontalTab: -2, virtualSpace: -1 }

/** `classifyCharacter` groups: Unicode whitespace (including line endings and the end of input) and punctuation. */
const GROUP = { whitespace: 1, punctuation: 2 }

/** metaschema-java's insert pattern, anchored to the whole construct. */
const INSERT_PATTERN = /^\{\{\s*insert:\s*(\S+),\s*(\S+)\s*\}\}$/u

/** XML NCName, required of an insert's `type` and `id-ref` by NIST's `insertType`. */
const NCNAME_PATTERN = /^[\p{L}_][\p{L}\p{Nd}\p{Mn}\p{Mc}\p{Pc}\p{Cf}._\-·̀-ͯ‿-⁀]*$/u

/** Letter or decimal digit, as `Character.isLetterOrDigit` tests next to a quote delimiter. */
const LETTER_OR_DIGIT = /[\p{L}\p{Nd}]/u

/** Node type created for a matched delimiter pair, keyed by delimiter character. */
const PAIR_TYPE = { '"': 'oscalQuote', '^': 'oscalSuperscript', '~': 'oscalSubscript' }

/** Block constructs that cannot occur in inline `markup-line` content, so they are not recognized there. */
const LINE_DISABLED = ['blockQuote', 'codeFenced', 'codeIndented', 'definition', 'headingAtx', 'htmlFlow', 'list', 'setextUnderline', 'thematicBreak']

/** Elements DocBook 5.0 permits inside `subscript` and `superscript` (`db._text`) that this renderer can produce. */
const SCRIPT_CHILDREN = new Set(['subscript', 'superscript', 'link', 'inlinemediaobject', 'phrase'])

/**
 * Error raised for Markdown that cannot be rendered without loss or invention.
 * Carries a stable diagnostic code, the JSON Pointer of the string and the position within the Markdown.
 */
export class MarkupError extends Error {
  /**
   * @param {string} code - Stable machine-readable diagnostic code.
   * @param {string} message - Human-readable explanation.
   * @param {{pointer: string, offset?: number, line?: number, column?: number}} location - Source position.
   */
  constructor(code, message, location) {
    super(message)
    this.name = 'MarkupError'
    this.code = code
    Object.assign(this, location)
  }
}

/**
 * Tokenize a run of one delimiter character (`"`, `^` or `~`), recording whether it may open or close a pair.
 * Flanking follows CommonMark. `^` may always open and close; `"` additionally needs no letter or digit outside it.
 * @this {object} Micromark tokenize context.
 * @param {object} effects - Micromark effects.
 * @param {Function} ok - Success state.
 * @param {Function} nok - Failure state.
 * @returns {Function} Start state.
 */
function tokenizeDelimiter(effects, ok, nok) {
  const previous = this.previous
  const events = this.events
  let marker
  return start

  /**
   * At the first delimiter character; a run is only tokenized from its first unescaped character.
   * @param {number} code - Current character code.
   * @returns {Function | undefined} Next state.
   */
  function start(code) {
    if (previous === code && events.at(-1)?.[1].type !== 'characterEscape') return nok(code)
    marker = code
    effects.enter('oscalDelimiter')
    return inside(code)
  }

  /**
   * Inside the run; on its end, classify the characters on either side.
   * @param {number} code - Current character code.
   * @returns {Function | undefined} Next state.
   */
  function inside(code) {
    if (code === marker) {
      effects.consume(code)
      return inside
    }
    const token = effects.exit('oscalDelimiter')
    const before = classifyCharacter(previous)
    const after = classifyCharacter(code)
    const leftFlanking = after !== GROUP.whitespace && (after !== GROUP.punctuation || Boolean(before))
    const rightFlanking = before !== GROUP.whitespace && (before !== GROUP.punctuation || Boolean(after))
    if (marker === CODE.caret) {
      token._open = true
      token._close = true
    } else if (marker === CODE.tilde) {
      token._open = leftFlanking
      token._close = rightFlanking
    } else {
      token._open = leftFlanking && !isLetterOrDigit(previous)
      token._close = rightFlanking && !isLetterOrDigit(code)
    }
    return ok(code)
  }
}

/**
 * Whether a micromark character code is a letter or decimal digit.
 * @param {number | null} code - Character code; null and negative codes are the end of input or virtual whitespace.
 * @returns {boolean} True for letters and digits.
 */
function isLetterOrDigit(code) {
  return typeof code === 'number' && code >= 0 && LETTER_OR_DIGIT.test(String.fromCharCode(code))
}

/**
 * Tokenize `{{ insert: type, id-ref }}`. The construct ends at the first `}}` on the same line and must match
 * metaschema-java's insert pattern; otherwise the characters remain text.
 * @param {object} effects - Micromark effects.
 * @param {Function} ok - Success state.
 * @param {Function} nok - Failure state.
 * @returns {Function} Start state.
 */
function tokenizeInsert(effects, ok, nok) {
  let source = ''
  return start

  /**
   * At the first `{`.
   * @param {number} code - Current character code.
   * @returns {Function} Next state.
   */
  function start(code) {
    effects.enter('oscalInsert')
    return take(code, second)
  }

  /**
   * At the second `{`.
   * @param {number} code - Current character code.
   * @returns {Function | undefined} Next state.
   */
  function second(code) {
    return code === CODE.leftBrace ? take(code, body) : nok(code)
  }

  /**
   * Inside the construct, before its closing braces.
   * @param {number | null} code - Current character code.
   * @returns {Function | undefined} Next state.
   */
  function body(code) {
    if (code === null || markdownLineEnding(code)) return nok(code)
    return take(code, code === CODE.rightBrace ? closing : body)
  }

  /**
   * After one `}`.
   * @param {number | null} code - Current character code.
   * @returns {Function | undefined} Next state.
   */
  function closing(code) {
    return code === CODE.rightBrace ? take(code, done) : body(code)
  }

  /**
   * After `}}`: accept only an exact insert.
   * @param {number | null} code - Current character code.
   * @returns {Function | undefined} Next state.
   */
  function done(code) {
    if (!INSERT_PATTERN.test(source)) return nok(code)
    effects.exit('oscalInsert')
    return ok(code)
  }

  /**
   * Consume one character and record its text.
   * @param {number} code - Character code to consume.
   * @param {Function} next - State to continue with.
   * @returns {Function} The next state.
   */
  function take(code, next) {
    if (code === CODE.horizontalTab) source += '\t'
    else if (code !== CODE.virtualSpace) source += String.fromCharCode(code)
    effects.consume(code)
    return next
  }
}

/** Micromark syntax extension for OSCAL delimiters and inserts. */
const delimiterConstruct = { name: 'oscalDelimiter', tokenize: tokenizeDelimiter }
/** Micromark construct for `{{ insert: … }}`. */
const insertConstruct = { name: 'oscalInsert', tokenize: tokenizeInsert }
/** Text-level registrations, keyed by the character that starts each construct. */
const oscalSyntax = { text: { [CODE.quotationMark]: delimiterConstruct, [CODE.caret]: delimiterConstruct, [CODE.tilde]: delimiterConstruct, [CODE.leftBrace]: insertConstruct } }

/** Mdast extension turning the OSCAL tokens into intermediate nodes. */
const oscalFromMarkdown = {
  enter: {
    /**
     * Start a delimiter run node.
     * @this {object} Mdast compile context.
     * @param {object} token - Micromark token.
     * @returns {void}
     */
    oscalDelimiter(token) {
      this.enter({ type: 'oscalDelimiter', value: this.sliceSerialize(token), canOpen: token._open, canClose: token._close }, token)
    },
    /**
     * Start an insert node.
     * @this {object} Mdast compile context.
     * @param {object} token - Micromark token.
     * @returns {void}
     */
    oscalInsert(token) {
      const [, insertType, idRef] = INSERT_PATTERN.exec(this.sliceSerialize(token))
      this.enter({ type: 'oscalInsert', insertType, idRef }, token)
    }
  },
  exit: {
    /**
     * Finish a delimiter run node.
     * @this {object} Mdast compile context.
     * @param {object} token - Micromark token.
     * @returns {void}
     */
    oscalDelimiter(token) {
      this.exit(token)
    },
    /**
     * Finish an insert node.
     * @this {object} Mdast compile context.
     * @param {object} token - Micromark token.
     * @returns {void}
     */
    oscalInsert(token) {
      this.exit(token)
    }
  }
}

/**
 * Pair delimiter runs in one list of phrasing nodes and wrap each matched pair, innermost first.
 * Each pair consumes one character from each run, as metaschema-java's delimiter processors do. A run closes
 * only against earlier runs; once it finds no opener, its remaining characters can only open. Delimiters
 * between a matched pair are no longer available, as in CommonMark's delimiter algorithm. Unmatched
 * delimiters become text. Pairing never crosses emphasis, link or other container boundaries.
 * @param {Array<object>} children - Phrasing nodes, possibly containing `oscalDelimiter` nodes.
 * @returns {Array<object>} Nodes with pairs wrapped and leftover delimiters as text.
 */
function pairDelimiters(children) {
  const sequence = []
  for (const node of children) {
    if (node.type !== 'oscalDelimiter') {
      sequence.push({ node })
      continue
    }
    for (let index = 0; index < node.value.length; index += 1) {
      const offset = node.position.start.offset + index
      const position = { start: shift(node.position.start, index), end: shift(node.position.start, index + 1) }
      sequence.push({ marker: node.value[index], run: node, canOpen: node.canOpen, canClose: node.canClose, offset, position })
    }
  }
  if (!sequence.some(/** Whether an item is a delimiter. @param {object} item - Sequence item. @returns {boolean} True for a delimiter. */ (item) => item.marker)) return children

  const closers = new Map()
  const stack = []
  const bottom = { '"': 0, '^': 0, '~': 0 }
  let openingRun = null
  sequence.forEach(/** Process one item, left to right. @param {object} item - Sequence item. @param {number} index - Its index. @returns {void} */ (item, index) => {
    if (!item.marker) return
    if (item.canClose && item.run !== openingRun) {
      let found = -1
      for (let depth = stack.length - 1; depth >= Math.min(bottom[item.marker], stack.length); depth -= 1) {
        if (sequence[stack[depth]].marker === item.marker) {
          found = depth
          break
        }
      }
      if (found !== -1) {
        closers.set(stack[found], index)
        stack.length = found
        for (const marker of Object.keys(bottom)) bottom[marker] = Math.min(bottom[marker], found)
        return
      }
      bottom[item.marker] = stack.length
      openingRun = item.run
    }
    if (item.canOpen) stack.push(index)
  })

  /**
   * Build nodes for a range of the sequence.
   * @param {number} from - First index, inclusive.
   * @param {number} to - Last index, exclusive.
   * @returns {Array<object>} Nodes with adjacent text merged.
   */
  function build(from, to) {
    const output = []
    for (let index = from; index < to; index += 1) {
      const item = sequence[index]
      if (!item.marker) {
        appendNode(output, item.node)
      } else if (closers.has(index)) {
        const close = closers.get(index)
        output.push({ type: PAIR_TYPE[item.marker], children: build(index + 1, close), position: { start: item.position.start, end: sequence[close].position.end } })
        index = close
      } else {
        appendNode(output, { type: 'text', value: item.marker, position: item.position })
      }
    }
    return output
  }
  return build(0, sequence.length)
}

/**
 * Append a node, merging it into a preceding text node.
 * @param {Array<object>} output - Nodes built so far.
 * @param {object} node - Node to append.
 * @returns {void}
 */
function appendNode(output, node) {
  const last = output.at(-1)
  if (node.type === 'text' && last?.type === 'text') {
    output[output.length - 1] = { type: 'text', value: last.value + node.value, position: { start: last.position.start, end: node.position.end } }
  } else {
    output.push(node)
  }
}

/**
 * Advance a point within one line.
 * @param {{line: number, column: number, offset: number}} point - Mdast point.
 * @param {number} count - Characters to advance.
 * @returns {{line: number, column: number, offset: number}} Shifted point.
 */
function shift(point, count) {
  return { line: point.line, column: point.column + count, offset: point.offset + count }
}

/**
 * Resolve delimiter pairs throughout a tree, children before parents.
 * @param {object} node - Mdast node.
 * @returns {void}
 */
function resolveDelimiters(node) {
  if (!Array.isArray(node.children)) return
  for (const child of node.children) resolveDelimiters(child)
  node.children = pairDelimiters(node.children)
}

/**
 * Parse OSCAL Markdown into an mdast tree with OSCAL constructs resolved.
 * @param {string} markdown - Markdown source.
 * @param {'markup-line' | 'markup-multiline'} datatype - Metaschema markup datatype.
 * @returns {object} Mdast root.
 */
export function parseMarkup(markdown, datatype) {
  const multiline = datatype === 'markup-multiline'
  const extensions = multiline ? [gfmTable(), oscalSyntax] : [oscalSyntax, { disable: { null: LINE_DISABLED } }]
  const mdastExtensions = multiline ? [gfmTableFromMarkdown(), oscalFromMarkdown] : [oscalFromMarkdown]
  const tree = fromMarkdown(markdown, { extensions, mdastExtensions })
  resolveDelimiters(tree)
  return tree
}

/**
 * Render OSCAL Markdown as DocBook 5.0 nodes.
 * `markup-line` yields inline nodes. `markup-multiline` yields block nodes.
 * @param {string} markdown - Markdown source string from the OSCAL document.
 * @param {object} options - Rendering context.
 * @param {'markup-line' | 'markup-multiline'} options.datatype - Metaschema markup datatype of the value.
 * @param {string} [options.pointer] - JSON Pointer of the string, for diagnostics.
 * @param {(insert: {type: string, idRef: string, pointer: string}) => Array<object>} [options.insert] - Supplies
 *   the DocBook inline nodes for a parameter or other insert. Required when the Markdown contains an insert.
 * @returns {Array<object>} DocBook nodes.
 */
export function renderMarkup(markdown, { datatype, pointer = '', insert } = {}) {
  if (datatype !== 'markup-line' && datatype !== 'markup-multiline') throw new TypeError(`Unsupported markup datatype ${String(datatype)}`)
  const context = { markdown, pointer, insert }
  const invalid = invalidXmlCharacterIndex(markdown)
  if (invalid !== -1) fail(context, 'markup.xml-character', `Character U+${markdown.charCodeAt(invalid).toString(16).toUpperCase().padStart(4, '0')} cannot be represented in XML 1.0`, invalid)
  const tree = parseMarkup(markdown, datatype)
  if (datatype === 'markup-multiline') return renderBlocks(tree.children, context)
  if (tree.children.length === 0) return []
  if (tree.children.length > 1) fail(context, 'markup.line-blocks', 'markup-line content cannot contain a blank line', tree.children[1].position.start.offset)
  return renderInlines(tree.children[0].children, context)
}

/**
 * Throw a diagnostic located in the Markdown source.
 * @param {{markdown: string, pointer: string}} context - Rendering context.
 * @param {string} code - Diagnostic code.
 * @param {string} message - Explanation.
 * @param {number} offset - UTF-16 offset in the Markdown.
 * @returns {never}
 */
function fail(context, code, message, offset) {
  let line = 1
  let lineStart = 0
  for (let index = 0; index < offset; index += 1) {
    if (context.markdown[index] === '\n' || (context.markdown[index] === '\r' && context.markdown[index + 1] !== '\n')) {
      line += 1
      lineStart = index + 1
    }
  }
  const column = offset - lineStart + 1
  throw new MarkupError(code, `${message} (${context.pointer || '/'}, Markdown line ${line}, column ${column})`, { pointer: context.pointer, offset, line, column })
}

/**
 * Throw a diagnostic for an mdast node.
 * @param {object} context - Rendering context.
 * @param {object} node - Offending node.
 * @param {string} code - Diagnostic code.
 * @param {string} message - Explanation.
 * @returns {never}
 */
function failAt(context, node, code, message) {
  fail(context, code, message, node.position?.start.offset ?? 0)
}

/**
 * Render block-level mdast nodes.
 * @param {Array<object>} nodes - Flow content.
 * @param {object} context - Rendering context.
 * @returns {Array<object>} DocBook block nodes.
 */
function renderBlocks(nodes, context) {
  return nodes.map(/** Render one block. @param {object} node - Mdast node. @returns {object} DocBook node. */ (node) => renderBlock(node, context))
}

/**
 * Render one block-level mdast node.
 * @param {object} node - Mdast node.
 * @param {object} context - Rendering context.
 * @returns {object} DocBook block node.
 */
function renderBlock(node, context) {
  switch (node.type) {
    case 'paragraph':
      return element('para', {}, renderInlines(node.children, context))
    case 'heading':
      return element('bridgehead', node.depth <= 5 ? { renderas: `sect${node.depth}` } : { renderas: 'other', otherrenderas: `sect${node.depth}` }, renderInlines(node.children, context))
    case 'list': {
      const loose = node.spread || node.children.some(/** Whether an item is loose. @param {object} item - List item. @returns {boolean} True when loose. */ (item) => item.spread)
      const attributes = loose ? {} : { spacing: 'compact' }
      if (node.ordered && node.start !== 1) attributes.startingnumber = String(node.start)
      return element(node.ordered ? 'orderedlist' : 'itemizedlist', attributes, node.children.map(/** Render one item. @param {object} item - List item. @returns {object} DocBook listitem. */ (item) => element('listitem', {}, blocksOrEmpty(item.children, context))))
    }
    case 'blockquote':
      return element('blockquote', {}, blocksOrEmpty(node.children, context))
    case 'code':
      if (node.meta) failAt(context, node, 'markup.code-info', 'A code block info string after its language has no DocBook representation')
      checkText(node.value, node, context)
      return element('programlisting', node.lang ? { language: checkText(node.lang, node, context) } : {}, node.value === '' ? [] : [text(node.value)])
    case 'table':
      return renderTable(node, context)
    case 'thematicBreak':
      return failAt(context, node, 'markup.thematic-break', 'Thematic breaks (NIST <hr>) are not supported')
    case 'html':
      return failAt(context, node, 'markup.raw-html', 'Raw HTML is not supported in OSCAL Markdown')
    case 'definition':
      return failAt(context, node, 'markup.link-reference', 'Link reference definitions are not supported by Metaschema markup')
    default:
      return failAt(context, node, 'markup.unsupported', `Markdown construct ${node.type} is not supported`)
  }
}

/**
 * Render a container's blocks; an empty container gets one empty paragraph, as DocBook requires a block.
 * @param {Array<object>} nodes - Flow content.
 * @param {object} context - Rendering context.
 * @returns {Array<object>} DocBook block nodes.
 */
function blocksOrEmpty(nodes, context) {
  return nodes.length === 0 ? [element('para')] : renderBlocks(nodes, context)
}

/**
 * Render a GFM table as a DocBook HTML-model `informaltable` of rows, as NIST's `tableType` is a list of rows.
 * The first row's cells are header cells. A row with more cells than the header fails, because GFM would drop them.
 * @param {object} node - Mdast table.
 * @param {object} context - Rendering context.
 * @returns {object} DocBook informaltable.
 */
function renderTable(node, context) {
  const columns = node.children[0].children.length
  const rows = node.children.map(/** Render one row. @param {object} row - Table row. @param {number} rowIndex - Row index. @returns {object} DocBook tr. */ (row, rowIndex) => {
    if (row.children.length > columns) failAt(context, row.children[columns], 'markup.table-cells', `Table row has ${row.children.length} cells but the header has ${columns}`)
    const cells = []
    for (let column = 0; column < columns; column += 1) {
      const cell = row.children[column]
      const align = node.align?.[column]
      cells.push(element(rowIndex === 0 ? 'th' : 'td', align ? { align } : {}, cell ? renderInlines(cell.children, context) : []))
    }
    return element('tr', {}, cells)
  })
  return element('informaltable', {}, rows)
}

/**
 * Render phrasing mdast nodes.
 * @param {Array<object>} nodes - Phrasing content.
 * @param {object} context - Rendering context.
 * @returns {Array<object>} DocBook inline nodes.
 */
function renderInlines(nodes, context) {
  return nodes.flatMap(/** Render one inline node. @param {object} node - Mdast node. @returns {Array<object>} DocBook nodes. */ (node) => renderInline(node, context))
}

/**
 * Render one phrasing mdast node.
 * @param {object} node - Mdast node.
 * @param {object} context - Rendering context.
 * @returns {Array<object>} DocBook inline nodes.
 */
function renderInline(node, context) {
  switch (node.type) {
    case 'text':
      return [text(checkText(node.value, node, context))]
    case 'emphasis':
      return [element('emphasis', {}, renderInlines(node.children, context))]
    case 'strong':
      return [element('emphasis', { role: 'strong' }, renderInlines(node.children, context))]
    case 'inlineCode':
      return [element('code', {}, [text(checkText(node.value, node, context))])]
    case 'oscalQuote':
      return [element('quote', {}, renderInlines(node.children, context))]
    case 'oscalSubscript':
      return [script('subscript', node, context)]
    case 'oscalSuperscript':
      return [script('superscript', node, context)]
    case 'link': {
      const attributes = { 'xlink:href': checkText(node.url, node, context) }
      if (node.title) attributes['xlink:title'] = checkText(node.title, node, context)
      return [element('link', attributes, renderInlines(node.children, context))]
    }
    case 'image': {
      if (node.title) failAt(context, node, 'markup.image-title', 'Image titles have no DocBook 5.0 representation')
      const children = []
      if (node.alt) children.push(element('alt', {}, [text(checkText(node.alt, node, context))]))
      children.push(element('imageobject', {}, [element('imagedata', { fileref: checkText(node.url, node, context) })]))
      return [element('inlinemediaobject', {}, children)]
    }
    case 'oscalInsert':
      return renderInsert(node, context)
    case 'break':
      return failAt(context, node, 'markup.hard-break', 'Hard line breaks (NIST <br>) are not supported')
    case 'html':
      return failAt(context, node, 'markup.raw-html', 'Raw HTML is not supported in OSCAL Markdown')
    case 'linkReference':
    case 'imageReference':
      return failAt(context, node, 'markup.link-reference', 'Link references are not supported by Metaschema markup')
    default:
      return failAt(context, node, 'markup.unsupported', `Markdown construct ${node.type} is not supported`)
  }
}

/**
 * Render a subscript or superscript, whose DocBook content model excludes emphasis, quotes and code.
 * @param {'subscript' | 'superscript'} name - DocBook element.
 * @param {object} node - Mdast pair node.
 * @param {object} context - Rendering context.
 * @returns {object} DocBook element.
 */
function script(name, node, context) {
  const children = renderInlines(node.children, context)
  const disallowed = children.find(/** Whether a child is outside db._text. @param {object} child - DocBook node. @returns {boolean} True when not permitted. */ (child) => child.type === 'element' && !SCRIPT_CHILDREN.has(child.name))
  if (disallowed) failAt(context, node, 'markup.docbook-content', `DocBook 5.0 ${name} cannot contain ${disallowed.name}`)
  return element(name, {}, children)
}

/**
 * Render an insert through the caller's resolver, after checking NIST's NCName rule.
 * @param {object} node - Mdast insert node.
 * @param {object} context - Rendering context.
 * @returns {Array<object>} DocBook inline nodes from the resolver.
 */
function renderInsert(node, context) {
  for (const [name, value] of [['type', node.insertType], ['id-ref', node.idRef]]) {
    if (!NCNAME_PATTERN.test(value)) failAt(context, node, 'markup.insert-name', `Insert ${name} ${JSON.stringify(value)} is not an XML NCName`)
  }
  if (typeof context.insert !== 'function') failAt(context, node, 'markup.insert-unresolved', `No resolver was given for insert ${node.insertType} ${node.idRef}`)
  return context.insert({ type: node.insertType, idRef: node.idRef, pointer: context.pointer })
}

/**
 * Check that a decoded value can be carried by XML 1.0; character references can produce characters the source text did not contain.
 * @param {string} value - Decoded text or attribute value.
 * @param {object} node - Mdast node supplying the position.
 * @param {object} context - Rendering context.
 * @returns {string} The unchanged value.
 */
function checkText(value, node, context) {
  const invalid = invalidXmlCharacterIndex(value)
  if (invalid !== -1) failAt(context, node, 'markup.xml-character', `Character U+${value.charCodeAt(invalid).toString(16).toUpperCase().padStart(4, '0')} cannot be represented in XML 1.0`)
  return value
}
