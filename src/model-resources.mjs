/** @file Verifies pinned upstream model sources and builds a deterministic source bundle; DocBook mapping is not implemented here. */
import { createHash } from 'node:crypto'
import { readFile, realpath } from 'node:fs/promises'
import { isAbsolute, posix, relative, resolve, sep } from 'node:path'
import { XMLParser, XMLValidator } from 'fast-xml-parser'

/** Parse formal XML while retaining mixed text and model sequence, without coercing datatype lexemes. */
const parser = new XMLParser({
  preserveOrder: true,
  ignoreAttributes: false,
  attributeNamePrefix: '',
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: false,
  ignoreDeclaration: true,
  ignorePiTags: true,
  processEntities: true,
})

/** @param {string | Uint8Array} value - Exact UTF-8 text or bytes. @returns {string} Lowercase SHA-256. */
export function sha256(value) {
  return createHash('sha256').update(value).digest('hex')
}

/** @param {string} left - First exact string. @param {string} right - Second exact string. @returns {number} Locale-independent code-unit ordering. */
function compare(left, right) {
  return left < right ? -1 : left > right ? 1 : 0
}

/**
 * Canonicalize object keys while preserving array sequence and original scalar values.
 * This applies to resource metadata, not arbitrary authored JSON or a DocBook fidelity claim.
 * @param {unknown} value - JSON-compatible resource metadata.
 * @returns {unknown} Deterministically ordered metadata.
 */
function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize)
  if (value && typeof value === 'object') {
    const result = Object.create(null)
    for (const key of Object.keys(value).sort(compare))
      result[key] = canonicalize(value[key])
    return result
  }
  return value
}

/** @param {unknown} value - Resource data. @returns {string} Stable UTF-8 JSON text with LF termination. */
export function canonicalJson(value) {
  return `${JSON.stringify(canonicalize(value), null, 2)}\n`
}

/**
 * Resolve a declared regular source path inside the project without implicit source discovery.
 * @param {string} root - Project directory.
 * @param {string} path - Locked POSIX-relative path.
 * @returns {Promise<string>} Canonical contained path.
 */
async function sourcePath(root, path) {
  if (
    typeof path !== 'string' ||
    !path ||
    path.includes('\\') ||
    isAbsolute(path) ||
    path.split('/').some((part) => !part || part === '.' || part === '..')
  )
    throw new Error(`Invalid locked source path: ${String(path)}`)
  const canonicalRoot = await realpath(root)
  const selected = await realpath(resolve(canonicalRoot, path))
  const child = relative(canonicalRoot, selected)
  if (
    !child ||
    isAbsolute(child) ||
    child === '..' ||
    child.startsWith(`..${sep}`)
  )
    throw new Error(`Locked source escapes its project: ${path}`)
  return selected
}

/** @param {object} node - Ordered XML node. @returns {string | undefined} Its element name, excluding attributes and text. */
function elementName(node) {
  return Object.keys(node).find((key) => key !== ':@' && key !== '#text')
}

/** @param {object[]} nodes - Ordered mixed content. @returns {string} Exact decoded text without labels or whitespace inference. */
function textContent(nodes) {
  return nodes
    .map((node) =>
      '#text' in node
        ? node['#text']
        : textContent(node[elementName(node)] ?? []),
    )
    .join('')
}

/**
 * Inspect only formal module identity and direct imports; preserve the complete original XML as the generation input.
 * @param {string} xmlText - Hash-verified upstream source text.
 * @param {object} contract - Explicit module namespace and model version.
 * @param {string} path - Source path for diagnostics.
 * @returns {{imports: string[], modelVersion: string, xmlText: string}} Source identity and complete module bytes as text.
 */
function inspectMetaschema(xmlText, contract, path) {
  if (
    /<!DOCTYPE|<!ENTITY/iu.test(xmlText) ||
    XMLValidator.validate(xmlText) !== true
  )
    throw new Error(
      `Metaschema must be well-formed XML without declarations: ${path}`,
    )
  const roots = parser.parse(xmlText).filter((node) => elementName(node))
  if (
    roots.length !== 1 ||
    elementName(roots[0]) !== 'METASCHEMA' ||
    roots[0][':@']?.xmlns !== contract.namespace
  )
    throw new Error(`Unsupported Metaschema root or namespace: ${path}`)
  const children = roots[0].METASCHEMA
  /** Only default-namespace formal identity/import elements are supported by this source-pack inspector. */
  for (const node of children) {
    const name = elementName(node)
    if (!['schema-version', 'import'].includes(name?.split(':').at(-1)))
      continue
    if (
      name.includes(':') ||
      (node[':@']?.xmlns ?? contract.namespace) !== contract.namespace
    )
      throw new Error(
        `Unsupported Metaschema formal-element namespace: ${path}`,
      )
  }
  const versions = children.filter(
    (node) => elementName(node) === 'schema-version',
  )
  const modelVersion =
    versions.length === 1
      ? textContent(versions[0]['schema-version']).trim()
      : ''
  if (modelVersion !== contract.modelVersion)
    throw new Error(`Metaschema model version mismatch: ${path}`)
  const imports = children
    .filter((node) => elementName(node) === 'import')
    .map((node) => node[':@']?.href)
  if (
    imports.some(
      (href) =>
        typeof href !== 'string' || !/^[A-Za-z0-9_.-]+\.xml$/u.test(href),
    )
  )
    throw new Error(
      `Metaschema imports must identify explicit local modules: ${path}`,
    )
  return { modelVersion, imports, xmlText }
}

