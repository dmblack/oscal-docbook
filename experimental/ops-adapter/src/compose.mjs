/* eslint-disable @typescript-eslint/explicit-function-return-type -- Portable JavaScript exposes its contracts through JSDoc. */
/**
 * @file Publishes exact OSCAL occurrences as ordinary DocBook using verified schema/report facts.
 * This producer consumes no renderer HTML, CSS, executable paths or publication-engine repairs.
 * Preparation and coordinator boundaries verify source/asset provenance; this serializer checks
 * occurrence ownership within their trusted snapshot and does not authenticate snapshot authority.
 */
import { createHash } from 'node:crypto'
import { XMLParser, XMLValidator } from 'fast-xml-parser'

/** Native OSCAL and DocBook namespaces are independent of their chosen XML prefixes. */
const OSCAL_NAMESPACE = 'http://csrc.nist.gov/ns/oscal/1.0'
const DOCBOOK_NAMESPACE = 'http://docbook.org/ns/docbook'
/** Formal markup datatypes are the only scalar values interpreted as converted OSCAL markup. */
const MARKUP_TYPES = new Set(['markup-line', 'markup-multiline'])
/**
 * Longest single printed paragraph, in characters, accepted for publication. FOP lays out each paragraph
 * whole, so its memory grows with the longest paragraph rather than with the document. A 100,000-character
 * paragraph is about 25 pages of unbroken prose; a back-matter base64 value printed in full (849,552
 * characters) needed more than 3 GiB of Java heap. The limit refuses such input before FOP runs.
 */
export const MAX_PRINTED_PARAGRAPH_CHARACTERS = 100_000
/** Ordered XML parsing retains inline mixed content and exact text without evaluating entities. */
const XML = new XMLParser({
  preserveOrder: true,
  ignoreAttributes: false,
  attributeNamePrefix: '',
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: false,
  processEntities: true
})

