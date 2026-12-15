/** @file Projects pinned oscal-metaschema-typescript metadata into the JSON-facing structure used by the DocBook mapping. */

/** Canonical Metaschema datatypes accepted for DocBook projection, including scalars the mapping can print as text. */
export const SUPPORTED_DATATYPES = Object.freeze([
  'base64',
  'boolean',
  'date',
  'date-time',
  'date-time-with-timezone',
  'email-address',
  'integer',
  'ip-v4-address',
  'ip-v6-address',
  'markup-line',
  'markup-multiline',
  'non-negative-integer',
  'positive-integer',
  'string',
  'token',
  'uri',
  'uri-reference',
  'uuid',
])

/**
 * Map deprecated datatype names to their canonical spellings using NIST's `datatype-normalize` table.
 * @see https://github.com/usnistgov/metaschema-xslt/blob/04a4a4cd276c765a9c0bfd0e9a55ed0980e0adef/src/common/datatypes.xsl#L12-L33
 */
const DATATYPE_ALIASES = new Map([
  ['base64Binary', 'base64'],
  ['dateTime', 'date-time'],
  ['dateTime-with-timezone', 'date-time-with-timezone'],
  ['email', 'email-address'],
  ['nonNegativeInteger', 'non-negative-integer'],
  ['positiveInteger', 'positive-integer'],
])

/**
 * Error raised when supplied metadata contains a construct this projection does not interpret.
 * Carries the readable descriptor context in which the construct occurs.
 */
export class StructureProjectionError extends Error {
  /**
   * @param {string} message - Explanation.
   * @param {string} context - Readable descriptor id or other location.
   */
  constructor(message, context) {
    super(`${message} (${context})`)
    this.name = 'StructureProjectionError'
    this.context = context
  }
}

/**
 * Split a restricted Metapath target into steps; returns null for unsupported syntax.
 * Supported: `.` self, an optional `//` or `.//` descendant prefix, `/`-separated name steps, `(a|b)` unions and trailing predicates.
 * Predicated steps are reported so callers can decline conditional constraints instead of evaluating them.
 * @param {string} target - Metapath expression.
 * @returns {{descendant: boolean, steps: {names: string[], predicate: boolean}[]} | null} Parsed path.
 */
export function parseTargetPath(target) {
  let rest = target.trim()
  if (rest === '.') return { descendant: false, steps: [] }
  if (rest.startsWith('.[')) return { descendant: false, steps: [{ names: ['.'], predicate: true }] }
  let descendant = false
  if (rest.startsWith('.//') || rest.startsWith('//')) {
    descendant = true
    rest = rest.slice(rest.startsWith('.') ? 3 : 2)
  }
  const name = '[A-Za-z_][A-Za-z0-9_.-]*'
  const step = new RegExp(`^(?:(${name})|\\((${name}(?:\\|${name})*)\\))(\\[.*\\])?(?:/|$)`, 'u')
  const steps = []
  while (rest) {
    const match = step.exec(rest)
    if (!match) return null
    steps.push({ names: match[1] ? [match[1]] : match[2].split('|'), predicate: Boolean(match[3]) })
    rest = rest.slice(match[0].length)
  }
  return steps.length ? { descendant, steps } : null
}

/**
 * Project one exact-release model's metadata into linked, JSON-facing descriptors.
 *
 * The supplied graph stays authoritative: this reads its resolved occurrences, ordered model groups,
 * cardinality, datatype and serialization facts, formal names and constraints. It derives only what the
 * JSON shape and DocBook mapping need: member names (`group-as` for repeated members, otherwise the use name),
 * choice membership, value keys, and anchors/references from unconditional `index` and `index-has-key` constraints.
 * Constructs that would change the JSON shape but are not interpreted here fail projection rather than being ignored.
 *
 * @param {{tag: string, model: string, rootDefinitionIds: string[], graph: object}} metadata - Model metadata from the pinned package.
 * @returns {{tag: string, model: string, root: object, definitions: object[], anchors: object[], references: object[]}} Linked descriptor graph.
 */
