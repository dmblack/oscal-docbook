/* eslint-disable @typescript-eslint/explicit-function-return-type -- Portable JavaScript declares contracts through JSDoc. */
/** @file Prepares source from explicit trusted facts and converter capabilities without checkout, renderer or publisher discovery. */
import { createHash } from 'node:crypto'
import { inventorySourceOccurrences } from './source-inventory.mjs'

/** @param {string} text - Exact UTF-8 text. @returns {string} Lowercase SHA-256 identity. */
function digest(text) {
  return createHash('sha256').update(text).digest('hex')
}

/**
 * Capture a portable source snapshot using already verified, explicitly supplied schema/profile/policy facts.
 * Providers authenticate formal inputs; byte hashes check consistency and do not establish their authority.
 * This operation inventories source completeness and does not perform canonical OSCAL validation.
 * @template {import('../types/index.js').SourcePreparationAssets} Assets
 * @param {import('../types/index.js').SourcePreparationRequest<Assets>} input - Exact JSON source and selected trusted assets.
 * @param {import('../types/index.js').SourcePreparationOptions} [options] - Explicit normalization, markup conversion and cancellation capabilities.
 * @returns {Promise<import('../types/index.js').PreparedOscalPublication & Assets>} Detached version-one snapshot retaining the provider's verified facts.
 */
export async function prepareOscalPublication(input, options = {}) {
  const { signal, normalizeDocument, convertMarkup } = options
  signal?.throwIfAborted()
  if (
    !input ||
    typeof input !== 'object' ||
    Object.keys(input).some((key) => !['sourceText', 'assets'].includes(key)) ||
    typeof input.sourceText !== 'string'
  )
    throw new Error('Publication preparation requires sourceText and explicit trusted assets only.')
  const sourceText = input.sourceText
  let document
  try {
    document = JSON.parse(sourceText)
  } catch {
    throw new Error('Source-based publication requires valid JSON sourceText.')
  }
  // Capture provider data before asynchronous conversion so later caller mutations cannot alter this job.
  const assets = structuredClone(input.assets)
  if (
    !assets?.selector?.releaseTag ||
    !assets.selector.schemaName ||
    !assets.profile?.id ||
    !['full', 'context-collapsed-v1'].includes(assets.profile.labelPresentation) ||
    !assets.documentType ||
    !assets.schemaManifest?.rootJsonKey ||
    !assets.schemaManifest.rootElementName ||
    !Array.isArray(assets.schemaManifest.fields) ||
    !Array.isArray(assets.policy?.description?.fields) ||
    !['lossless', 'recommended', 'user'].includes(assets.policy.layer)
  )
    throw new Error(
      'Publication preparation requires complete trusted schema, profile and policy facts.'
    )
  for (const [name, asset] of [
    ['schema manifest', assets.schemaManifest],
    ['publication policy', assets.policy]
  ])
    if (typeof asset.xmlText !== 'string' || asset.sha256 !== digest(asset.xmlText))
      throw new Error(`Publication preparation ${name} bytes do not match their declared hash.`)
  const normalized = normalizeDocument ? normalizeDocument(document) : document
  if (!normalized || typeof normalized !== 'object' || Array.isArray(normalized))
    throw new Error('Source-based publication requires a JSON document object.')
  const jsonText = `${JSON.stringify(normalized, null, 2)}\n`
  const normalizedDocument = JSON.parse(jsonText)
  const { occurrences, unmappedPointers } = inventorySourceOccurrences(
    normalizedDocument,
    assets.schemaManifest
  )
  if (unmappedPointers.length)
    throw new Error(
      `Publication source has populated values without exact schema-manifest transitions:\n${unmappedPointers.join('\n')}`
    )
  const byField = new Map(assets.schemaManifest.fields.map((field) => [field.fieldId, field]))
  const needsMarkup = occurrences.some(
    (occurrence) =>
      occurrence.kind === 'scalar' &&
      ['markup-line', 'markup-multiline'].includes(
        byField.get(occurrence.fieldId)?.metaschema?.asType
      )
  )
  signal?.throwIfAborted()
  let intermediateXml = null
  if (needsMarkup) {
    if (typeof convertMarkup !== 'function')
      throw new Error('Publication source markup requires an explicit OSCAL XML converter.')
    intermediateXml = await convertMarkup(
      { jsonText, selector: { ...assets.selector }, documentType: assets.documentType },
      signal
    )
    if (typeof intermediateXml !== 'string' || !intermediateXml.trim())
      throw new Error('Publication source markup converter must return non-empty OSCAL XML.')
  }
  signal?.throwIfAborted()
  return {
    version: '1',
    selector: assets.selector,
    profile: assets.profile,
    documentType: assets.documentType,
    source: {
      document: normalizedDocument,
      jsonText,
      sha256: digest(jsonText),
      inputSha256: digest(sourceText)
    },
    schemaManifest: assets.schemaManifest,
    policy: assets.policy,
    report: assets.report ?? null,
    occurrences,
    intermediateXml
  }
}
