/**
 * @file Transpiles one OSCAL JSON document to DocBook 5.0 by applying a generated oscal-metaschema-docbook mapping.
 *
 * The mapping decides every treatment: which DocBook element each definition, flag and field becomes, under which
 * condition, with which title or term. This module makes no mapping decisions. It applies the mapping's treatments and
 * its instance rules to the document's actual content, gives every printed region an `xml:id`, resolves the references
 * NIST's index constraints declare, and accounts for every populated value.
 *
 * Where the mapping records an open clash, the module applies the clash's provisional treatment and reports it, or
 * refuses the document when the clash has none. A name-field clash without one keeps the generated treatment and is
 * reported as undecided.
 */
import { createHash } from 'node:crypto'
import { element, serializeDocument, text } from './docbook.mjs'
import { decodeJsonSource, escapePointerToken, parseJsonText } from './json-text.mjs'
import { renderMarkup } from './markup.mjs'

/** The mapping file format this module reads. */
export const MAPPING_FORMAT = 'oscal-metaschema-docbook/1'

/** The binding map format this module writes. */
export const MAP_FORMAT = 'oscal-docbook-map/0'

/** Elements that print a title, so that a reference to them can be an `xref` whose text DocBook generates. */
const TITLED = new Set(['article', 'section', 'biblioentry', 'bibliography'])

/** Error raised when a document cannot be transpiled without losing or inventing content. */
export class TranspileError extends Error {
  /**
   * @param {string} code - Stable diagnostic code.
   * @param {string} message - Explanation.
   * @param {{pointer?: string, clash?: string}} [details] - Where, and the open clash involved.
   */
  constructor(code, message, details = {}) {
    super(details.pointer ? `${message} (${details.pointer})` : message)
    this.name = 'TranspileError'
    this.code = code
    Object.assign(this, details)
  }
}

/**
 * Transpile one OSCAL JSON document.
 * @param {object} input - Inputs.
 * @param {Uint8Array | string} input.source - The document: UTF-8 bytes or decoded text.
 * @param {string} input.mappingText - The mapping file's text, as oscal-metaschema-docbook generated it.
 * @param {(value: unknown) => object[]} input.validate - Validator for the model's NIST JSON Schema (see validation.mjs).
 * @returns {{xml: string, map: object}} The DocBook document, and the binding map with the accounting and reports.
 */
export function transpile({ source, mappingText, validate }) {
  const mapping = JSON.parse(mappingText)
  if (mapping.format !== MAPPING_FORMAT) throw new TranspileError('mapping.format', `Mapping format ${mapping.format} is not ${MAPPING_FORMAT}`)
  const sourceText = typeof source === 'string' ? source : decodeJsonSource(source).text
  const { value: document } = parseJsonText(sourceText)
  const errors = validate(document)
  if (errors.length) throw new TranspileError('source.json-schema', `The document does not validate against the NIST JSON Schema: ${errors.slice(0, 5).map((e) => `${e.pointer || '/'} ${e.message}`).join('; ')}${errors.length > 5 ? `; and ${errors.length - 5} more` : ''}`)
  const keys = Object.keys(document).filter((key) => key !== '$schema')
  if (keys.length !== 1 || keys[0] !== mapping.rootKey) throw new TranspileError('source.root', `Expected one ${mapping.rootKey} root object, found ${keys.join(', ') || 'none'}`)

  const state = new State(mapping)
  const rootPointer = `/${escapePointerToken(mapping.rootKey)}`
  const root = state.definition(mapping.root)
  const top = document[mapping.rootKey]
  state.collect(root, top, rootPointer, null, [])
  const article = state.article(root, top, rootPointer)
  state.checkAccounting(root, top, rootPointer)
  const xml = serializeDocument(article)
  return {
    xml,
    map: {
      format: MAP_FORMAT,
      source: { sha256: sha256(sourceText), root: rootPointer },
      mapping: { format: mapping.format, sha256: sha256(mappingText), release: mapping.release, model: mapping.model, inputs: mapping.inputs },
      docbook: { sha256: sha256(xml) },
      ids: Object.fromEntries(state.ids),
      accounting: Object.fromEntries(state.accounting),
      provisional: state.provisional,
      undecided: state.undecided,
      unresolved: state.unresolved,
    },
  }
}

/**
 * SHA-256 of text, as lowercase hexadecimal.
 * @param {string} value - Text, encoded as UTF-8.
 * @returns {string} Digest.
 */
function sha256(value) {
  return createHash('sha256').update(value).digest('hex')
}

/**
 * Instances of a member's value: one for a single member, each item for a repeated one.
 * @param {{max: number | string}} member - Mapping member.
 * @param {unknown} value - Its value in the document, or undefined.
 * @returns {unknown[]} Instances.
 */
function instancesOf(member, value) {
  if (value === undefined) return []
  return member.max === 1 ? [value] : value
}

/**
 * JSON Pointer of one instance of a member.
 * @param {string} pointer - The parent's pointer.
 * @param {{jsonKey: string, max: number | string}} member - Mapping member.
 * @param {number} index - Instance index.
 * @returns {string} Pointer.
 */
function pointerOf(pointer, member, index) {
  const at = `${pointer}/${escapePointerToken(member.jsonKey)}`
  return member.max === 1 ? at : `${at}/${index}`
}

/** An XML NCName, as `xml:id` requires. */
const NCNAME = /^[A-Za-z_][A-Za-z0-9._-]*$/u

/** Transpilation state for one document: definitions, identities, accounting and reports. */
class State {
  /** @param {object} mapping - The parsed mapping. */
  constructor(mapping) {
    this.mapping = mapping
    this.definitions = new Map(mapping.definitions.map((definition) => [definition.id, definition]))
    /** Anchor definitions and flags by index name. */
    this.anchorsByIndex = new Map()
    for (const anchor of mapping.anchors) for (const index of anchor.indexes) {
      if (!this.anchorsByIndex.has(index)) this.anchorsByIndex.set(index, [])
      this.anchorsByIndex.get(index).push(anchor)
    }
    /** @type {Map<string, string>} Each `xml:id` and the pointer it prints. */
    this.ids = new Map()
    /** @type {Map<string, string>} Each populated pointer and how it is accounted for. */
    this.accounting = new Map()
    /** Element ID of each assembly instance, by pointer. */
    this.idAt = new Map()
    /** Assembly instances by pointer: definition and value. */
    this.instances = new Map()
    /** Anchor targets: `index\u0000value` to the target's pointer. */
    this.targets = new Map()
    /** Objects by their own uuid, for `#` links. */
    this.byUuid = new Map()
    /** Info elements the root prints (`also` treatments in `info`). */
    this.info = []
    this.provisional = []
    this.undecided = []
    this.unresolved = []
  }