export function projectStructure(metadata) {
  const { graph } = metadata
  const records = new Map()
  for (const record of [...graph.definitions, ...graph.occurrences, ...graph.modelGroups, ...graph.constraints])
    records.set(record.id, record)
  const nodes = new Map(graph.nodes.map((node) => [node.id, node]))
  const modules = new Map(graph.modules.map((module) => [module.id, module]))

  /** @param {string} id - Record id. @returns {object} Record, failing for dangling links. */
  const record = (id) => {
    const found = records.get(id)
    if (!found) throw new StructureProjectionError(`Dangling metadata reference ${id}`, metadata.model)
    return found
  }
  /** @param {object} item - Semantic record. @param {string} name - Attribute. @returns {string | undefined} Effective attribute value. */
  const attribute = (item, name) => item.attributes?.[name]?.value
  /** @param {object} item - Semantic record. @param {string} kind - Mapping kind. @returns {object | undefined} First mapping of that kind. */
  const mapping = (item, kind) => item.mappings?.find((entry) => entry.kind === kind)
  /** @param {string} id - XML node id. @returns {string} Concatenated text of the node and its descendants. */
  const text = (id) => {
    const node = nodes.get(id)
    if (!node) return ''
    if (node.kind === 'text') return node.value
    return (node.children ?? []).map(text).join('')
  }
  /** @param {object} item - Semantic record. @returns {string | null} Normalized first formal name, if documented. */
  const formalName = (item) => {
    const id = item.documentation?.formalNames?.[0]
    return id ? text(id).replace(/\s+/gu, ' ').trim() || null : null
  }

  const readable = new Map()
  /**
   * Build a stable, human-readable descriptor id from module short names and lexical nesting.
   * @param {object} definition - Graph definition.
   * @returns {string} Id such as `oscal-catalog:assembly:control` or `oscal-metadata:assembly:metadata/assembly:role`.
   */
  const readableId = (definition) => {
    if (readable.has(definition.id)) return readable.get(definition.id)
    const local = `${definition.kind}:${definition.name}`
    const id = definition.ownerDefinitionId
      ? `${readableId(record(definition.ownerDefinitionId))}/${local}`
      : `${modules.get(definition.moduleId).shortName.value}:${local}`
    readable.set(definition.id, id)
    return id
  }

  const compiled = new Map()
  const definitions = []

  /**
   * Reject serialization directives that alter JSON shape and are not interpreted.
   * @param {object} item - Definition or occurrence.
   * @param {string} context - Readable context.
   * @returns {void}
   */
  const rejectUnsupportedMappings = (item, context) => {
    for (const kind of ['json-key', 'json-value-key-flag'])
      if (mapping(item, kind)) throw new StructureProjectionError(`Unsupported ${kind}`, context)
    if (attribute(item, 'collapsible') === 'yes') throw new StructureProjectionError('Unsupported collapsible field', context)
  }

  /**
   * Project a definition once; recursive references reuse the registered descriptor.
   * @param {object} definition - Graph definition.
   * @returns {object} Descriptor.
   */
  const project = (definition) => {
    if (compiled.has(definition.id)) return compiled.get(definition.id)
    const id = readableId(definition)
    rejectUnsupportedMappings(definition, id)
    const descriptor = {
      id,
      graphId: definition.id,
      kind: definition.kind,
      name: definition.name,
      formalName: formalName(definition) ?? definition.name,
      useName: mapping(definition, 'use-name')?.value.trim() || definition.name,
    }
    compiled.set(definition.id, descriptor)
    definitions.push(descriptor)
    /** Normalize scalar datatype names on the descriptor before checking support. */
    if (definition.kind !== 'assembly') {
      const datatype = definition.datatype?.value ?? 'string'
      descriptor.datatype = DATATYPE_ALIASES.get(datatype) ?? datatype
      if (!SUPPORTED_DATATYPES.includes(descriptor.datatype))
        throw new StructureProjectionError(`Unsupported datatype ${descriptor.datatype}`, id)
    }
    if (definition.kind === 'flag') return descriptor
    descriptor.flags = definition.flagIds.map((flagId) => {
      const occurrence = record(flagId)
      rejectUnsupportedMappings(occurrence, id)
      const flag = project(record(occurrence.definitionId))
      return {
        name: mapping(occurrence, 'use-name')?.value.trim() || flag.useName,
        required: attribute(occurrence, 'required') === 'yes',
        formalName: formalName(occurrence) ?? flag.formalName,
        definition: flag,
      }
    })
    if (new Set(descriptor.flags.map((flag) => flag.name)).size !== descriptor.flags.length)
      throw new StructureProjectionError('Duplicate flag name', id)
    if (definition.kind === 'field') {
      descriptor.jsonValueKey = mapping(definition, 'json-value-key')?.value.trim() || null
      if (descriptor.flags.length && !descriptor.jsonValueKey)
        throw new StructureProjectionError('Field with flags lacks an explicit json-value-key', id)
      if (descriptor.flags.some((flag) => flag.name === descriptor.jsonValueKey))
        throw new StructureProjectionError('json-value-key collides with a flag name', id)
      descriptor.constraintIds = definition.constraintIds
      return descriptor
    }
    descriptor.rootName = mapping(definition, 'root-name')?.value.trim() || null
    descriptor.model = []
    let choices = 0
    /**
     * Project ordered model-group members, numbering choice alternatives.
     * @param {string[]} children - Occurrence or nested group ids.
     * @param {number | null} choice - Enclosing choice number.
     * @returns {void}
     */
    const members = (children, choice) => {
      for (const childId of children) {
        const item = record(childId)
        if (childId.startsWith('group:')) {
          if (item.kind !== 'choice' || choice !== null)
            throw new StructureProjectionError(`Unsupported model group ${item.kind}${choice !== null ? ' within a choice' : ''}`, id)
          choices += 1
          members(item.children, choices)
          continue
        }
        if (item.kind !== 'assembly' && item.kind !== 'field')
          throw new StructureProjectionError(`Unsupported model member ${item.kind}`, id)
        rejectUnsupportedMappings(item, id)
        const target = project(record(item.definitionId))
        const useName = mapping(item, 'use-name')?.value.trim() || target.useName
        const min = Number(item.cardinality.min?.value ?? '0')
        const maxValue = item.cardinality.max?.value ?? '1'
        const max = maxValue === 'unbounded' ? Number.POSITIVE_INFINITY : Number(maxValue)
        if (!Number.isInteger(min) || !(Number.isInteger(max) || max === Number.POSITIVE_INFINITY))
          throw new StructureProjectionError(`Invalid cardinality for ${useName}`, id)
        const groupAs = mapping(item, 'group-as')
        let jsonKey = useName
        if (max > 1) {
          if (!groupAs) throw new StructureProjectionError(`Repeated ${useName} lacks group-as`, id)
          const inJson = groupAs.attributes['in-json']?.value
          if (inJson !== 'ARRAY')
            throw new StructureProjectionError(`Unsupported in-json=${inJson ?? '(absent)'} for ${useName}`, id)
          jsonKey = groupAs.attributes.name.value
        } else if (groupAs) throw new StructureProjectionError(`group-as on single-occurrence ${useName}`, id)
        descriptor.model.push({
          kind: target.kind,
          name: useName,
          jsonKey,
          min,
          max,
          choice,
          formalName: formalName(item) ?? target.formalName,
          definition: target,
        })
      }
    }
    if (definition.modelGroupId) {
      const group = record(definition.modelGroupId)
      if (group.kind !== 'model') throw new StructureProjectionError(`Unexpected model root ${group.kind}`, id)
      members(group.children, null)
    }
    const keys = [...descriptor.flags.map((flag) => flag.name), ...descriptor.model.map((entry) => entry.jsonKey)]
    if (new Set(keys).size !== keys.length) throw new StructureProjectionError('Duplicate JSON member name', id)
    descriptor.constraintIds = definition.constraintIds
    return descriptor
  }

  if (metadata.rootDefinitionIds.length !== 1)
    throw new StructureProjectionError('Exactly one root definition is required', metadata.model)
  const root = project(record(metadata.rootDefinitionIds[0]))
  if (root.kind !== 'assembly' || !root.rootName)
    throw new StructureProjectionError('Root definition must be an assembly with a root name', root.id)
  const { anchors, references } = projectIndexes(definitions, record)
  for (const definition of definitions) delete definition.constraintIds
  return { tag: metadata.tag, model: metadata.model, root, definitions, anchors, references }
}