/** @param {unknown} value - XML text or attribute value. @returns {string} XML-safe exact content. */
function escapeXml(value) {
  const text = String(value)
  for (const character of text) {
    const point = character.codePointAt(0)
    if (
      !(
        point === 9 ||
        point === 10 ||
        point === 13 ||
        (point >= 32 && point <= 55295) ||
        (point >= 57344 && point <= 65533) ||
        (point >= 65536 && point <= 1114111)
      )
    )
      throw new Error('OSCAL publication contains a character outside the XML 1.0 repertoire.')
  }
  return text
    .replace(/&/gu, '&amp;')
    .replace(/</gu, '&lt;')
    .replace(/>/gu, '&gt;')
    .replace(/"/gu, '&quot;')
}

/** @param {string} value - One JSON property. @returns {string} Its exact RFC 6901 segment. */
function pointerSegment(value) {
  return value.replace(/~/gu, '~0').replace(/\//gu, '~1')
}

/** @param {unknown} value - Authored JSON value. @returns {boolean} Existing formal populated-value semantics. */
function populated(value) {
  return (
    (typeof value === 'string' && value.length > 0) ||
    (typeof value === 'number' && Number.isFinite(value)) ||
    typeof value === 'boolean'
  )
}

/** @param {unknown} value - Candidate JSON value. @returns {boolean} Whether it is a JSON object. */
function object(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** @param {object} node - Ordered parsed XML node. @returns {string | null} Its original element name. */
function elementName(node) {
  return Object.keys(node).find((key) => key !== ':@' && key !== '#text') ?? null
}

/** @param {string} name - XML qualified name. @returns {string} Namespace-independent local name. */
function localName(name) {
  return name.slice(name.indexOf(':') + 1)
}

/** @param {object} node - Ordered parsed XML node. @returns {object[]} Its ordered element/text children. */
function xmlChildren(node) {
  const name = elementName(node)
  return name && Array.isArray(node[name]) ? node[name] : []
}

/** @param {object} node - Ordered XML subtree. @returns {string} Text content without inferred labels. */
function xmlText(node) {
  return '#text' in node ? String(node['#text']) : xmlChildren(node).map(xmlText).join('')
}

/**
 * Refuse unmapped authored attributes instead of silently discarding their source semantics.
 * @param {object} node - One converted OSCAL markup node.
 * @param {string[]} allowed - Finite attributes represented by its native DocBook mapping.
 * @param {string} pointer - Original scalar ownership for actionable diagnostics.
 * @returns {object} Original attributes after validating their complete set.
 */
function markupAttributes(node, allowed, pointer) {
  const attributes = node[':@'] ?? {}
  for (const name of Object.keys(attributes))
    if (name !== 'xmlns' && !name.startsWith('xmlns:') && !allowed.includes(name))
      throw new Error(
        `OSCAL publication cannot yet represent markup attribute ${name} on <${localName(elementName(node) ?? '')}> at ${pointer}.`
      )
  return attributes
}

/**
 * Validate namespaces throughout converted OSCAL instead of accepting foreign local-name lookalikes.
 * @param {object} node - Ordered parsed XML element.
 * @param {Map<string, string>} inherited - Namespace declarations inherited from ancestors.
 * @returns {void} Refuses any element outside the formal OSCAL namespace.
 */
function verifyNamespaces(node, inherited = new Map()) {
  const declarations = new Map(inherited)
  for (const [name, value] of Object.entries(node[':@'] ?? {})) {
    if (name === 'xmlns') declarations.set('', value)
    else if (name.startsWith('xmlns:')) declarations.set(name.slice(6), value)
  }
  const name = elementName(node)
  if (!name) return
  const prefix = name.includes(':') ? name.split(':')[0] : ''
  if (declarations.get(prefix) !== OSCAL_NAMESPACE)
    throw new Error(
      'OSCAL publication markup XML contains an element outside its formal namespace.'
    )
  for (const child of xmlChildren(node))
    if (elementName(child)) verifyNamespaces(child, declarations)
}

/**
 * Resolve a formal relative XML path without XPath evaluation or local-name guessing.
 * @param {object | null} parent - Exact XML element associated with the containing source object.
 * @param {string} parentPath - Its canonical manifest XML path, including recursion resets.
 * @param {object} field - Formal generated descriptor of the requested source child.
 * @param {number | null} index - Original zero-based array index when this field repeats.
 * @returns {object | null} Exact XML element, or null for a formally unmapped scalar.
 */
function xmlField(parent, parentPath, field, index) {
  if (!parent || !field.instancePath) return null
  const prefix = `${parentPath}/`
  if (!field.instancePath.startsWith(prefix))
    throw new Error(`OSCAL field has an incompatible formal XML transition: ${field.path}.`)
  const relative = field.instancePath.slice(prefix.length).split('/')
  let at = parent
  for (let position = 0; position < relative.length; position += 1) {
    const step = relative[position]
    if (step === 'node()' || step === 'text()' || step.startsWith('@')) return at
    const candidates = xmlChildren(at).filter((child) => {
      const name = elementName(child)
      return name && localName(name) === step
    })
    const occurrence = position === relative.length - 1 && index !== null ? index : 0
    if (index === null && candidates.length > 1)
      throw new Error(`OSCAL markup XML transition is ambiguous: ${field.path}.`)
    if (!candidates[occurrence]) return null
    at = candidates[occurrence]
  }
  return at
}

/**
 * Describe the size of the file a base64 value encodes, in the units the HTML renderer prints.
 * @param {string} encoded - Formal base64 value, which may contain line breaks.
 * @returns {string} Decoded size in B, KB or MB.
 */
function embeddedFileSize(encoded) {
  const compact = encoded.replace(/\s+/gu, '')
  const padding = compact.length - compact.replace(/=+$/u, '').length
  const bytes = Math.max(0, Math.floor((compact.length * 3) / 4) - padding)
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1048576).toFixed(1)} MB`
}

/**
 * Refuse a scalar whose printed paragraphs are too long to lay out, naming the source field.
 * @param {object} node - Scalar occurrence being printed.
 * @param {string[]} paragraphs - Decoded printed text of each paragraph the value becomes.
 */
function refuseOversizedParagraphs(node, paragraphs) {
  const longest = Math.max(0, ...paragraphs.map((text) => text.length))
  if (longest > MAX_PRINTED_PARAGRAPH_CHARACTERS)
    throw new Error(
      `OSCAL field ${node.field.path} at ${node.pointer} prints a paragraph of ${longest.toLocaleString('en')} characters; publication accepts at most ${MAX_PRINTED_PARAGRAPH_CHARACTERS.toLocaleString('en')}, because FOP lays out a paragraph whole and one this long can exhaust its memory.`
    )
}

/**
 * Convert a trusted prepared snapshot into full-width, source-owned native publication structures.
 * Every field remains in formal source order; selected professional sections supply explicit
 * editorial placement. No depth-derived margins, HTML wrappers or synthetic source owners exist.
 * @param {{publication: object, title: string}} input - Exact middleware snapshot and job title.
 * @returns {{document: string, sourceMap: object[], warnings: string[], parts: object, accounting: object}} Native DocBook and original occurrence evidence.
 */
export function prepareOscalDocBook({ publication, title } = {}) {
  if (!publication || publication.version !== '1' || !publication.schemaManifest)
    throw new Error('A version 1 prepared OSCAL publication is required.')
  if (!['full', 'context-collapsed-v1'].includes(publication.profile?.labelPresentation))
    throw new Error('OSCAL publication requires a supported label-presentation profile.')
  if (typeof title !== 'string' || !title.trim())
    throw new Error('OSCAL publication requires a non-empty job title.')
  const { source, schemaManifest, policy, report, occurrences } = publication
  if (!object(source?.document) || !Array.isArray(schemaManifest.fields))
    throw new Error('OSCAL publication requires exact source and formal manifest fields.')
  if (!Array.isArray(occurrences) || !Array.isArray(policy?.description?.fields))
    throw new Error('OSCAL publication requires formal inventory and presentation facts.')

  const facts = new Map(policy.description.fields.map((field) => [field.fieldId, field]))
  const rulesList =
    policy.layer === 'lossless'
      ? policy.description.basePolicy
      : policy.layer === 'recommended'
        ? policy.description.recommendedPolicy
        : policy.description.effectivePolicy
  if (!Array.isArray(rulesList))
    throw new Error('OSCAL publication requires the selected formal policy layer.')
  const rules = new Map(rulesList.map((rule) => [rule.fieldId, rule]))
  const byParent = new Map()
  const byField = new Map()
  for (const field of schemaManifest.fields) {
    if (byField.has(field.fieldId) || !facts.has(field.fieldId) || !rules.has(field.fieldId))
      throw new Error(`OSCAL publication has incomplete or ambiguous field facts: ${field.path}.`)
    byField.set(field.fieldId, field)
    const children = byParent.get(field.parentPath ?? '') ?? []
    if (children.some((child) => child.jsonName === field.jsonName))
      throw new Error(`OSCAL publication has ambiguous source transitions: ${field.path}.`)
    children.push(field)
    byParent.set(field.parentPath ?? '', children)
  }
  const inventory = new Map()
  for (const occurrence of occurrences) {
    if (inventory.has(occurrence.pointer))
      throw new Error(
        `OSCAL publication repeats a source inventory pointer: ${occurrence.pointer}.`
      )
    const field = byField.get(occurrence.fieldId)
    if (
      !field ||
      occurrence.schemaPath !== field.path ||
      occurrence.bindingId !== occurrence.pointer
    )
      throw new Error(
        `OSCAL publication inventory disagrees with its manifest: ${occurrence.pointer}.`
      )
    inventory.set(occurrence.pointer, occurrence)
  }

  const sourceMap = []
  const emitted = new Set()
  const accounted = new Map()
  const identifiers = new Map()
  const targetValues = new Map()
  const warnings = new Set([
    'Publication uses the minimal native Sheetfed/DocBook layout and styling.'
  ])
  const parts = {}
  let xmlRoot = null
  if (publication.intermediateXml !== null && publication.intermediateXml !== undefined) {
    if (
      typeof publication.intermediateXml !== 'string' ||
      /<!DOCTYPE|<!ENTITY/u.test(publication.intermediateXml) ||
      XMLValidator.validate(publication.intermediateXml) !== true
    )
      throw new Error(
        'OSCAL publication markup XML must be well-formed and contain no declarations.'
      )
    const roots = XML.parse(publication.intermediateXml).filter((node) => {
      const name = elementName(node)
      return name && !name.startsWith('?')
    })
    if (roots.length !== 1) throw new Error('OSCAL publication markup XML requires one root.')
    xmlRoot = roots[0]
    const rootName = elementName(xmlRoot)
    const namespace =
      xmlRoot[':@']?.[rootName.includes(':') ? `xmlns:${rootName.split(':')[0]}` : 'xmlns']
    if (localName(rootName) !== schemaManifest.rootElementName || namespace !== OSCAL_NAMESPACE)
      throw new Error('OSCAL publication markup XML has a different formal document identity.')
    verifyNamespaces(xmlRoot)
  }

  /**
   * Allocate an occurrence ID from source ownership, independently of authored value or label.
   * @param {string} pointer - Original source JSON pointer.
   * @returns {string} Stable, collision-checked XML identity.
   */
  function sourceId(pointer) {
    const id = `sf-source-${createHash('sha256').update(pointer).digest('hex').slice(0, 24)}`
    if (identifiers.has(id) && identifiers.get(id) !== pointer)
      throw new Error('OSCAL publication source identity collision.')
    identifiers.set(id, pointer)
    return id
  }

  /**
   * Verify each visited occurrence against the exact middleware inventory before output.
   * @param {object} field - Original formal field descriptor.
   * @param {string} pointer - Original source occurrence.
   * @param {string} kind - Scalar, object, array-item or empty-array.
   * @param {string[]} ancestors - Exact formal field ancestry, including recursion occurrences.
   * @returns {object} Original inventory entry.
   */
  function account(field, pointer, kind, ancestors) {
    const expected = inventory.get(pointer)
    if (
      !expected ||
      expected.fieldId !== field.fieldId ||
      expected.kind !== kind ||
      JSON.stringify(expected.ancestorFieldIds) !== JSON.stringify(ancestors)
    )
      throw new Error(`OSCAL publication source inventory disagrees at ${pointer}.`)
    if (accounted.has(pointer))
      throw new Error(`OSCAL publication accounted for a source occurrence twice: ${pointer}.`)
    accounted.set(pointer, { ...expected, placement: null })
    return expected
  }

  /**
   * Follow only generated child transitions, including explicit local-schema recursion edges.
   * @param {object} value - Exact source object instance.
   * @param {string} path - Canonical schema parent path.
   * @param {string} pointer - Original instance JSON pointer.
   * @param {string[]} ancestors - Original containing field identities.
   * @param {object | null} parentXml - Corresponding converted OSCAL element.
   * @param {string} xmlPath - Canonical XML parent path after any recursion reset.
   * @returns {object[]} Verified source nodes, in formal order.
   */
  function walkObject(value, path, pointer, ancestors, parentXml, xmlPath) {
    const children = [...(byParent.get(path) ?? [])].sort(
      (left, right) =>
        (rules.get(left.fieldId).order ?? Number.MAX_SAFE_INTEGER) -
        (rules.get(right.fieldId).order ?? Number.MAX_SAFE_INTEGER)
    )
    const names = new Set(children.map((field) => field.jsonName))
    for (const [name, child] of Object.entries(value)) {
      if (!names.has(name) && (populated(child) || object(child) || Array.isArray(child)))
        throw new Error(
          `OSCAL publication has no formal source transition: ${pointer}/${pointerSegment(name)}.`
        )
    }
    const nodes = []
    for (const field of children) {
      if (!Object.hasOwn(value, field.jsonName)) continue
      const child = value[field.jsonName]
      const at = `${pointer}/${pointerSegment(field.jsonName)}`
      const asType = field.metaschema?.asType ?? facts.get(field.fieldId)?.asType
      const base = { field, pointer: at, value: child, ancestors, children: [], asType }
      if (field.containerKind === 'scalar') {
        if (!populated(child)) {
          if (child !== '' && child !== null)
            throw new Error(`OSCAL publication scalar has an incompatible value: ${at}.`)
          continue
        }
        account(field, at, 'scalar', ancestors)
        nodes.push({ ...base, kind: 'scalar', xml: xmlField(parentXml, xmlPath, field, null) })
      } else if (field.containerKind === 'object') {
        if (!object(child))
          throw new Error(`OSCAL publication object has an incompatible value: ${at}.`)
        account(field, at, 'object', ancestors)
        const childXml = xmlField(parentXml, xmlPath, field, null)
        nodes.push({
          ...base,
          kind: 'object',
          children: walkObject(
            child,
            field.recursion?.targetPath ?? field.path,
            at,
            [...ancestors, field.fieldId],
            childXml,
            field.recursion?.targetInstancePath ?? field.instancePath
          )
        })
      } else if (field.containerKind === 'array') {
        if (!Array.isArray(child))
          throw new Error(`OSCAL publication array has an incompatible value: ${at}.`)
        const items = []
        if (!child.length) account(field, at, 'empty-array', ancestors)
        child.forEach((item, index) => {
          const itemPointer = `${at}/${index}`
          const itemXml = xmlField(parentXml, xmlPath, field, index)
          if (field.itemKind === 'scalar' && populated(item)) {
            account(field, itemPointer, 'scalar', ancestors)
            items.push({
              ...base,
              pointer: itemPointer,
              value: item,
              kind: 'scalar',
              xml: itemXml,
              index
            })
          } else if (field.itemKind === 'object' && object(item)) {
            account(field, itemPointer, 'array-item', ancestors)
            items.push({
              ...base,
              pointer: itemPointer,
              value: item,
              kind: 'array-item',
              index,
              children: walkObject(
                item,
                field.recursion?.targetPath ?? field.path,
                itemPointer,
                [...ancestors, field.fieldId],
                itemXml,
                field.recursion?.targetInstancePath ?? field.instancePath
              )
            })
          } else if (item !== '' && item !== null)
            throw new Error(
              `OSCAL publication array item has an incompatible value: ${itemPointer}.`
            )
        })
        nodes.push({ ...base, kind: child.length ? 'collection' : 'empty-array', children: items })
      } else
        throw new Error(`OSCAL publication has an unsupported formal container: ${field.path}.`)
    }
    return nodes
  }

  const rootPointer = `/${pointerSegment(schemaManifest.rootJsonKey)}`
  const rootValue = source.document[schemaManifest.rootJsonKey]
  if (!object(rootValue))
    throw new Error('OSCAL publication source omits its formal document root.')
  const wrapper = { ...source.document }
  delete wrapper[schemaManifest.rootJsonKey]
  const roots = [
    ...walkObject(wrapper, '', '', [], null, ''),
    ...walkObject(
      rootValue,
      rootPointer,
      rootPointer,
      [],
      xmlRoot,
      `/${schemaManifest.rootElementName}`
    )
  ]
  if (accounted.size !== inventory.size)
    throw new Error(
      'OSCAL publication inventory contains occurrences absent from its exact source.'
    )

  /**
   * Select policy suppression using original ancestry, independently of report reparenting.
   * @param {object} node - Original source node.
   * @returns {object | null} The first explicit applicable suppression policy, or null.
   */
  function hidden(node) {
    return (
      [...node.ancestors, node.field.fieldId]
        .map((id) => rules.get(id))
        .find((rule) => rule.visibility === 'hidden' || rule.display === 'hidden') ?? null
    )
  }

  /** @param {object} field - Exact generated descriptor. @returns {string} Full effective label without instance numbering. */
  function fieldLabel(field) {
    const value = rules.get(field.fieldId).label ?? facts.get(field.fieldId).label ?? field.title
    if (typeof value !== 'string' || !value.trim())
      throw new Error(`OSCAL publication field has no formal presentation label: ${field.path}.`)
    return value
  }

  /** @param {object} node - Exact source node. @returns {string} Full effective heading with any original item index. */
  function label(node) {
    const rule = rules.get(node.field.fieldId)
    const fact = facts.get(node.field.fieldId)
    const value = fieldLabel(node.field)
    return node.index === undefined
      ? value
      : `${rule.itemLabel ?? fact.itemLabel ?? value} ${node.index + 1}`
  }

  /**
   * Remove only the exact formal parent phrase from an unchanged, non-overridden child caption.
   * This mirrors the existing exact-parent-prefix-v1 rule; XML whitespace excludes Unicode
   * spacing characters that are not whitespace in the source XSL regular-expression contract.
   * @param {object} field - Exact child or sibling descriptor, including absent/hidden siblings.
   * @param {string} contextLabel - Full parent label proven by emitted native structure.
   * @returns {string} Safe non-empty suffix candidate, otherwise the full effective label.
   */
  function contextLabelCandidate(field, contextLabel) {
    const rule = rules.get(field.fieldId)
    const full = fieldLabel(field)
    const formal = field.metaschema?.formalName || field.title
    const remainder = full.slice(contextLabel.length)
    if (
      rule.overrideApplied ||
      (typeof rule.label === 'string' && rule.label !== formal) ||
      !contextLabel ||
      !full.startsWith(contextLabel) ||
      !/^[ \t\r\n]+[^ \t\r\n]/u.test(remainder)
    )
      return full
    return remainder.replace(/^[ \t\r\n]+/u, '')
  }

  /**
   * Prove a visible native parent scope before shortening one direct scalar caption.
   * Full source-map labels, structural headings and original occurrence identities stay unchanged.
   * @param {object} node - Original scalar occurrence whose visible caption may be shortened.
   * @param {{node: object, parent: object | null} | null} context - Actual emitted enclosing sections.
   * @returns {string} Contextual display caption or the complete original heading.
   */
  function displayLabel(node, context) {
    const full = label(node)
    if (
      publication.profile.labelPresentation !== 'context-collapsed-v1' ||
      node.kind !== 'scalar' ||
      !context ||
      node.field.parentPath !== context.node.field.path ||
      node.pointer.slice(0, node.pointer.lastIndexOf('/')) !== context.node.pointer
    )
      return full
    const parent = context.node
    const parentLabel = fieldLabel(parent.field)
    const parentRule = rules.get(parent.field.fieldId)
    const parentFact = facts.get(parent.field.fieldId)
    const itemLabel = parentRule.itemLabel ?? parentFact.itemLabel ?? parentLabel
    const unindexedHeadingIsVisible =
      parent.index === undefined ? label(parent) === parentLabel : itemLabel === parentLabel
    const collectionLabelIsVisible =
      context.parent?.node.kind === 'collection' &&
      context.parent.node.field.fieldId === parent.field.fieldId &&
      label(context.parent.node) === parentLabel
    if (!unindexedHeadingIsVisible && !collectionLabelIsVisible) return full
    const candidate = contextLabelCandidate(node.field, parentLabel)
    if (candidate === fieldLabel(node.field)) return full
    const siblings = byParent.get(parent.field.path) ?? []
    if (
      siblings.some(
        (sibling) =>
          sibling.fieldId !== node.field.fieldId &&
          (fieldLabel(sibling) === candidate ||
            contextLabelCandidate(sibling, parentLabel) === candidate)
      )
    )
      return full
    return candidate
  }

  /**
   * Convert schema-owned converted markup without inspecting labels or prepared renderer HTML.
   * @param {object} node - Scalar occurrence with a formal markup datatype.
   * @returns {string} Native DocBook block content owned by its original field section.
   */
  function markup(node) {
    if (!node.xml)
      throw new Error(`OSCAL publication needs converted XML for markup field ${node.pointer}.`)
    let children = xmlChildren(node.xml)
    if (node.field.nodeKind === 'content') {
      const siblings = byParent.get(node.field.parentPath) ?? []
      const siblingNames = new Set(
        siblings
          .filter(
            (field) =>
              field.fieldId !== node.field.fieldId && field.xmlName && field.nodeKind === 'element'
          )
          .map((field) => field.xmlName)
      )
      children = children.filter((child) => {
        const name = elementName(child)
        return !name || !siblingNames.has(localName(name))
      })
    }
    return markupBlocks(children, node.pointer)
  }

  /**
   * Turn inline OSCAL elements into their native DocBook equivalents without fetching resources.
   * @param {object[]} nodes - Ordered converted OSCAL mixed content.
   * @param {string} pointer - Original scalar ownership for actionable refusals.
   * @returns {string} Ordered native inline content.
   */
  function markupInline(nodes, pointer) {
    return nodes
      .map((child) => {
        if ('#text' in child) return escapeXml(child['#text'])
        const name = localName(elementName(child) ?? '')
        const content = () => markupInline(xmlChildren(child), pointer)
        const attributes = markupAttributes(child, name === 'a' ? ['href', 'title'] : [], pointer)
        if (name === 'em' || name === 'i') return `<emphasis>${content()}</emphasis>`
        if (name === 'strong' || name === 'b')
          return `<emphasis role="bold">${content()}</emphasis>`
        if (name === 'code') return `<code>${content()}</code>`
        if (name === 'sub') return `<subscript>${content()}</subscript>`
        if (name === 'sup') return `<superscript>${content()}</superscript>`
        if (name === 'q') return `<quote>${content()}</quote>`
        if (name === 'a') {
          const href = attributes.href
          if (typeof href !== 'string' || !href)
            throw new Error(`OSCAL publication markup link has no exact href: ${pointer}.`)
          if (href.startsWith('#')) {
            const candidates = targetValues.get(href.slice(1))
            const target = candidates?.size === 1 ? candidates.values().next().value : null
            if (!target || target.hidden)
              throw new Error(
                `OSCAL publication markup link has no visible source target: ${pointer}; href=${JSON.stringify(href)} (${candidates?.size > 1 ? 'ambiguous' : target?.hidden ? 'hidden' : 'missing'} target).`
              )
            return `<link linkend="${sourceId(target.pointer)}"${attributes.title ? ` xlink:title="${escapeXml(attributes.title)}"` : ''}>${content()}</link>`
          }
          if (!/^(?:https?:|mailto:)/iu.test(href))
            throw new Error(
              `OSCAL publication markup link uses an unsupported URI scheme: ${pointer}.`
            )
          return `<link xlink:href="${escapeXml(href)}"${attributes.title ? ` xlink:title="${escapeXml(attributes.title)}"` : ''}>${content()}</link>`
        }
        throw new Error(
          `OSCAL publication cannot yet represent native markup <${name}> at ${pointer}.`
        )
      })
      .join('')
  }

  /**
   * Group mixed inline content into real paragraphs and retain authored native block structures.
   * Authored headings use native bridgeheads within their original prose owner, without new source sections or IDs.
   * @param {object[]} nodes - Exact converted OSCAL mixed content in source order.
   * @param {string} pointer - Original scalar ownership for actionable refusals.
   * @returns {string} Native DocBook block sequence.
   */
  function markupBlocks(nodes, pointer) {
    const output = []
    let inline = []
    /** Finish one real paragraph without adding a fabricated printable placeholder. */
    const flush = () => {
      if (inline.some((child) => elementName(child) || xmlText(child).trim()))
        output.push(`<para>${markupInline(inline, pointer)}</para>`)
      inline = []
    }
    for (const child of nodes) {
      const name = localName(elementName(child) ?? '')
      const headingLevel = /^h([1-5])$/u.exec(name)?.[1]
      if (!headingLevel && !['p', 'ul', 'ol', 'pre', 'blockquote', 'table'].includes(name)) {
        inline.push(child)
        continue
      }
      flush()
      markupAttributes(child, name === 'ol' ? ['start'] : [], pointer)
      const children = xmlChildren(child)
      if (name === 'p') output.push(`<para>${markupInline(children, pointer)}</para>`)
      else if (headingLevel)
        output.push(
          `<bridgehead renderas="sect${headingLevel}">${markupInline(children, pointer)}</bridgehead>`
        )
      else if (name === 'pre')
        output.push(`<programlisting>${markupInline(children, pointer)}</programlisting>`)
      else if (name === 'blockquote')
        output.push(`<blockquote>${markupBlocks(children, pointer)}</blockquote>`)
      else if (name === 'ul' || name === 'ol') {
        const tag = name === 'ul' ? 'itemizedlist' : 'orderedlist'
        const items = children.filter((item) => elementName(item))
        if (
          children.some((item) => !elementName(item) && xmlText(item).trim()) ||
          !items.length ||
          items.some((item) => localName(elementName(item)) !== 'li')
        )
          throw new Error(`OSCAL publication markup list has invalid children: ${pointer}.`)
        for (const item of items) markupAttributes(item, [], pointer)
        const start = child[':@']?.start
        if (start !== undefined && !/^[1-9][0-9]*$/u.test(String(start)))
          throw new Error(`OSCAL publication markup list has an invalid start: ${pointer}.`)
        output.push(
          `<${tag}${start !== undefined ? ` startingnumber="${escapeXml(start)}"` : ''}>${items.map((item) => `<listitem>${xmlChildren(item).length ? markupBlocks(xmlChildren(item), pointer) : '<para/>'}</listitem>`).join('')}</${tag}>`
        )
      } else output.push(markupTable(child, pointer))
    }
    flush()
    if (!output.length)
      throw new Error(`OSCAL publication markup has no printable content: ${pointer}.`)
    return output.join('')
  }

  /**
   * Convert a genuine authored table to native CALS, retaining explicit spans and row order.
   * @param {object} table - Converted OSCAL markup table, independent of report layout tables.
   * @param {string} pointer - Original scalar ownership for actionable refusals.
   * @returns {string} Ordinary DocBook informal table.
   */
  function markupTable(table, pointer) {
    const groups = []
    let implicit = []
    /** Flush direct rows into one ordinary table body before a subsequent explicit group. */
    const flush = () => {
      if (implicit.length) groups.push({ name: 'tbody', rows: implicit })
      implicit = []
    }
    for (const child of xmlChildren(table)) {
      const name = localName(elementName(child) ?? '')
      if (!name && !xmlText(child).trim()) continue
      if (name === 'tr') implicit.push(child)
      else if (['thead', 'tbody', 'tfoot'].includes(name)) {
        flush()
        markupAttributes(child, [], pointer)
        if (xmlChildren(child).some((row) => !elementName(row) && xmlText(row).trim()))
          throw new Error(`OSCAL publication table group has text outside a row: ${pointer}.`)
        groups.push({ name, rows: xmlChildren(child).filter((row) => elementName(row)) })
      } else throw new Error(`OSCAL publication table has an unsupported child: ${pointer}.`)
    }
    flush()
    let columns = 0
    const placed = new Map()
    for (const group of groups) {
      const occupied = []
      for (let rowIndex = 0; rowIndex < group.rows.length; rowIndex += 1) {
        const row = group.rows[rowIndex]
        if (localName(elementName(row) ?? '') !== 'tr')
          throw new Error(`OSCAL publication table group has a non-row child: ${pointer}.`)
        markupAttributes(row, [], pointer)
        if (xmlChildren(row).some((cell) => !elementName(cell) && xmlText(cell).trim()))
          throw new Error(`OSCAL publication table row has text outside a cell: ${pointer}.`)
        let column = 0
        const cells = []
        for (const cell of xmlChildren(row).filter((entry) => elementName(entry))) {
          if (!['td', 'th'].includes(localName(elementName(cell))))
            throw new Error(`OSCAL publication table row has a non-cell child: ${pointer}.`)
          markupAttributes(cell, ['colspan', 'rowspan'], pointer)
          const span = Number(cell[':@']?.colspan ?? 1)
          const down = Number(cell[':@']?.rowspan ?? 1)
          if (
            ![span, down].every(
              (value) => Number.isSafeInteger(value) && value >= 1 && value <= 100
            )
          )
            throw new Error(`OSCAL publication table has an invalid span: ${pointer}.`)
          if (rowIndex + down > group.rows.length)
            throw new Error(
              `OSCAL publication table row span exceeds its original group: ${pointer}.`
            )
          while ((occupied[column] ?? 0) > 0) column += 1
          for (let at = column; at < column + span; at += 1) {
            if ((occupied[at] ?? 0) > 0)
              throw new Error(`OSCAL publication table spans overlap: ${pointer}.`)
            occupied[at] = down
          }
          cells.push({ cell, start: column + 1, end: column + span, down })
          column += span
        }
        placed.set(row, cells)
        columns = Math.max(columns, column, occupied.length)
        for (let at = 0; at < occupied.length; at += 1) occupied[at] = Math.max(0, occupied[at] - 1)
      }
    }
    if (!columns || columns > 100)
      throw new Error(`OSCAL publication table has no bounded columns: ${pointer}.`)
    if (
      groups.filter((group) => group.name === 'thead').length > 1 ||
      groups.filter((group) => group.name === 'tfoot').length > 1
    )
      throw new Error(`OSCAL publication table has repeated headers or footers: ${pointer}.`)
    const bodyRows = groups.filter((group) => group.name === 'tbody').flatMap((group) => group.rows)
    if (!bodyRows.length)
      throw new Error(`OSCAL publication table has no original body rows: ${pointer}.`)
    /** CALS declares its footer before the body while printing that footer after the body's rows. */
    const nativeGroups = [
      ...groups.filter((group) => group.name === 'thead'),
      ...groups.filter((group) => group.name === 'tfoot'),
      { name: 'tbody', rows: bodyRows }
    ]
    const body = nativeGroups
      .map(
        (group) =>
          `<${group.name}>${group.rows
            .map((row) => {
              return `<row>${placed
                .get(row)
                .map(({ cell, start, end, down }) => {
                  const attributes = ` namest="c${start}" nameend="c${end}"${down > 1 ? ` morerows="${down - 1}"` : ''}${localName(elementName(cell)) === 'th' ? ' role="header"' : ''}`
                  return `<entry${attributes}>${xmlChildren(cell).some((child) => elementName(child) || xmlText(child).trim()) ? markupBlocks(xmlChildren(cell), pointer) : '<para/>'}</entry>`
                })
                .join('')}</row>`
            })
            .join('')}</${group.name}>`
      )
      .join('')
    return `<informaltable><tgroup cols="${columns}">${Array.from({ length: columns }, (_, index) => `<colspec colname="c${index + 1}"/>`).join('')}${body}</tgroup></informaltable>`
  }

  /**
   * Register one exact identifier occurrence independently of its displayed scalar or object destination.
   * A formal object index takes precedence for that same occurrence; distinct occurrences stay ambiguous.
   * @param {object} identifier - Original scalar occurrence, including hidden identity fields.
   * @param {object} destination - Existing original scalar, object or array-item navigation destination.
   * @param {boolean} indexed - Whether a declared object index establishes the destination.
   * @returns {void} Preserves original editing ownership and adds no source aliases or printable content.
   */
  function registerTarget(identifier, destination, indexed) {
    if (typeof identifier.value !== 'string') return
    if (!targetValues.has(identifier.value)) targetValues.set(identifier.value, new Map())
    const candidates = targetValues.get(identifier.value)
    if (!candidates.has(identifier.pointer) || indexed)
      candidates.set(identifier.pointer, {
        pointer: destination.pointer,
        hidden: Boolean(hidden(destination))
      })
  }

  /**
   * Resolve only declared direct-child XML indexes with one direct UUID attribute key.
   * Complex XPath, compound/patterned keys and document-root/import scopes remain unsupported.
   * @param {object} scope - Existing source object or array item whose formal definition owns an index.
   * @returns {void} Registers existing original object destinations without moving scalar source identities.
   */
  function indexObjectTargets(scope) {
    const constraints = [
      ...(scope.field.metaschema?.constraints ?? []),
      ...(scope.field.model?.constraints ?? [])
    ]
    const scopePath = scope.field.recursion?.targetInstancePath ?? scope.field.instancePath
    for (const constraint of constraints) {
      if (
        constraint.kind !== 'index' ||
        !/^[A-Za-z_][A-Za-z0-9_.-]*$/u.test(constraint.target ?? '') ||
        constraint.keyFields?.length !== 1 ||
        constraint.keyFields[0].pattern != null
      )
        continue
      const key = /^@([A-Za-z_][A-Za-z0-9_.-]*)$/u.exec(constraint.keyFields[0].target ?? '')?.[1]
      if (!key || !scopePath) continue
      for (const child of scope.children) {
        if (
          child.field.nodeKind !== 'element' ||
          child.field.xmlName !== constraint.target ||
          child.field.instancePath !== `${scopePath}/${constraint.target}`
        )
          continue
        const objects =
          child.kind === 'object'
            ? [child]
            : child.kind === 'collection'
              ? child.children.filter((item) => item.kind === 'array-item')
              : []
        for (const owner of objects) {
          const ownerPath = owner.field.recursion?.targetInstancePath ?? owner.field.instancePath
          for (const identifier of owner.children)
            if (
              identifier.kind === 'scalar' &&
              identifier.field.nodeKind === 'attribute' &&
              identifier.field.xmlName === key &&
              identifier.field.instancePath === `${ownerPath}/@${key}` &&
              identifier.asType === 'uuid'
            )
              registerTarget(identifier, owner, true)
        }
      }
    }
  }

  /**
   * Pre-index formal declarations and supported object indexes before rendering authored fragment links.
   * Hidden occurrences participate in ambiguity checks even when no visible destination is available.
   * @param {object[]} nodes - Verified original source nodes.
   * @returns {void} Adds no printable content and never invents an alternative source owner.
   */
  function indexTargets(nodes) {
    for (const node of nodes) {
      if (node.kind === 'scalar' && facts.get(node.field.fieldId).identifierRole === 'declaration')
        registerTarget(node, node, false)
      if (node.kind === 'object' || node.kind === 'array-item') indexObjectTargets(node)
      indexTargets(node.children)
    }
  }
  indexTargets(roots)

  /**
   * Retain one source owner independently of its native paragraph, section, list item or table cell.
   * @param {object} node - One original inventoried source occurrence.
   * @param {'body' | 'annex'} placement - Its declared report placement.
   * @returns {string} The original pointer-derived XML identity.
   */
  function emitOwner(node, placement) {
    const id = sourceId(node.pointer)
    if (emitted.has(node.pointer))
      throw new Error(`OSCAL publication repeats an original source occurrence: ${node.pointer}.`)
    emitted.add(node.pointer)
    sourceMap.push({
      id,
      bindingId: node.pointer,
      fieldId: node.field.fieldId,
      schemaPath: node.field.path,
      kind: node.kind,
      label: label(node)
    })
    accounted.set(node.pointer, {
      ...accounted.get(node.pointer),
      placement,
      reason: report ? 'report-placement' : 'source-order'
    })
    return id
  }

  /** @param {object} node - Verified source node. @returns {string} Existing finite policy roles. */
  function nodeRole(node) {
    return `oscal-${node.kind} oscal-node-${node.field.nodeKind} oscal-display-${rules.get(node.field.fieldId).display}`
  }

  /** Native scalar content is computed once even when table eligibility is checked before emission. */
  const scalarContents = new WeakMap()

  /**
   * Preserve authored scalar content and expose inline form only for one genuine native paragraph.
   * Ordinary values have a neutral style role; captions, rich markup and source identities stay outside it.
   * @param {object} node - Verified scalar occurrence and its formal datatype.
   * @returns {{blocks: string, inline: string | null, text: string}} Exact native content and decoded printed text.
   */
  function scalarContent(node) {
    if (scalarContents.has(node)) return scalarContents.get(node)
    let inline
    let blocks
    let text
    if (MARKUP_TYPES.has(node.asType)) {
      blocks = markup(node)
      const parsed = XML.parse(blocks).filter((child) => elementName(child))
      text = parsed.map(xmlText).join('')
      refuseOversizedParagraphs(
        node,
        parsed.filter((child) => elementName(child) === 'para').map(xmlText)
      )
      inline =
        parsed.length === 1 && elementName(parsed[0]) === 'para' && blocks.startsWith('<para>')
          ? blocks.slice('<para>'.length, -'</para>'.length)
          : null
    } else if (node.asType === 'base64') {
      /** Base64 is how OSCAL carries a file; like the HTML renderer, print the file's size, never the encoding. */
      text = `Embedded file, ${embeddedFileSize(String(node.value))}. Its base64 encoding is not shown.`
      inline = `<phrase role="oscal-scalar-value">${escapeXml(text)}</phrase>`
      blocks = `<para>${inline}</para>`
    } else {
      text = String(node.value)
      inline = escapeXml(node.value)
      if (
        ['uri', 'uri-reference'].includes(node.asType) &&
        /^(?:https?:|mailto:)/iu.test(String(node.value))
      )
        inline = `<link xlink:href="${escapeXml(node.value)}">${inline}</link>`
      else if (rules.get(node.field.fieldId).display === 'machine-reference')
        inline = `<literal>${inline}</literal>`
      inline = `<phrase role="oscal-scalar-value">${inline}</phrase>`
      blocks = `<para>${inline}</para>`
      refuseOversizedParagraphs(node, [text])
    }
    const content = { blocks, inline, text }
    scalarContents.set(node, content)
    return content
  }

  /**
   * Choose a positive CALS share from actual text without measuring fonts or claiming layout fit.
   * Only XML whitespace separates tokens; non-breaking spaces remain part of their original token.
   * @param {string} text - Decoded printed header or cell text, without native XML or Markdown syntax.
   * @returns {number} The longest token's Unicode code-point count, with a minimum share of one.
   */
  function columnShare(text) {
    let longest = 1
    for (const [token] of text.matchAll(/[^ \t\r\n]+/gu)) {
      let length = 0
      for (let index = 0; index < token.length; index += token.codePointAt(index) > 0xffff ? 2 : 1)
        length += 1
      longest = Math.max(longest, length)
    }
    return longest
  }

  /**
   * Accept a data table only when every visible row is flat and every cell has one inline paragraph.
   * Column choice follows exact formal/policy order, never value shape, labels or source property guesses.
   * @param {object} node - Candidate source collection.
   * @param {Set<string>} excluded - Report roots emitted elsewhere.
   * @returns {{rows: object[], columns: object[], shares: number[]} | null} Complete rows, columns and proportional presentation shares, or fallback.
   */
  function tablePlan(node, excluded) {
    if (node.kind !== 'collection' || !node.children.length) return null
    const rows = node.children.filter((child) => !excluded.has(child.pointer) && !hidden(child))
    if (!rows.length || rows.some((row) => row.kind !== 'array-item')) return null
    const columnIds = new Set()
    const shares = new Map()
    for (const row of rows) {
      let visibleCells = 0
      for (const child of row.children) {
        if (excluded.has(child.pointer) || hidden(child)) continue
        const display = rules.get(child.field.fieldId).display
        if (
          child.kind !== 'scalar' ||
          !['field', 'summary-field', 'reference', 'machine-reference'].includes(display) ||
          scalarContent(child).inline === null
        )
          return null
        visibleCells += 1
        columnIds.add(child.field.fieldId)
        shares.set(
          child.field.fieldId,
          Math.max(
            shares.get(child.field.fieldId) ?? columnShare(fieldLabel(child.field)),
            columnShare(scalarContent(child).text)
          )
        )
      }
      if (!visibleCells) return null
    }
    if (!columnIds.size) return null
    const columns = [...(byParent.get(node.field.recursion?.targetPath ?? node.field.path) ?? [])]
      .filter((field) => columnIds.has(field.fieldId))
      .sort(
        (left, right) =>
          (rules.get(left.fieldId).order ?? Number.MAX_SAFE_INTEGER) -
          (rules.get(right.fieldId).order ?? Number.MAX_SAFE_INTEGER)
      )
    return columns.length === columnIds.size
      ? { rows, columns, shares: columns.map((field) => shares.get(field.fieldId)) }
      : null
  }

  /**
   * Classify native output before serializing it so the DocBook block-before-section grammar is explicit.
   * @param {object} node - Verified source node.
   * @param {Set<string>} excluded - Report roots emitted elsewhere.
   * @returns {'block' | 'section' | 'none'} The native representation's structural category.
   */
  function nativeKind(node, excluded) {
    if (excluded.has(node.pointer) || hidden(node)) return 'none'
    const display = rules.get(node.field.fieldId).display
    if (display === 'section') return 'section'
    if (node.kind === 'scalar') return scalarContent(node).inline === null ? 'section' : 'block'
    if (node.kind === 'collection') {
      if (display === 'table' && tablePlan(node, excluded)) return 'block'
      if (node.children.every((child) => child.kind === 'scalar')) return 'block'
    }
    if (node.kind === 'empty-array' && !['collection', 'table'].includes(display)) return 'block'
    return 'section'
  }

  /**
   * Preserve exact source order while retaining a source-titled section after section content has begun.
   * @param {object[]} nodes - Verified children in their existing formal/policy order.
   * @param {'body' | 'annex'} placement - Explicit report placement inherited by descendants.
   * @param {Set<string>} excluded - More-specific report roots placed elsewhere.
   * @param {object | null} context - Actual visible structural parent for caption collapse.
   * @returns {string} Valid native block/section sequence without reordered source content.
   */
  function renderChildren(nodes, placement, excluded, context = null) {
    let sectionsStarted = false
    return nodes
      .map((node) => {
        const kind = nativeKind(node, excluded)
        const forceSection = sectionsStarted && kind === 'block'
        if (forceSection)
          warnings.add(
            `DocBook source order retains a titled source section after a structural child at ${node.field.path}.`
          )
        const content = renderNode(node, placement, excluded, context, forceSection)
        if (content && (kind === 'section' || forceSection)) sectionsStarted = true
        return content
      })
      .join('')
  }

  /**
   * Render the declared generic display while keeping original ownership and complete source accounting.
   * @param {object} node - Verified original source occurrence or unbound array container.
   * @param {'body' | 'annex'} placement - Explicit report placement inherited by its descendants.
   * @param {Set<string>} excluded - More-specific professional section roots placed elsewhere.
   * @param {object | null} context - Actual emitted native parent scope for conservative caption collapse.
   * @param {boolean} forceSection - Explicit grammar fallback preserves order after a child section.
   * @returns {string} Source-owned native content or an empty string for an explicit exclusion.
   */
  function renderNode(node, placement, excluded, context = null, forceSection = false) {
    if (excluded.has(node.pointer)) return ''
    const entry = accounted.get(node.pointer)
    const suppression = hidden(node)
    if (suppression) {
      if (entry)
        accounted.set(node.pointer, {
          ...entry,
          placement: 'suppressed',
          reason: `${suppression.overrideApplied ? 'operator' : suppression.recommendationApplied ? 'recommended' : 'policy'}:${suppression.fieldId}`
        })
      for (const child of node.children) renderNode(child, placement, new Set())
      return ''
    }
    const owned = node.kind !== 'collection'
    const id = owned ? emitOwner(node, placement) : null
    const caption = displayLabel(node, context)
    const role = nodeRole(node)
    const attributes = `${id ? ` xml:id="${id}"` : ''} role="${escapeXml(role)}"`
    const display = rules.get(node.field.fieldId).display
    let content
    if (node.kind === 'scalar') {
      const scalar = scalarContent(node)
      if (!forceSection && display !== 'section' && scalar.inline !== null)
        return `<para${attributes}><emphasis role="bold">${escapeXml(caption)}</emphasis>: ${scalar.inline}</para>`
      if (scalar.inline === null && display !== 'section')
        warnings.add(
          `Multi-block source content retains its full-width titled source section and original owner at ${node.field.path}.`
        )
      content = scalar.blocks
    } else if (node.kind === 'empty-array' || !node.children.length) {
      if (!forceSection && nativeKind(node, excluded) === 'block')
        return `<para${attributes}><emphasis role="bold">${escapeXml(caption)}</emphasis></para>`
      content = '<para/>'
    } else if (node.kind === 'collection' && display === 'table' && tablePlan(node, excluded)) {
      const { rows, columns, shares } = tablePlan(node, excluded)
      const head = columns.map((field) => `<entry>${escapeXml(fieldLabel(field))}</entry>`).join('')
      const body = rows
        .map((row) => {
          const rowId = emitOwner(row, placement)
          const cells = new Map()
          for (const child of row.children) {
            if (excluded.has(child.pointer)) continue
            if (hidden(child)) {
              renderNode(child, placement, excluded)
              continue
            }
            const cellId = emitOwner(child, placement)
            cells.set(
              child.field.fieldId,
              `<entry xml:id="${cellId}" role="${escapeXml(nodeRole(child))}"><para>${scalarContent(child).inline}</para></entry>`
            )
          }
          return `<row xml:id="${rowId}" role="${escapeXml(nodeRole(row))}">${columns.map((field) => cells.get(field.fieldId) ?? '<entry><para/></entry>').join('')}</row>`
        })
        .join('')
      for (const child of node.children)
        if (!excluded.has(child.pointer) && hidden(child)) renderNode(child, placement, excluded)
      const table = `<tgroup cols="${columns.length}">${columns.map((_, index) => `<colspec colname="c${index + 1}" colwidth="${shares[index]}*"/>`).join('')}<thead><row>${head}</row></thead><tbody>${body}</tbody></tgroup>`
      if (!forceSection)
        return `<table${attributes}><title>${escapeXml(caption)}</title>${table}</table>`
      content = `<informaltable>${table}</informaltable>`
    } else if (
      node.kind === 'collection' &&
      node.children.every((child) => child.kind === 'scalar')
    ) {
      if (display === 'table')
        warnings.add(
          `Native data-table display falls back to the complete source collection at ${node.field.path}.`
        )
      const items = node.children
        .map((child) => {
          if (excluded.has(child.pointer)) return ''
          if (hidden(child)) return renderNode(child, placement, excluded)
          const itemId = emitOwner(child, placement)
          return `<listitem xml:id="${itemId}" role="${escapeXml(nodeRole(child))}">${scalarContent(child).blocks}</listitem>`
        })
        .join('')
      if (!items) return ''
      const wrapped = forceSection || display === 'section'
      const list = `<itemizedlist${wrapped ? '' : attributes}>${wrapped ? '' : `<title>${escapeXml(caption)}</title>`}${items}</itemizedlist>`
      if (!forceSection && display !== 'section') return list
      content = list
    } else {
      if (display === 'table' && node.kind === 'collection')
        warnings.add(
          `Native data-table display falls back to the complete source collection at ${node.field.path}.`
        )
      content =
        renderChildren(node.children, placement, excluded, { node, parent: context }) || '<para/>'
    }
    return `<section${attributes}><title>${escapeXml(caption)}</title>${content}</section>`
  }

  /** @param {object[]} nodes - Verified source nodes. @returns {object[]} Flattened preorder for exact report directives. */
  function flatten(nodes) {
    return nodes.flatMap((node) => [node, ...flatten(node.children)])
  }

  let chapters = ''
  if (report) {
    const all = flatten(roots)
    const sections = [...report.sections].sort(
      (left, right) =>
        (left.placement === right.placement ? 0 : left.placement === 'body' ? -1 : 1) ||
        left.order - right.order
    )
    const placedRoots = new Set()
    const directives = sections.map((section) => ({
      section,
      nodes: all.filter(
        (node) =>
          node.index === undefined &&
          node.field.fieldId === section.fieldId &&
          node.field.path === section.path
      )
    }))
    for (const { nodes } of directives) for (const node of nodes) placedRoots.add(node.pointer)
    for (const { section, nodes } of directives) {
      const excluded = new Set(placedRoots)
      for (const node of nodes) excluded.delete(node.pointer)
      const content = renderChildren(nodes, section.placement, excluded)
      if (!content) continue
      const id = `sf-report-${section.id}`
      const tag = section.placement === 'annex' ? 'appendix' : 'chapter'
      chapters += `<${tag} xml:id="${escapeXml(id)}"><title>${escapeXml(section.label)}</title>${content}</${tag}>`
      const orientation = rules.get(section.fieldId)?.pageOrientation
      if (orientation) parts[id] = { orientation }
    }
    const fallback = renderChildren(roots, 'annex', placedRoots)
    if (fallback)
      chapters += `<appendix><title>Additional source content</title>${fallback}</appendix>`
  } else {
    const content = renderChildren(roots, 'body', new Set())
    chapters = `<chapter><title>${escapeXml(title)}</title>${content || '<para/>'}</chapter>`
  }
  for (const [pointer, occurrence] of accounted) {
    if (!occurrence.placement)
      throw new Error(
        `OSCAL publication left a source occurrence without explicit placement: ${pointer}.`
      )
    if ((occurrence.placement === 'suppressed') === emitted.has(pointer))
      throw new Error(
        `OSCAL publication source emission disagrees with its accounting: ${pointer}.`
      )
  }
  const componentFields = new Set(report?.sections.map((section) => section.fieldId) ?? [])
  for (const rule of rulesList) {
    if (rule.pageOrientation && !componentFields.has(rule.fieldId))
      warnings.add(
        'Field-level page orientation requires a component-level report section; nested field orientation is not applied by this producer.'
      )
    if (rule.pageBreakBefore === 'page' && !componentFields.has(rule.fieldId))
      warnings.add(
        'Forced page breaks on nested source fields are not applied by this native publication producer.'
      )
  }
  const document = `<?xml version="1.0" encoding="UTF-8"?><book xmlns="${DOCBOOK_NAMESPACE}" xmlns:xlink="http://www.w3.org/1999/xlink" version="5.0"><title>${escapeXml(title)}</title>${chapters}</book>`
  return {
    document,
    sourceMap,
    warnings: [...warnings],
    parts,
    accounting: { sourceOccurrences: inventory.size, occurrences: [...accounted.values()] }
  }
}