  /**
   * A mapping definition by id.
   * @param {string} id - Definition id.
   * @returns {object} Mapping definition.
   */
  definition(id) {
    const found = this.definitions.get(id)
    if (!found) throw new TranspileError('mapping.definition', `The mapping has no definition ${id}`)
    return found
  }

  /**
   * Record an `xml:id`, failing on a collision or a name XML cannot carry (identity.pointer-ids, identity.id-prefix).
   * @param {string} id - Candidate ID.
   * @param {string} pointer - The pointer it prints.
   * @returns {string} The ID.
   */
  claim(id, pointer) {
    if (!NCNAME.test(id)) throw new TranspileError('identity.ncname', `Generated ID ${id} is not an XML name`, { pointer })
    if (this.ids.has(id)) throw new TranspileError('identity.collision', `Generated ID ${id} also prints ${this.ids.get(id)}`, { pointer })
    this.ids.set(id, pointer)
    return id
  }

  /**
   * Record how a populated value is accounted for (preserve.every-occurrence).
   * @param {string} pointer - Pointer.
   * @param {string} how - element, printed, xml:id, label or reference.
   * @returns {void}
   */
  account(pointer, how) {
    const before = this.accounting.get(pointer)
    if (before && before !== how) throw new TranspileError('preserve.accounted-twice', `Accounted as ${before} and ${how}`, { pointer })
    this.accounting.set(pointer, how)
  }

  /**
   * Record use of an open clash's provisional treatment.
   * @param {{id: string}} clash - The clash.
   * @param {string} pointer - Where it was applied.
   * @returns {void}
   */
  useProvisional(clash, pointer) {
    this.provisional.push({ clash: clash.id, pointer })
  }

  // ---------------------------------------------------------------- first pass: identities and anchors

  /**
   * Visit every assembly instance: assign its element ID, record anchor targets and own uuids.
   * @param {object} definition - Mapping definition.
   * @param {object} value - Instance.
   * @param {string} pointer - Its pointer.
   * @param {string | null} parentId - The parent instance's ID.
   * @param {Array<string | number>} name - The member name and instance number under the parent, for derived IDs.
   * @returns {void}
   */
  collect(definition, value, pointer, parentId, name) {
    this.instances.set(pointer, { definition, value })
    const own = definition.flags.find((flag) => flag.as === 'xml:id' && flag.rule === 'general.own-uuid' && typeof value[flag.name] === 'string')
    const token = definition.flags.find((flag) => flag.as === 'xml:id' && flag.rule === 'general.indexed-token' && typeof value[flag.name] === 'string')
    let id
    if (own) {
      id = `oscal-${value[own.name]}`
      if (this.byUuid.has(value[own.name])) throw new TranspileError('identity.duplicate-uuid', `uuid ${value[own.name]} is also used at ${this.byUuid.get(value[own.name])}`, { pointer })
      this.byUuid.set(value[own.name], pointer)
    } else if (token) id = `oscal-${definition.name}-${value[token.name]}`
    else id = parentId ? `${parentId}--${name.join('-')}` : 'oscal-root'
    this.idAt.set(pointer, id)
    for (const anchor of this.mapping.anchors) {
      if (anchor.definition !== definition.id || typeof value[anchor.flag] !== 'string') continue
      for (const index of anchor.indexes) this.targets.set(`${index}\u0000${value[anchor.flag]}`, pointer)
    }
    for (const member of definition.members) {
      if (member.kind !== 'assembly') continue
      const child = this.definition(member.definition)
      instancesOf(member, value[member.jsonKey]).forEach((item, index) =>
        this.collect(child, item, pointerOf(pointer, member, index), id, member.max === 1 ? [member.name] : [member.name, index + 1]))
    }
  }

  // ---------------------------------------------------------------- treatments

  /**
   * The treatment an assembly instance takes: the first of its definition's treatments whose condition holds.
   * @param {object} definition - Mapping definition.
   * @param {object} value - Instance.
   * @param {boolean} [inFlatRun] - Whether the instance is part of a run of flat repeated records.
   * @returns {object} Treatment.
   */
  treatment(definition, value, inFlatRun = false) {
    for (const t of definition.treatments) {
      if (t.when === 'always' || t.when === 'otherwise') return t
      if (t.when === 'name-field-present' && value[t.title.member] !== undefined) return t
      if (t.when === 'contains-section' && this.containsSection(definition, value)) return t
      if (t.when === 'repeated-and-flat' && inFlatRun) return t
    }
    throw new TranspileError('mapping.treatment', `No treatment of ${definition.id} applies`)
  }

  /**
   * Whether one of an instance's populated assembly members prints as a section (instance.contains-section).
   * @param {object} definition - Mapping definition.
   * @param {object} value - Instance.
   * @returns {boolean} True when a member prints as a section.
   */
  containsSection(definition, value) {
    return definition.members.some((member) => member.kind === 'assembly' && !this.flatRun(member, value[member.jsonKey]) &&
      instancesOf(member, value[member.jsonKey]).some((item) => this.treatment(this.definition(member.definition), item).element === 'section'))
  }