/**
 * Build a verified source bundle from a complete locked graph of unchanged upstream definitions.
 * This establishes independent source acquisition/generation; it does not yet compile DocBook structure.
 * @param {{root: string, lockPath?: string}} options - Explicit project root and lock location.
 * @returns {Promise<{bundle: object, lockSha256: string}>} Deterministic bundle and exact source-lock identity.
 */
export async function buildModelResources({
  root,
  lockPath = 'sources.lock.json',
}) {
  const lockBytes = await readFile(await sourcePath(root, lockPath))
  const lock = JSON.parse(lockBytes.toString('utf8'))
  if (
    lock.version !== '1' ||
    typeof lock.model !== 'string' ||
    !lock.model ||
    typeof lock.rootJsonKey !== 'string' ||
    !lock.rootJsonKey ||
    !/^v\d+\.\d+\.\d+$/u.test(lock.oscal?.release) ||
    !/^[0-9a-f]{40}$/u.test(lock.oscal?.sourceCommit) ||
    lock.metaschema?.modelVersion !== lock.oscal.release.slice(1) ||
    !/^[0-9a-f]{40}$/u.test(lock.metaschema?.upstreamCompiler?.commit) ||
    !Array.isArray(lock.sources) ||
    !lock.sources.length
  )
    throw new Error('Unsupported or incomplete OSCAL source lock.')
  const inputs = new Map()
  const modules = new Map()
  const canonicalPaths = new Set()
  let schema = null
  for (const source of lock.sources) {
    if (
      !source ||
      !['json-schema', 'metaschema', 'notice'].includes(source.kind) ||
      inputs.has(source.path) ||
      !/^[0-9a-f]{64}$/u.test(source.sha256) ||
      typeof source.url !== 'string' ||
      !source.url.startsWith('https://')
    )
      throw new Error(
        'Source lock contains invalid or duplicate source metadata.',
      )
    const canonicalPath = await sourcePath(root, source.path)
    if (canonicalPaths.has(canonicalPath))
      throw new Error('Source lock contains duplicate canonical source paths.')
    canonicalPaths.add(canonicalPath)
    const bytes = await readFile(canonicalPath)
    if (sha256(bytes) !== source.sha256)
      throw new Error(`Source digest mismatch: ${source.path}`)
    /** Retain a UTF-8 BOM as source text so re-encoding reproduces every original byte. */
    const utf8 = new TextDecoder('utf-8', {
      fatal: true,
      ignoreBOM: true,
    }).decode(bytes)
    inputs.set(source.path, { ...source, sizeBytes: bytes.length })
    if (source.kind === 'json-schema') {
      if (schema)
        throw new Error('Exactly one model JSON schema must be locked.')
      const parsed = JSON.parse(utf8.replace(/^\uFEFF/u, ''))
      if (
        parsed.type !== 'object' ||
        !Object.hasOwn(parsed.properties ?? {}, lock.rootJsonKey) ||
        !String(parsed.$id).includes(`/${lock.metaschema.modelVersion}/`)
      )
        throw new Error(
          'JSON schema model or release identity does not match its source lock.',
        )
      schema = { path: source.path, text: utf8 }
    } else if (source.kind === 'metaschema') {
      modules.set(
        source.path,
        inspectMetaschema(utf8, lock.metaschema, source.path),
      )
    }
  }
  if (!schema || !modules.has(lock.metaschema.root))
    throw new Error(
      'The model JSON schema and root Metaschema must both be locked.',
    )
  const visited = new Set()
  const active = new Set()

  /** @param {string} path - Locked module. @returns {void} Verify complete local import closure without fetching or guessing missing definitions. */
  function visit(path) {
    if (active.has(path)) throw new Error(`Cyclic Metaschema imports: ${path}`)
    if (visited.has(path)) return
    const module = modules.get(path)
    if (!module) throw new Error(`Unlocked Metaschema import: ${path}`)
    active.add(path)
    for (const href of module.imports)
      visit(posix.join(posix.dirname(path), href))
    active.delete(path)
    visited.add(path)
  }
  visit(lock.metaschema.root)
  if (visited.size !== modules.size)
    throw new Error('Source lock contains unreachable Metaschema modules.')
  return {
    lockSha256: sha256(lockBytes),
    bundle: {
      version: '1',
      kind: 'oscal-docbook-upstream-source-bundle',
      status: 'structure-compiler-pending',
      model: lock.model,
      rootJsonKey: lock.rootJsonKey,
      oscal: lock.oscal,
      metaschema: lock.metaschema,
      inputs: [...inputs.values()].sort((left, right) =>
        compare(left.path, right.path),
      ),
      jsonSchema: schema,
      modules: [...modules.entries()]
        .sort(([left], [right]) => compare(left, right))
        .map(([path, module]) => ({ path, ...module })),
    },
  }
}
