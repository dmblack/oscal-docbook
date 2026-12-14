/** @file Verifies the metadata projection against the independently pinned NIST JSON Schema and its explicit failure behavior. */
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { metadata } from 'oscal-metaschema-typescript-v1.2.3/v1.2.3/catalog'
import { describeStructure, parseTargetPath, projectStructure, StructureProjectionError } from '../src/structure.mjs'

/** Resolve vendored inputs relative to this test, independently of the caller's working directory. */
const ROOT = new URL('../', import.meta.url)

/** JSON Schema datatype definition expected for each Metaschema datatype. */
const DATATYPE_SCHEMAS = {
  base64: 'Base64Datatype',
  'date-time-with-timezone': 'DateTimeWithTimezoneDatatype',
  'email-address': 'EmailAddressDatatype',
  'markup-line': 'MarkupLineDatatype',
  'markup-multiline': 'MarkupMultilineDatatype',
  string: 'StringDatatype',
  token: 'TokenDatatype',
  uri: 'URIDatatype',
  'uri-reference': 'URIReferenceDatatype',
  uuid: 'UUIDDatatype',
}

/** @returns {Promise<object>} The NIST catalog JSON Schema locked by this repository's own source lock. */
async function nistSchema() {
  return JSON.parse(await readFile(new URL('vendor/oscal/v1.2.3/oscal_catalog_schema.json', ROOT), 'utf8'))
}

/**
 * Follow local `$ref` links until reaching an inline schema.
 * @param {object} schema - Whole schema document.
 * @param {object} node - Schema node.
 * @returns {object} Dereferenced node.
 */
function deref(schema, node) {
  let current = node
  while (current.$ref && !current.properties && !current.type) current = schema.definitions[current.$ref.replace('#/definitions/', '')]
  return current
}

/**
 * Find the datatype definition a scalar schema reaches, through `$ref` chains and allOf/anyOf enumerations.
 * @param {object} schema - Whole schema document.
 * @param {object} node - Property schema.
 * @returns {string | undefined} Datatype definition name.
 */
function datatypeOf(schema, node) {
  for (const ref of [node.$ref, ...(node.allOf ?? []).map((item) => item.$ref), ...(node.anyOf ?? []).map((item) => item.$ref)]) {
    if (!ref) continue
    const name = ref.replace('#/definitions/', '')
    if (name.endsWith('Datatype')) return name
    const found = datatypeOf(schema, schema.definitions[name])
    if (found) return found
  }
  return undefined
}

/**
 * First `title` along a `$ref` chain, which is how the schema names global and inline definitions.
 * @param {object} schema - Whole schema document.
 * @param {object} node - Schema node.
 * @returns {string | undefined} Formal name.
 */
function titleOf(schema, node) {
  for (let current = node; current; current = current.$ref ? schema.definitions[current.$ref.replace('#/definitions/', '')] : null)
    if (current.title) return current.title
  return undefined
}

/**
 * Object branches of an assembly or flagged-field schema; choices appear as anyOf alternatives.
 * @param {object} node - Dereferenced object schema.
 * @returns {object[]} Branches carrying `properties`.
 */
function branches(node) {
  if (node.properties) return [node]
  return [...(node.anyOf ?? []), ...(node.oneOf ?? []), ...(node.allOf ?? [])].filter((branch) => branch.properties)
}