/**
 * Select descriptors reached by a parsed, predicate-free target path from a context assembly.
 * @param {object} context - Context descriptor.
 * @param {{descendant: boolean, steps: {names: string[]}[]}} path - Parsed path.
 * @returns {object[]} Selected descriptors in discovery order, deduplicated.
 */
function selectDefinitions(context, path) {
  let current = [context]
  path.steps.forEach((step, index) => {
    const next = []
    const add = (definition) => {
      if (!next.includes(definition)) next.push(definition)
    }
    for (const definition of current) {
      if (index === 0 && path.descendant) {
        const seen = new Set()
        const queue = [definition]
        while (queue.length) {
          for (const entry of queue.shift().model ?? []) {
            if (step.names.includes(entry.name)) add(entry.definition)
            if (!seen.has(entry.definition)) {
              seen.add(entry.definition)
              queue.push(entry.definition)
            }
          }
        }
      } else for (const entry of definition.model ?? []) if (step.names.includes(entry.name)) add(entry.definition)
    }
    current = next
  })
  return current
}

/**
 * Interpret unconditional `index` and `index-has-key` constraints with a single unpatterned key field.
 * Index members become identifier anchors (definition + key flag); index-has-key members become references.
 * Nested, predicated or patterned constraints are declined rather than evaluated.
 * @param {object[]} definitions - Projected descriptors that still carry `constraintIds`.
 * @param {(id: string) => object} record - Graph record lookup.
 * @returns {{anchors: object[], references: object[]}} Anchor and reference declarations.
 */