  /**
   * Whether a repeated member's instances print as flat records (instance.flat): the definition allows it, and every
   * instance has only flags and single inline fields populated.
   * @param {object} member - Mapping member.
   * @param {unknown} value - The member's value.
   * @returns {boolean} True for a flat run.
   */
  flatRun(member, value) {
    if (member.kind !== 'assembly' || member.max === 1 || value === undefined) return false
    const definition = this.definition(member.definition)
    if (!definition.treatments.some((t) => t.when === 'repeated-and-flat')) return false
    // Each instance must also take the flat-records treatment: an earlier treatment in the mapping's order, such as a
    // section titled by a name field that is present, takes precedence.
    return value.every((item) => definition.members.every((m) => item[m.jsonKey] === undefined ||
      (m.kind === 'field' && m.max === 1 && m.datatype !== 'markup-multiline' && !m.flags)) &&
      this.treatment(definition, item, true).when === 'repeated-and-flat')
  }

  /**
   * The open placement clash for a part in a container, if any: its provisional treatment, or a refusal.
   * @param {object} part - Mapping flag or member.
   * @param {string} container - The DocBook element the part prints in.
   * @param {string} pointer - The part's pointer.
   * @returns {object | null} The provisional treatment, or null when there is no clash.
   */
  placement(part, container, pointer) {
    const found = part.clashes?.find((c) => c.kind === 'placement' && c.container === container)
    if (!found) return null
    if (!found.provisional) throw new TranspileError('clash.open', `Open clash ${found.id} has no provisional treatment: ${container} cannot hold this value as the mapping gives it`, { pointer, clash: found.id })
    this.useProvisional(found, pointer)
    return { ...found.provisional, clash: found.id }
  }

  // ---------------------------------------------------------------- values

  /**
   * Inline nodes for a scalar value: a reference where NIST's index constraint checks it, otherwise the value element.
   * @param {{datatype: string, value: object, references?: object[]}} part - Mapping flag or field member.
   * @param {unknown} raw - The authored value.
   * @param {string} pointer - Its pointer.
   * @param {string[]} ancestors - Definition ids of the enclosing instances, innermost last.
   * @returns {object[]} Inline nodes.
   */
  inline(part, raw, pointer, ancestors) {
    // A field's own constraints have the field definition as their context.
    const scope = part.definition ? [...ancestors, part.definition] : ancestors
    const missed = []
    for (const reference of part.references ?? []) {
      if (reference.identity) return this.identityReference(reference, part, raw, pointer, missed)
      if (reference.context && !scope.includes(reference.context)) continue
      const target = this.resolve(reference.index, raw)
      if (target) return this.referenceTo(target, part.datatype, raw, pointer)
      missed.push({ pointer, index: reference.index, value: String(raw) })
    }
    this.unresolved.push(...missed)
    this.account(pointer, 'printed')
    return this.valueNodes(part.value, part.datatype, raw, pointer)
  }

  /**
   * A reference by machine-oriented identity (the mapping's general.uuid-reference): the object in this document whose
   * own uuid the value is, or, for a `#` fragment, follows the `#`. With no such object, as in a plan that leverages
   * another, the authored value prints unlinked and is reported as unresolved. A value of another form is not a
   * reference, and prints as its value element.
   * @param {{identity: string, fragment?: string, rule: string}} reference - The mapping's reference.
   * @param {{datatype: string, value: object}} part - Mapping flag or field member.
   * @param {unknown} raw - The authored value.
   * @param {string} pointer - Its pointer.
   * @param {object[]} missed - Index references tried before this one that found no target, reported only if this
   *   one finds none either.
   * @returns {object[]} Inline nodes.
   */
  identityReference(reference, part, raw, pointer, missed) {
    const literal = String(raw)
    if (reference.fragment && !literal.startsWith(reference.fragment)) {
      this.unresolved.push(...missed)
      this.account(pointer, 'printed')
      return this.valueNodes(part.value, part.datatype, raw, pointer)
    }
    const key = reference.fragment ? literal.slice(reference.fragment.length) : literal
    const target = this.byUuid.get(key)
    if (target) return this.referenceTo(this.targetAt(target), part.datatype, raw, pointer)
    this.unresolved.push(...missed, { pointer, identity: reference.identity, value: literal, rule: reference.rule })
    this.account(pointer, 'printed')
    return [element('phrase', { role: part.datatype }, [text(literal)])]
  }

  /**
   * The target of a reference through an index, if this document holds it.
   * @param {string} index - Index name.
   * @param {unknown} raw - The authored key.
   * @returns {{id: string, titled: boolean} | null} Target.
   */
  resolve(index, raw) {
    const pointer = this.targets.get(`${index}\u0000${raw}`)
    if (!pointer) return null
    return this.targetAt(pointer)
  }

  /**
   * The printed element of an assembly instance, as a link target.
   * @param {string} pointer - The instance's pointer.
   * @returns {{id: string, titled: boolean}} Target.
   */
  targetAt(pointer) {
    const { definition, value } = this.instances.get(pointer)
    const parentPointer = pointer.replace(/\/[^/]+(\/\d+)?$/u, '')
    const parent = this.instances.get(parentPointer)
    const member = parent?.definition.members.find((m) => m.definition === definition.id)
    const inFlat = member ? this.flatRun(member, parent.value[member.jsonKey]) : false
    const t = this.treatment(definition, value, inFlat)
    return { id: this.idAt.get(pointer), titled: TITLED.has(t.element ?? t.carriedBy) }
  }

  /**
   * A reference within this document (mapping.reference-text): an empty `xref` to a titled target, whose text DocBook
   * generates; a `link` holding the authored value to an untitled one.
   * @param {{id: string, titled: boolean}} target - Target.
   * @param {string} datatype - The value's datatype.
   * @param {unknown} raw - The authored value.
   * @param {string} pointer - Its pointer.
   * @returns {object[]} Inline nodes.
   */
  referenceTo(target, datatype, raw, pointer) {
    this.account(pointer, 'reference')
    if (target.titled) return [element('xref', { linkend: target.id })]
    return [element('link', { linkend: target.id }, [element('phrase', { role: datatype }, [text(String(raw))])])]
  }