test('projects the same JSON shape, datatypes and formal names as the pinned NIST JSON Schema', async () => {
  const schema = await nistSchema()
  const structure = projectStructure(metadata)
  const checked = new Set()
  const requiredDivergences = new Set()

  /**
   * Compare a scalar or flagged field schema with its descriptor.
   * @param {object} field - Field descriptor.
   * @param {object} node - Property or array item schema.
   * @param {string} context - Assertion context.
   * @returns {void}
   */
  const compareField = (field, node, context) => {
    if (!field.flags.length) {
      assert.equal(datatypeOf(schema, node), DATATYPE_SCHEMAS[field.datatype], `${context} datatype`)
      return
    }
    const object = deref(schema, node)
    const [branch] = branches(object)
    assert.deepEqual(Object.keys(branch.properties).sort(), [...field.flags.map((flag) => flag.name), field.jsonValueKey].sort(), `${context} members`)
    assert.equal(datatypeOf(schema, branch.properties[field.jsonValueKey]), DATATYPE_SCHEMAS[field.datatype], `${context} value datatype`)
    for (const flag of field.flags) compareFlag(flag, branch, context)
  }

  /**
   * Compare one flag with its property schema.
   * @param {object} flag - Flag occurrence descriptor.
   * @param {object} branch - Object branch containing the property.
   * @param {string} context - Assertion context.
   * @returns {void}
   */
  const compareFlag = (flag, branch, context) => {
    const property = branch.properties[flag.name]
    assert.equal(datatypeOf(schema, property), DATATYPE_SCHEMAS[flag.definition.datatype], `${context}@${flag.name} datatype`)
    // NIST's JSON Schema titles flags by definition; Metaschema occurrence overrides are checked separately.
    assert.equal(property.title, flag.definition.formalName, `${context}@${flag.name} formal name`)
    if ((branch.required ?? []).includes(flag.name) !== flag.required) requiredDivergences.add(`${context}@${flag.name}`)
  }

  /**
   * Compare an assembly with its schema, recursing once per descriptor.
   * @param {object} assembly - Assembly descriptor.
   * @param {object} node - Schema node for the assembly.
   * @returns {void}
   */
  const compareAssembly = (assembly, node) => {
    if (checked.has(assembly.id)) return
    checked.add(assembly.id)
    const object = deref(schema, node)
    assert.equal(object.title, assembly.formalName, `${assembly.id} formal name`)
    const alternatives = branches(object)
    assert.ok(alternatives.length, `${assembly.id} has object branches`)
    const union = new Set(alternatives.flatMap((branch) => Object.keys(branch.properties)))
    const expected = [...assembly.flags.map((flag) => flag.name), ...assembly.model.map((entry) => entry.jsonKey)]
    assert.deepEqual([...union].sort(), [...expected].sort(), `${assembly.id} members`)
    for (const branch of alternatives) {
      const required = assembly.model.filter((entry) => entry.min > 0 && entry.choice === null).map((entry) => entry.jsonKey)
      for (const key of required) if (!branch.required?.includes(key)) requiredDivergences.add(`${assembly.id}/${key}`)
      const choiceGroups = new Set(assembly.model.filter((entry) => entry.choice !== null).map((entry) => entry.choice))
      for (const choice of choiceGroups) {
        const present = assembly.model.filter((entry) => entry.choice === choice && entry.jsonKey in branch.properties)
        assert.ok(present.length <= 1, `${assembly.id} choice ${choice} alternatives are exclusive per branch`)
      }
      for (const flag of assembly.flags) if (flag.name in branch.properties) compareFlag(flag, branch, assembly.id)
    }
    for (const entry of assembly.model) {
      const property = alternatives.find((branch) => entry.jsonKey in branch.properties).properties[entry.jsonKey]
      const repeated = entry.max > 1
      assert.equal(property.type === 'array', repeated, `${assembly.id}/${entry.jsonKey} array shape`)
      if (repeated) assert.equal(property.minItems, 1, `${assembly.id}/${entry.jsonKey} minItems`)
      const item = repeated ? property.items : property
      const title = titleOf(schema, item)
      assert.equal(title, entry.formalName, `${assembly.id}/${entry.jsonKey} formal name`)
      if (entry.kind === 'assembly') compareAssembly(entry.definition, item)
      else compareField(entry.definition, item, `${assembly.id}/${entry.jsonKey}`)
    }
  }

  assert.deepEqual(schema.required, [structure.root.rootName])
  compareAssembly(structure.root, schema.properties[structure.root.rootName])
  assert.equal(checked.size, structure.definitions.filter((definition) => definition.kind === 'assembly').length)
  // NIST's generated schema omits `required` from the anyOf branches of assemblies with a choice. Metaschema
  // still requires these flags, so the mapping must tolerate their absence in schema-valid input.
  assert.deepEqual([...requiredDivergences].sort(), [
    'oscal-control-common:assembly:parameter@id',
    'oscal-metadata:assembly:metadata/assembly:party@type',
    'oscal-metadata:assembly:metadata/assembly:party@uuid',
  ])
})

test('keeps Metaschema occurrence formal-name overrides that the generated JSON Schema does not carry', () => {
  const structure = projectStructure(metadata)
  const link = structure.definitions.find((definition) => definition.id === 'oscal-metadata:assembly:link')
  const mediaType = link.flags.find((flag) => flag.name === 'media-type')
  assert.equal(mediaType.formalName, 'Link Media Type')
  assert.equal(mediaType.definition.formalName, 'Media Type')
})