function projectIndexes(definitions, record) {
  const anchors = []
  const references = []
  for (const definition of definitions) {
    for (const constraintId of definition.constraintIds ?? []) {
      const constraint = record(constraintId)
      if ((constraint.kind !== 'index' && constraint.kind !== 'index-has-key') || constraint.parentConstraintId) continue
      const target = constraint.expressions.find((expression) => expression.name === 'target')?.fact.value
      const keys = constraint.members.filter((member) => member.kind === 'key-field')
      const path = target === undefined ? null : parseTargetPath(target)
      if (!path || path.steps.some((step) => step.predicate) || keys.length !== 1 || keys[0].attributes.pattern) continue
      const keyTarget = keys[0].attributes.target.value.trim()
      const key =
        keyTarget === '.'
          ? { value: true }
          : /^@[A-Za-z_][A-Za-z0-9_.-]*$/u.test(keyTarget)
            ? { flag: keyTarget.slice(1) }
            : /^[A-Za-z_][A-Za-z0-9_.-]*$/u.test(keyTarget)
              ? { field: keyTarget }
              : null
      if (!key) continue
      const index = constraint.attributes.name?.value
      const selected = path.steps.length ? selectDefinitions(definition, path) : [definition]
      if (!selected.length)
        throw new StructureProjectionError(`Constraint target ${target} selects no definition`, definition.id)
      for (const item of selected) {
        if (constraint.kind === 'index') {
          if (!key.flag || !item.flags?.some((flag) => flag.name === key.flag))
            throw new StructureProjectionError(`Index key ${keyTarget} is not a flag of ${item.id}`, definition.id)
          const existing = anchors.find((anchor) => anchor.definition === item)
          if (existing && existing.flag !== key.flag)
            throw new StructureProjectionError(`Conflicting anchor flags for ${item.id}`, definition.id)
          if (!existing) anchors.push({ definition: item, flag: key.flag, indexes: [index] })
          else if (!existing.indexes.includes(index)) existing.indexes.push(index)
        } else if (
          !references.some(
            (reference) =>
              reference.definition === item &&
              reference.index === index &&
              reference.flag === key.flag &&
              reference.field === key.field &&
              reference.value === key.value,
          )
        )
          references.push({ definition: item, ...key, index })
      }
    }
  }
  return { anchors, references }
}

/**
 * Serialize a projected structure into deterministic plain JSON, replacing object links with readable ids.
 * @param {{tag: string, model: string, root: object, definitions: object[], anchors: object[], references: object[]}} structure - Projected structure.
 * @returns {object} JSON-compatible descriptor inventory.
 */
export function describeStructure(structure) {
  const compare = (left, right) => (left < right ? -1 : left > right ? 1 : 0)
  return {
    tag: structure.tag,
    model: structure.model,
    root: structure.root.id,
    definitions: [...structure.definitions]
      .sort((left, right) => compare(left.id, right.id))
      .map(({ graphId, ...definition }) => ({
        ...definition,
        ...(definition.flags && {
          flags: definition.flags.map((flag) => ({ ...flag, definition: flag.definition.id })),
        }),
        ...(definition.model && {
          model: definition.model.map((entry) => ({
            ...entry,
            max: entry.max === Number.POSITIVE_INFINITY ? 'unbounded' : entry.max,
            definition: entry.definition.id,
          })),
        }),
      })),
    anchors: structure.anchors.map((anchor) => ({ ...anchor, definition: anchor.definition.id })),
    references: structure.references.map((reference) => ({ ...reference, definition: reference.definition.id })),
  }
}