  /**
   * Nodes for a value, by the value element the mapping gives its datatype.
   * @param {{element: string, attribute?: string, class?: string, role?: string, markup?: string}} spec - Value element.
   * @param {string} datatype - Datatype.
   * @param {unknown} raw - The authored value.
   * @param {string} pointer - Its pointer.
   * @returns {object[]} Nodes: inline, or blocks for markup-multiline.
   */
  valueNodes(spec, datatype, raw, pointer) {
    const literal = String(raw)
    if (spec.markup === 'inline') return this.markup(literal, 'markup-line', pointer)
    if (spec.markup === 'blocks') {
      const blocks = this.markup(literal, 'markup-multiline', pointer)
      return blocks.length ? blocks : [element('para')]
    }
    if (spec.element === 'link' && spec.attribute === 'xlink:href') {
      if (literal.startsWith('#')) return [element('link', { linkend: this.uuidTarget(literal, pointer) }, [text(literal)])]
      return [element('link', { 'xlink:href': literal }, [text(literal)])]
    }
    if (spec.element === 'systemitem') return [element('systemitem', { class: spec.class }, [text(literal)])]
    if (spec.element === 'phrase') return [element('phrase', { role: spec.role ?? datatype }, literal === '' ? [] : [text(literal)])]
    throw new TranspileError('mapping.value', `The mapping's value element ${spec.element} is not supported`, { pointer })
  }

  /**
   * The ID an internal `#uuid` link resolves to (links.resolve-or-fail).
   * @param {string} href - The link, starting with `#`.
   * @param {string} pointer - Where it is authored.
   * @returns {string} Element ID.
   */
  uuidTarget(href, pointer) {
    const target = this.byUuid.get(href.slice(1))
    if (!target) throw new TranspileError('links.resolve-or-fail', `Link ${href} names no object in this document`, { pointer })
    return this.idAt.get(target)
  }

  /**
   * Render OSCAL markup, resolving internal links. Inserts fail: no mapping rule covers them yet.
   * @param {string} markdown - Markup.
   * @param {'markup-line' | 'markup-multiline'} datatype - Markup datatype.
   * @param {string} pointer - Its pointer.
   * @returns {object[]} Nodes.
   */
  markup(markdown, datatype, pointer) {
    const insert = (found) => { throw new TranspileError('links.resolve-or-fail', `Insert ${found.type} ${found.idRef} has no mapping rule yet`, { pointer }) }
    const nodes = renderMarkup(markdown, { datatype, pointer, insert })
    const visit = (list) => {
      for (let i = 0; i < list.length; i++) {
        const node = list[i]
        if (node.type !== 'element') continue
        const href = node.attributes['xlink:href']
        if (node.name === 'link' && href?.startsWith('#')) {
          if (this.byUuid.has(href.slice(1))) { delete node.attributes['xlink:href']; node.attributes.linkend = this.uuidTarget(href, pointer) }
          else {
            // links.resolve-or-fail: a target outside this document keeps the authored link text, unlinked, and is reported.
            this.unresolved.push({ pointer, identity: 'uuid', value: href, rule: 'links.resolve-or-fail' })
            const kept = node.children.length ? node.children : [text(href)]
            list.splice(i, 1, ...kept)
            i--
            continue
          }
        }
        visit(node.children)
      }
    }
    visit(nodes)
    return nodes
  }

  // ---------------------------------------------------------------- structure

  /**
   * The root assembly as an article.
   * @param {object} definition - Root mapping definition.
   * @param {object} value - Root instance.
   * @param {string} pointer - Root pointer.
   * @returns {object} The article element.
   */
  article(definition, value, pointer) {
    const t = this.treatment(definition, value)
    if (t.element !== 'article') throw new TranspileError('mapping.root', `The root takes ${t.element}, not article`)
    const id = this.claim(this.idAt.get(pointer), pointer)
    this.account(pointer, 'element')
    const body = new Body(this, definition, 'article', pointer)
    this.parts(definition, value, pointer, id, body, new Set(), [definition.id])
    if (!this.info.some((node) => node.name === 'title')) throw new TranspileError('mapping.root-title', 'The mapping gives the article no title')
    return element('article', { 'xml:id': id }, [element('info', {}, this.info), ...body.nodes()])
  }

  /**
   * Print an assembly instance into a container, by the treatment it takes.
   * @param {object} member - The mapping member it is an instance of.
   * @param {object} value - Instance.
   * @param {string} pointer - Its pointer.
   * @param {object} container - Body, ListItem, Bibliographic or Bibliography container.
   * @param {string[]} ancestors - Enclosing definition ids.
   * @returns {void}
   */
  assembly(member, value, pointer, container, ancestors) {
    const definition = this.definition(member.definition)
    const t = this.treatment(definition, value)
    const within = [...ancestors, definition.id]
    if (t.provisional) this.useProvisional({ id: t.provisional }, pointer)
    for (const c of definition.clashes ?? []) if (c.kind === 'name-field' && !c.provisional && value[c.id.split('#')[1]] !== undefined) this.undecided.push({ clash: c.id, pointer })
    const id = this.idAt.get(pointer)
    if (t.carriedBy) {
      // Carried: its parts print in the carrier, which holds no ID of the carried object.
      if (container.kind !== t.carriedBy) throw new TranspileError('mapping.carried', `${definition.id} is carried by ${t.carriedBy}, not ${container.kind}`, { pointer })
      this.account(pointer, 'element')
      this.parts(definition, value, pointer, id, container, new Set(), within)
      return
    }
    const provisional = this.placement(member, container.kind, pointer)
    if (provisional) return container.add(this.labelled(definition, value, pointer, id, provisional, within), pointer)
    this.claim(id, pointer)
    this.account(pointer, 'element')
    const consumed = new Set()
    if (t.element === 'section') return container.section(this.section(definition, value, pointer, id, t, consumed, within), pointer)
    if (t.element === 'varlistentry') {
      const item = new ListItem(this, pointer)
      this.parts(definition, value, pointer, id, item, consumed, within)
      return container.entry({ id, term: [text(t.term.formalName)], content: item.nodes(), title: t.term.formalName }, pointer, definition)
    }
    if (t.element === 'biblioentry') {
      const entry = new Bibliographic(this, pointer)
      this.parts(definition, value, pointer, id, entry, consumed, within)
      return container.add(element('biblioentry', { 'xml:id': id }, entry.nodes()), pointer)
    }
    if (t.element === 'bibliography') {
      const list = new Bibliography(this, pointer)
      this.parts(definition, value, pointer, id, list, consumed, within)
      return container.bibliography(element('bibliography', { 'xml:id': id }, list.nodes()), pointer)
    }
    throw new TranspileError('mapping.element', `Treatment ${t.element} of ${definition.id} is not supported here`, { pointer })
  }