test('derives identifier anchors and references from unconditional index constraints', () => {
  const described = describeStructure(projectStructure(metadata))
  assert.deepEqual(
    described.anchors.map((anchor) => `${anchor.definition}@${anchor.flag}`).sort(),
    [
      'oscal-catalog:assembly:control@id',
      'oscal-catalog:assembly:group@id',
      'oscal-control-common:assembly:parameter@id',
      'oscal-control-common:assembly:part@id',
      'oscal-metadata:assembly:back-matter/assembly:resource@uuid',
      'oscal-metadata:assembly:metadata/assembly:location@uuid',
      'oscal-metadata:assembly:metadata/assembly:party@uuid',
      'oscal-metadata:assembly:metadata/assembly:role@id',
      'oscal-metadata:assembly:property@uuid',
    ],
  )
  assert.deepEqual(
    described.references.map((reference) => `${reference.definition}:${reference.flag ?? reference.field ?? '.'}->${reference.index}`).sort(),
    [
      'oscal-metadata:assembly:metadata/assembly:party/field:member-of-organization:.->index-metadata-party-organizations-uuid',
      'oscal-metadata:assembly:responsible-party:party-uuid->index-metadata-party-uuid',
      'oscal-metadata:assembly:responsible-party:role-id->index-metadata-role-id',
      'oscal-metadata:field:location-uuid:.->index-metadata-location-uuid',
      'oscal-metadata:field:party-uuid:.->index-metadata-party-uuid',
    ],
  )
})

test('produces deterministic descriptors with readable identities independent of graph node ids', () => {
  const first = JSON.stringify(describeStructure(projectStructure(metadata)))
  const second = JSON.stringify(describeStructure(projectStructure(metadata)))
  assert.equal(first, second)
  assert.doesNotMatch(first, /"definition:n\d+"|"graphId"/u)
  const described = JSON.parse(first)
  const control = described.definitions.find((definition) => definition.id === 'oscal-catalog:assembly:control')
  assert.deepEqual(control.model.map((entry) => entry.jsonKey), ['title', 'params', 'props', 'links', 'parts', 'controls'])
  const group = described.definitions.find((definition) => definition.id === 'oscal-catalog:assembly:group')
  assert.deepEqual(group.model.filter((entry) => entry.choice !== null).map((entry) => entry.jsonKey), ['groups', 'controls'])
})

/**
 * Clone model metadata so a test can introduce one unsupported construct.
 * @param {(graph: object) => void} mutate - Mutation applied to the cloned graph.
 * @returns {object} Mutated metadata.
 */
function mutated(mutate) {
  const graph = structuredClone(metadata.graph)
  mutate(graph)
  return { ...metadata, graph }
}

/**
 * Locate the occurrence of a named member in the catalog root model.
 * @param {object} graph - Release graph.
 * @param {string} groupAs - JSON member name.
 * @returns {object} Occurrence record.
 */
function catalogMember(graph, groupAs) {
  return graph.occurrences.find(
    (occurrence) =>
      occurrence.ownerDefinitionId === metadata.rootDefinitionIds[0] &&
      occurrence.mappings.some((mapping) => mapping.kind === 'group-as' && mapping.attributes.name.value === groupAs),
  )
}

test('fails explicitly on JSON-shaping constructs it does not interpret', () => {
  const cases = [
    ['in-json', (graph) => (catalogMember(graph, 'controls').mappings[0].attributes['in-json'].value = 'SINGLETON_OR_ARRAY'), /Unsupported in-json=SINGLETON_OR_ARRAY/u],
    ['json-key', (graph) => catalogMember(graph, 'groups').mappings.push({ kind: 'json-key', value: '', attributes: {} }), /Unsupported json-key/u],
    ['datatype', (graph) => {
        for (const definition of graph.definitions) if (definition.name === 'class' && definition.kind === 'flag') definition.datatype = { value: 'integer' }
      }, /Unsupported datatype integer/u],
    ['collapsible', (graph) => (graph.definitions.find((definition) => definition.name === 'remarks').attributes.collapsible = { value: 'yes' }), /Unsupported collapsible/u],
    [
      'group kind',
      (graph) => {
        const root = graph.definitions.find((definition) => definition.id === metadata.rootDefinitionIds[0])
        graph.modelGroups.find((group) => group.id === root.modelGroupId).children.push('group:any')
        graph.modelGroups.push({ id: 'group:any', kind: 'any', children: [] })
      },
      /Unsupported model group any/u,
    ],
    ['dangling', (graph) => (catalogMember(graph, 'params').definitionId = 'definition:missing'), /Dangling metadata reference/u],
  ]
  for (const [name, mutate, pattern] of cases)
    assert.throws(() => projectStructure(mutated(mutate)), (error) => error instanceof StructureProjectionError && pattern.test(error.message), name)
})

test('parses only the restricted constraint target grammar and reports predicates', () => {
  assert.deepEqual(parseTargetPath('//(control|group|part)'), { descendant: true, steps: [{ names: ['control', 'group', 'part'], predicate: false }] })
  assert.deepEqual(parseTargetPath('.//prop'), { descendant: true, steps: [{ names: ['prop'], predicate: false }] })
  assert.deepEqual(parseTargetPath("party[@type='organization']"), { descendant: false, steps: [{ names: ['party'], predicate: true }] })
  assert.deepEqual(parseTargetPath('.'), { descendant: false, steps: [] })
  assert.equal(parseTargetPath('count(part) > 1'), null)
})
