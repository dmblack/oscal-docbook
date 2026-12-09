/* eslint-disable @typescript-eslint/explicit-function-return-type -- Portable JavaScript declares contracts through JSDoc. */
/** @file Inventories exact source occurrences through supplied formal transitions without application or renderer discovery. */

/** @param {unknown} value - Candidate JSON scalar. @returns {boolean} Existing populated-value semantics. */
function populated(value) {
  return (
    (typeof value === 'string' && value.length > 0) ||
    (typeof value === 'number' && Number.isFinite(value)) ||
    typeof value === 'boolean'
  )
}

/** @param {string} value - Original property name. @returns {string} Exact RFC 6901 pointer segment. */
function pointerSegment(value) {
  return value.replace(/~/gu, '~0').replace(/\//gu, '~1')
}

/** @param {unknown} value - Candidate source branch. @returns {boolean} Whether the branch is a JSON object. */
function object(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/**
 * Enumerate populated scalars in an unmapped branch for diagnostics, without inventing formal fields.
 * @param {unknown} value - Unmapped source branch.
 * @param {string} pointer - Original instance pointer.
 * @returns {string[]} Populated scalar pointers in source order.
 */
function unmappedScalars(value, pointer) {
  if (populated(value)) return [pointer]
  if (Array.isArray(value))
    return value.flatMap((entry, index) => unmappedScalars(entry, `${pointer}/${index}`))
  if (object(value))
    return Object.entries(value).flatMap(([key, entry]) =>
      unmappedScalars(entry, `${pointer}/${pointerSegment(key)}`)
    )
  return []
}

/**
 * Follow exact parent, field and recursion edges using the shared rendering/preparation inventory semantics.
 * Trusted providers own formal-fact verification; this traversal detects ambiguous transitions and unmapped populated data.
 * @template {import('../types/index.js').FieldDescriptor} T
 * @param {unknown} document - Authoritative parsed source.
 * @param {{rootJsonKey: string, fields: readonly T[]}} manifest - Explicit formal root and field descriptors.
 * @param {(field: T, occurrence: import('../types/index.js').SourceOccurrence, value: unknown) => void} [observe] - Optional reconciliation/accounting observer.
 * @returns {{occurrences: import('../types/index.js').SourceOccurrence[], unmappedPointers: string[]}} Ordered inventory and exact unmapped pointers.
 */
export function inventorySourceOccurrences(document, manifest, observe) {
  const childrenByParent = new Map()
  for (const field of manifest.fields) {
    const parent = field.parentPath ?? ''
    const children = childrenByParent.get(parent) ?? new Map()
    if (children.has(field.jsonName))
      throw new Error(
        `Source reconciliation manifest is ambiguous at parent=${parent || '(document)'} json-name=${field.jsonName}.`
      )
    children.set(field.jsonName, field)
    childrenByParent.set(parent, children)
  }
  const occurrences = []
  const unmapped = new Set()

  /** @param {unknown} value - Unmapped branch. @param {string} pointer - Source pointer. @returns {void} Retains diagnostics only. */
  function rejectBranch(value, pointer) {
    for (const entry of unmappedScalars(value, pointer)) unmapped.add(entry)
  }

  /**
   * Record original ownership without deriving identity from value equality.
   * @param {T} field - Exact formal descriptor.
   * @param {string} pointer - Original source pointer.
   * @param {string[]} ancestors - Formal containing field identities.
   * @param {import('../types/index.js').SourceOccurrence['kind']} kind - Source occurrence kind.
   * @param {unknown} value - Original branch or scalar.
   * @returns {void} Appends one occurrence and notifies the optional observer.
   */
  function record(field, pointer, ancestors, kind, value) {
    const occurrence = {
      pointer,
      bindingId: pointer,
      fieldId: field.fieldId,
      schemaPath: field.path,
      ancestorFieldIds: [...ancestors],
      kind
    }
    occurrences.push(occurrence)
    observe?.(field, occurrence, value)
  }

  /**
   * Walk one source object through exact generated edges, including repeated recursive assemblies.
   * @param {object} source - Original object instance.
   * @param {string} parent - Canonical schema parent path.
   * @param {string} pointer - Original object pointer.
   * @param {string[]} ancestors - Formal containing field identities.
   * @returns {void} Inventories mapped content and retains unmapped scalar diagnostics.
   */
  function walk(source, parent, pointer, ancestors) {
    const children = childrenByParent.get(parent) ?? new Map()
    for (const [key, value] of Object.entries(source))
      if (!children.has(key)) rejectBranch(value, `${pointer}/${pointerSegment(key)}`)
    for (const field of children.values()) {
      if (!Object.hasOwn(source, field.jsonName)) continue
      const value = source[field.jsonName]
      const fieldPointer = `${pointer}/${pointerSegment(field.jsonName)}`
      const childPath = field.recursion?.targetPath ?? field.path
      const childAncestors = [...ancestors, field.fieldId]
      if (field.containerKind === 'scalar') {
        if (populated(value)) record(field, fieldPointer, ancestors, 'scalar', value)
        else if (value !== null && value !== '') rejectBranch(value, fieldPointer)
      } else if (field.containerKind === 'object' && object(value)) {
        record(field, fieldPointer, ancestors, 'object', value)
        walk(value, childPath, fieldPointer, childAncestors)
      } else if (field.containerKind === 'array' && Array.isArray(value)) {
        if (value.length === 0) record(field, fieldPointer, ancestors, 'empty-array', value)
        value.forEach((item, index) => {
          const itemPointer = `${fieldPointer}/${index}`
          if (field.itemKind === 'scalar' && populated(item))
            record(field, itemPointer, ancestors, 'scalar', item)
          else if (field.itemKind === 'object' && object(item)) {
            record(field, itemPointer, ancestors, 'array-item', item)
            walk(item, childPath, itemPointer, childAncestors)
          } else rejectBranch(item, itemPointer)
        })
      } else rejectBranch(value, fieldPointer)
    }
  }

  if (!object(document)) return { occurrences, unmappedPointers: unmappedScalars(document, '') }
  const wrappers = childrenByParent.get('') ?? new Map()
  const formalKeys = new Set([...wrappers.keys(), manifest.rootJsonKey])
  for (const [key, value] of Object.entries(document))
    if (!formalKeys.has(key)) rejectBranch(value, `/${pointerSegment(key)}`)
  for (const field of wrappers.values()) {
    if (!Object.hasOwn(document, field.jsonName)) continue
    const value = document[field.jsonName]
    const pointer = `/${pointerSegment(field.jsonName)}`
    if (field.containerKind === 'scalar' && populated(value))
      record(field, pointer, [], 'scalar', value)
    else rejectBranch(value, pointer)
  }
  const root = document[manifest.rootJsonKey]
  const rootPointer = `/${pointerSegment(manifest.rootJsonKey)}`
  if (object(root)) walk(root, rootPointer, rootPointer, [])
  else rejectBranch(root, rootPointer)
  return { occurrences, unmappedPointers: [...unmapped] }
}