  /**
   * An assembly as a section: titled with its name field or formal name, labelled where the mapping says.
   * @param {object} definition - Mapping definition.
   * @param {object} value - Instance.
   * @param {string} pointer - Its pointer.
   * @param {string} id - Its ID.
   * @param {object} t - Its treatment.
   * @param {Set<string>} consumed - Keys already printed.
   * @param {string[]} ancestors - Enclosing definition ids, this one last.
   * @returns {object} Section element.
   */
  section(definition, value, pointer, id, t, consumed, ancestors) {
    const attributes = { 'xml:id': id }
    let heading
    if (t.title.member) {
      const field = definition.members.find((m) => m.jsonKey === t.title.member)
      const fp = pointerOf(pointer, field, 0)
      consumed.add(field.jsonKey)
      this.account(fp, 'printed')
      heading = [element('phrase', { 'xml:id': this.claim(`${id}--${field.name}`, fp) }, this.valueNodes(field.value, field.datatype, value[field.jsonKey], fp))]
    } else heading = [text(t.title.formalName)]
    if (t.label && value[t.label.flag] !== undefined) {
      attributes.label = String(value[t.label.flag])
      consumed.add(t.label.flag)
      this.account(`${pointer}/${escapePointerToken(t.label.flag)}`, 'label')
    }
    const body = new Body(this, definition, 'section', pointer)
    this.parts(definition, value, pointer, id, body, consumed, ancestors)
    if (body.empty()) {
      // instance.empty-section: when only the title and identifier remain, the identifier prints as an entry.
      const flag = definition.flags.find((f) => f.as === 'xml:id' && value[f.name] !== undefined)
      if (!flag) throw new TranspileError('mapping.empty-section', 'A section would have no content after its title', { pointer })
      const fp = `${pointer}/${escapePointerToken(flag.name)}`
      this.accounting.set(fp, 'printed')
      body.entry({ id: this.claim(`${id}--${flag.name}`, fp), term: [text(flag.formalName)], content: [element('para', {}, [element('phrase', { role: flag.datatype }, [text(String(value[flag.name]))])])], title: flag.formalName }, fp, definition)
    }
    return element('section', attributes, [element('title', {}, heading), ...body.nodes()])
  }

  /**
   * Print an instance's flags and members into a container, in model order (flags first).
   * @param {object} definition - Mapping definition.
   * @param {object} value - Instance.
   * @param {string} pointer - Its pointer.
   * @param {string} id - The ID of the element printing it.
   * @param {object} container - Container.
   * @param {Set<string>} consumed - Keys already printed, such as the name field.
   * @param {string[]} ancestors - Enclosing definition ids, this one last.
   * @returns {void}
   */
  parts(definition, value, pointer, id, container, consumed, ancestors) {
    const known = new Set([...definition.flags.map((f) => f.name), ...definition.members.map((m) => m.jsonKey)])
    for (const key of Object.keys(value)) if (!known.has(key)) throw new TranspileError('mapping.unknown-member', `${definition.id} has no member ${key}`, { pointer })
    for (const flag of definition.flags) {
      const raw = value[flag.name]
      if (raw === undefined || consumed.has(flag.name)) continue
      const fp = `${pointer}/${escapePointerToken(flag.name)}`
      if (flag.as === 'xml:id') { this.account(fp, 'xml:id'); continue }
      if (flag.as === 'attribute') throw new TranspileError('mapping.attribute', `Flag ${flag.name} maps to an attribute its element does not print`, { pointer: fp })
      const provisional = this.placement(flag, container.kind, fp)
      if (provisional) {
        if (!provisional.label) throw new TranspileError('clash.provisional', `The provisional treatment of ${provisional.clash} gives a flag no label`, { pointer: fp, clash: provisional.clash })
        container.add(this.labelledValue(flag, raw, fp, `${id}--${flag.name}`, provisional, ancestors), fp)
        continue
      }
      if (flag.as === 'element') {
        const node = element(flag.element, flag.class ? { class: flag.class } : {}, [element('phrase', { 'xml:id': this.claim(`${id}--${flag.name}`, fp) }, this.inline(flag, raw, fp, ancestors))])
        container.add(node, fp)
        continue
      }
      const eid = this.claim(`${id}--${flag.name}`, fp)
      container.entry({ id: eid, term: [text(flag.term.formalName)], content: [element('para', {}, this.inline(flag, raw, fp, ancestors))], title: flag.term.formalName }, fp, definition)
    }
    for (const member of definition.members) {
      if (consumed.has(member.jsonKey)) continue
      const instances = instancesOf(member, value[member.jsonKey])
      if (!instances.length) continue
      if (member.kind === 'assembly') {
        // An open placement clash here takes precedence: each instance takes the clash's provisional treatment, or is refused.
        const placed = member.clashes?.some((c) => c.kind === 'placement' && c.container === container.kind)
        if (!placed && this.flatRun(member, value[member.jsonKey])) { this.segmented(member, instances, pointer, container, ancestors); continue }
        instances.forEach((item, index) => this.assembly(member, item, pointerOf(pointer, member, index), container, ancestors))
        continue
      }
      instances.forEach((item, index) => this.field(member, item, pointerOf(pointer, member, index), member.max === 1 ? `${id}--${member.name}` : `${id}--${member.name}-${index + 1}`, container, definition, ancestors))
    }
  }

  /**
   * Print one field instance.
   * @param {object} member - Mapping field member.
   * @param {unknown} item - Instance: a value, or an object holding the value and flags.
   * @param {string} pointer - Its pointer.
   * @param {string} eid - Its ID.
   * @param {object} container - Container.
   * @param {object} definition - The parent's mapping definition.
   * @param {string[]} ancestors - Enclosing definition ids.
   * @returns {void}
   */
  field(member, item, pointer, eid, container, definition, ancestors) {
    const withFlags = member.flags && typeof item === 'object' && item !== null
    const raw = withFlags ? item[member.jsonValueKey] : item
    const valuePointer = withFlags ? `${pointer}/${escapePointerToken(member.jsonValueKey)}` : pointer
    if (withFlags) {
      this.account(pointer, 'element')
      const known = new Set([member.jsonValueKey, ...member.flags.map((f) => f.name)])
      for (const key of Object.keys(item)) if (!known.has(key)) throw new TranspileError('mapping.unknown-member', `${member.definition} has no member ${key}`, { pointer })
    }
    const provisional = this.placement(member, container.kind, pointer)
    if (provisional) {
      if (withFlags && member.flags.some((f) => item[f.name] !== undefined)) throw new TranspileError('clash.provisional', `The provisional treatment of ${provisional.clash} does not place this field's flags`, { pointer, clash: provisional.clash })
      container.add(provisional.label ? this.labelledValue(member, raw, valuePointer, eid, provisional, ancestors) : element(provisional.element, {}, [element('phrase', { 'xml:id': this.claim(eid, valuePointer) }, this.inline(member, raw, valuePointer, ancestors))]), pointer)
      return
    }
    if (member.as === 'element') {
      this.account(valuePointer, 'printed')
      const nodes = this.valueNodes(member.value, member.datatype, raw, valuePointer)
      const content = member.clashes?.find((c) => c.kind === 'content')
      const refused = content ? nodes.filter((node) => node.type === 'element' && !content.allowed.includes(node.name)) : []
      if (refused.length) throw new TranspileError('clash.open', `Open clash ${content.id}: ${member.element} cannot hold ${[...new Set(refused.map((n) => n.name))].join(', ')}`, { pointer: valuePointer, clash: content.id })
      container.add(element(member.element, { 'xml:id': this.claim(eid, valuePointer) }, nodes), pointer)
      return
    }
    const flags = []
    if (withFlags) for (const flag of member.flags) {
      if (item[flag.name] === undefined) continue
      const fp = `${pointer}/${escapePointerToken(flag.name)}`
      flags.push(entryNode(this.claim(`${eid}--${flag.name}`, fp), [text(flag.term.formalName)], [element('para', {}, this.inline(flag, item[flag.name], fp, ancestors))]))
    }
    const blocks = member.datatype === 'markup-multiline'
    const valueContent = blocks ? (this.account(valuePointer, 'printed'), this.valueNodes(member.value, member.datatype, raw, valuePointer)) : [element('para', {}, this.inline(member, raw, valuePointer, ancestors))]
    if (member.also) {
      if (member.also.in !== 'info') throw new TranspileError('mapping.also', `An also-treatment in ${member.also.in} is not supported`, { pointer })
      const copy = member.also.value?.text === 'literal' ? [text(String(raw))] : this.valueNodes(member.also.value ?? member.value, member.datatype, raw, valuePointer)
      this.info.push(element(member.also.element, {}, copy))
    }
    if (member.as === 'blocks') {
      if (flags.length) throw new TranspileError('mapping.blocks-flags', 'Unwrapped prose cannot carry flags', { pointer })
      // Unwrapped prose has no entry: its first block carries its ID.
      valueContent[0].attributes['xml:id'] = this.claim(eid, valuePointer)
      return container.blocks(valueContent, eid, member.formalName, pointer, definition)
    }
    const content = [...valueContent, ...(flags.length ? [element('variablelist', {}, flags)] : [])]
    container.entry({ id: this.claim(eid, pointer), term: [text(member.term.formalName)], content, title: member.term.formalName }, pointer, definition)
  }

  /**
   * A value printed under a provisional labelled treatment: the element holding its formal name and value.
   * @param {object} part - Mapping flag or field member.
   * @param {unknown} raw - The authored value.
   * @param {string} pointer - Its pointer.
   * @param {string} eid - ID of the phrase holding the value.
   * @param {{element: string}} provisional - The provisional treatment.
   * @param {string[]} ancestors - Enclosing definition ids.
   * @returns {object} Element.
   */
  labelledValue(part, raw, pointer, eid, provisional, ancestors) {
    return element(provisional.element, {}, [element('phrase', { role: 'label' }, [text(part.formalName)]), text(': '), element('phrase', { 'xml:id': this.claim(eid, pointer) }, this.inline(part, raw, pointer, ancestors))])
  }

  /**
   * An assembly printed under a provisional labelled treatment: one element holding each populated flag and inline
   * field, each labelled with its formal name. Content that cannot be inline is refused.
   * @param {object} definition - Mapping definition.
   * @param {object} value - Instance.
   * @param {string} pointer - Its pointer.
   * @param {string} id - Its ID.
   * @param {{element: string, clash: string}} provisional - The provisional treatment.
   * @param {string[]} ancestors - Enclosing definition ids, this one last.
   * @returns {object} Element.
   */
  labelled(definition, value, pointer, id, provisional, ancestors) {
    this.account(pointer, 'element')
    const parts = []
    for (const flag of definition.flags) {
      if (value[flag.name] === undefined) continue
      const fp = `${pointer}/${escapePointerToken(flag.name)}`
      if (flag.as === 'xml:id') { this.account(fp, 'xml:id'); continue }
      if (parts.length) parts.push(text('; '))
      parts.push(element('phrase', { role: 'label' }, [text(flag.formalName)]), text(': '), ...this.inline(flag, value[flag.name], fp, ancestors))
    }
    for (const member of definition.members) {
      if (value[member.jsonKey] === undefined) continue
      if (member.kind !== 'field' || member.max !== 1 || member.datatype === 'markup-multiline' || member.flags)
        throw new TranspileError('clash.provisional', `The provisional treatment of ${provisional.clash} holds only inline values; ${member.jsonKey} is not one`, { pointer, clash: provisional.clash })
      const fp = pointerOf(pointer, member, 0)
      if (parts.length) parts.push(text('; '))
      parts.push(element('phrase', { role: 'label' }, [text(member.formalName)]), text(': '), ...this.inline(member, value[member.jsonKey], fp, ancestors))
    }
    return element(provisional.element, {}, [element('phrase', { 'xml:id': this.claim(id, pointer) }, parts)])
  }

  /**
   * A run of flat repeated records as segmented lists, split where the populated columns change (instance.flat).
   * @param {object} member - Mapping member.
   * @param {object[]} records - Instances.
   * @param {string} pointer - The parent's pointer.
   * @param {object} container - Container.
   * @param {string[]} ancestors - Enclosing definition ids.
   * @returns {void}
   */
  segmented(member, records, pointer, container, ancestors) {
    const definition = this.definition(member.definition)
    const within = [...ancestors, definition.id]
    const columnsOf = (record) => [
      ...definition.flags.filter((f) => f.as !== 'xml:id' && record[f.name] !== undefined).map((f) => ({ key: f.name, part: f, title: f.formalName })),
      ...definition.members.filter((m) => record[m.jsonKey] !== undefined).map((m) => ({ key: m.jsonKey, part: m, title: m.formalName })),
    ]
    const runs = []
    records.forEach((record, index) => {
      const columns = columnsOf(record)
      const key = columns.map((c) => c.key).join(' ')
      if (runs.at(-1)?.key === key) runs.at(-1).rows.push([record, index]); else runs.push({ key, columns, rows: [[record, index]] })
    })
    for (const run of runs) {
      const rows = run.rows.map(([record, index]) => {
        const rp = pointerOf(pointer, member, index)
        const rowId = this.claim(this.idAt.get(rp), rp)
        this.account(rp, 'element')
        for (const f of definition.flags) if (f.as === 'xml:id' && record[f.name] !== undefined) this.account(`${rp}/${escapePointerToken(f.name)}`, 'xml:id')
        return element('seglistitem', { 'xml:id': rowId }, run.columns.map((c) => {
          const cp = `${rp}/${escapePointerToken(c.key)}`
          return element('seg', {}, [element('phrase', { 'xml:id': this.claim(`${rowId}--${c.key}`, cp) }, this.inline(c.part, record[c.key], cp, within))])
        }))
      })
      const list = element('segmentedlist', {}, [...run.columns.map((c) => element('segtitle', {}, [text(c.title)])), ...rows])
      container.blocks([list], `${this.idAt.get(pointerOf(pointer, member, run.rows[0][1]))}--run`, member.formalName, pointerOf(pointer, member, run.rows[0][1]), this.instances.get(pointer)?.definition)
    }
  }

  /**
   * Fail unless every populated value of the document is accounted for (preserve.every-occurrence).
   * @param {object} definition - Root mapping definition.
   * @param {object} value - Root instance.
   * @param {string} pointer - Root pointer.
   * @returns {void}
   */
  checkAccounting(definition, value, pointer) {
    const missing = []
    const visit = (def, item, at) => {
      if (!this.accounting.has(at)) missing.push(at)
      for (const flag of def.flags) if (item[flag.name] !== undefined && !this.accounting.has(`${at}/${escapePointerToken(flag.name)}`)) missing.push(`${at}/${flag.name}`)
      for (const member of def.members) instancesOf(member, item[member.jsonKey]).forEach((child, index) => {
        const cp = pointerOf(at, member, index)
        if (member.kind === 'assembly') return visit(this.definition(member.definition), child, cp)
        if (member.flags && typeof child === 'object' && child !== null) {
          for (const flag of member.flags) if (child[flag.name] !== undefined && !this.accounting.has(`${cp}/${escapePointerToken(flag.name)}`)) missing.push(`${cp}/${flag.name}`)
          if (!this.accounting.has(`${cp}/${escapePointerToken(member.jsonValueKey)}`)) missing.push(`${cp}/${member.jsonValueKey}`)
        } else if (!this.accounting.has(cp)) missing.push(cp)
      })
    }
    visit(definition, value, pointer)
    if (missing.length) throw new TranspileError('preserve.every-occurrence', `${missing.length} values are not accounted for: ${missing.slice(0, 5).join(', ')}`)
  }
}

/**
 * A varlistentry.
 * @param {string} id - Its ID.
 * @param {object[]} term - Term nodes.
 * @param {object[]} content - Listitem content.
 * @returns {object} Element.
 */
function entryNode(id, term, content) {
  return element('varlistentry', { 'xml:id': id }, [element('term', {}, term), element('listitem', {}, content.length ? content : [element('para')])])
}

/**
 * The body of an article or section: blocks, then subsections, then a bibliography. A block after a subsection is an
 * order clash: it prints in a section titled with its formal name when the clash has that provisional treatment.
 */
class Body {
  /**
   * @param {State} state - Transpilation state.
   * @param {object} definition - The mapping definition printing this body.
   * @param {'article' | 'section'} kind - The element.
   * @param {string} pointer - The instance's pointer.
   */
  constructor(state, definition, kind, pointer) {
    Object.assign(this, { state, definition, kind, pointer })
    this.before = []
    this.sections = []
    this.after = []
  }

  /** @returns {boolean} Whether the body has no content. */
  empty() {
    return !this.before.length && !this.sections.length && !this.after.length
  }

  /**
   * A block that follows subsections, in a provisional wrapper section, or a refusal.
   * @param {string} id - The wrapper's ID.
   * @param {string} title - Its title: the member's formal name.
   * @param {object[]} content - The blocks.
   * @param {string} pointer - The value's pointer.
   * @returns {void}
   */
  wrap(id, title, content, pointer) {
    const order = this.definition.clashes?.find((c) => c.kind === 'order')
    if (!order) throw new TranspileError('mapping.order', `A block follows a subsection, but the mapping records no order clash for ${this.definition.id}`, { pointer })
    if (!order.provisional) throw new TranspileError('clash.open', `Open clash ${order.id} has no provisional treatment`, { pointer, clash: order.id })
    this.state.useProvisional(order, pointer)
    if (!this.state.ids.has(id)) this.state.claim(id, pointer)
    this.sections.push(element('section', { 'xml:id': id }, [element('title', {}, [text(title)]), ...content]))
  }

  /**
   * An entry: in a variablelist, or wrapped after subsections.
   * @param {{id: string, term: object[], content: object[], title: string}} entry - Entry.
   * @param {string} pointer - Its pointer.
   * @returns {void}
   */
  entry(entry, pointer) {
    if (this.sections.length) return this.wrap(entry.id, entry.title, entry.content.length ? entry.content : [element('para')], pointer)
    const last = this.before.at(-1)
    const node = entryNode(entry.id, entry.term, entry.content)
    if (last?.name === 'variablelist') last.children.push(node); else this.before.push(element('variablelist', {}, [node]))
  }

  /**
   * Blocks with no entry of their own (unwrapped prose, segmented lists).
   * @param {object[]} nodes - Blocks.
   * @param {string} id - ID for a wrapper, if one is needed.
   * @param {string} title - Title for a wrapper.
   * @param {string} pointer - Pointer.
   * @returns {void}
   */
  blocks(nodes, id, title, pointer) {
    if (this.sections.length) return this.wrap(id, title, nodes, pointer)
    this.before.push(...nodes)
  }

  /**
   * A subsection.
   * @param {object} node - Section element.
   * @returns {void}
   */
  section(node) {
    if (this.after.length) throw new TranspileError('mapping.order', 'A section follows the bibliography', { pointer: this.pointer })
    this.sections.push(node)
  }

  /**
   * A bibliography, which DocBook places after subsections.
   * @param {object} node - Bibliography element.
   * @returns {void}
   */
  bibliography(node) {
    this.after.push(node)
  }

  /**
   * An element the mapping places directly; a body takes none.
   * @param {object} node - Element.
   * @param {string} pointer - Pointer.
   * @returns {never}
   */
  add(node, pointer) {
    throw new TranspileError('mapping.placement', `${this.kind} cannot hold ${node.name} here`, { pointer })
  }

  /** @returns {object[]} The body's nodes. */
  nodes() {
    return [...this.before, ...this.sections, ...this.after]
  }
}

/** The content of a varlistentry's listitem: blocks only. */
class ListItem {
  /**
   * @param {State} state - Transpilation state.
   * @param {string} pointer - The instance's pointer.
   */
  constructor(state, pointer) {
    Object.assign(this, { state, pointer, kind: 'listitem', content: [] })
  }

  /**
   * An entry, in a nested variablelist.
   * @param {{id: string, term: object[], content: object[]}} entry - Entry.
   * @returns {void}
   */
  entry(entry) {
    const last = this.content.at(-1)
    const node = entryNode(entry.id, entry.term, entry.content)
    if (last?.name === 'variablelist') last.children.push(node); else this.content.push(element('variablelist', {}, [node]))
  }

  /**
   * Blocks.
   * @param {object[]} nodes - Blocks.
   * @returns {void}
   */
  blocks(nodes) {
    this.content.push(...nodes)
  }

  /**
   * A section cannot print in a list item.
   * @param {object} node - Section.
   * @param {string} pointer - Pointer.
   * @returns {never}
   */
  section(node, pointer) {
    throw new TranspileError('mapping.placement', 'A section cannot print inside a list entry', { pointer })
  }

  /**
   * A bibliography cannot print in a list item.
   * @param {object} node - Bibliography.
   * @param {string} pointer - Pointer.
   * @returns {never}
   */
  bibliography(node, pointer) {
    throw new TranspileError('mapping.placement', 'A bibliography cannot print inside a list entry', { pointer })
  }

  /**
   * An element the mapping places directly; a list item takes none.
   * @param {object} node - Element.
   * @param {string} pointer - Pointer.
   * @returns {never}
   */
  add(node, pointer) {
    throw new TranspileError('mapping.placement', `listitem cannot hold ${node.name} here`, { pointer })
  }

  /** @returns {object[]} Content. */
  nodes() {
    return this.content
  }
}

/** The content of a biblioentry: bibliographic elements only. */
class Bibliographic {
  /**
   * @param {State} state - Transpilation state.
   * @param {string} pointer - The instance's pointer.
   */
  constructor(state, pointer) {
    Object.assign(this, { state, pointer, kind: 'biblioentry', content: [] })
  }

  /**
   * A bibliographic element.
   * @param {object} node - Element.
   * @returns {void}
   */
  add(node) {
    this.content.push(node)
  }

  /**
   * Entries cannot print in a bibliography entry; the mapping records such placements as clashes.
   * @param {object} entry - Entry.
   * @param {string} pointer - Pointer.
   * @returns {never}
   */
  entry(entry, pointer) {
    throw new TranspileError('mapping.placement', 'A bibliography entry cannot hold a list entry, and the mapping records no clash here', { pointer })
  }

  /**
   * Blocks cannot print in a bibliography entry.
   * @param {object[]} nodes - Blocks.
   * @param {string} id - Unused.
   * @param {string} title - Unused.
   * @param {string} pointer - Pointer.
   * @returns {never}
   */
  blocks(nodes, id, title, pointer) {
    throw new TranspileError('mapping.placement', 'A bibliography entry cannot hold blocks', { pointer })
  }

  /** @param {object} node - Section. @param {string} pointer - Pointer. @returns {never} Always throws. */
  section(node, pointer) {
    throw new TranspileError('mapping.placement', 'A bibliography entry cannot hold a section', { pointer })
  }

  /** @param {object} node - Bibliography. @param {string} pointer - Pointer. @returns {never} Always throws. */
  bibliography(node, pointer) {
    throw new TranspileError('mapping.placement', 'A bibliography entry cannot hold a bibliography', { pointer })
  }

  /** @returns {object[]} Content. */
  nodes() {
    return this.content
  }
}

/** The content of a bibliography: its entries. */
class Bibliography extends Bibliographic {
  /**
   * @param {State} state - Transpilation state.
   * @param {string} pointer - The instance's pointer.
   */
  constructor(state, pointer) {
    super(state, pointer)
    this.kind = 'bibliography'
  }

  /**
   * A bibliography entry.
   * @param {object} node - Element.
   * @param {string} pointer - Pointer.
   * @returns {void}
   */
  add(node, pointer) {
    if (node.name !== 'biblioentry') throw new TranspileError('mapping.placement', `A bibliography cannot hold ${node.name}`, { pointer })
    this.content.push(node)
  }
}
