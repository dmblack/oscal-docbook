/* eslint-disable @typescript-eslint/explicit-function-return-type -- Portable JavaScript declares return contracts through JSDoc and public types. */
/** @file Exposes application-independent composition and a separately versioned JSON request/result envelope. */
import { MAX_PRINTED_PARAGRAPH_CHARACTERS, prepareOscalDocBook } from './compose.mjs'

/** Prepare exact source from explicit trusted assets, without discovering an application or publishing engine. */
export { prepareOscalPublication } from './prepare.mjs'
/** Share formal occurrence traversal with conversion reconciliation, preserving one transition implementation. */
export { inventorySourceOccurrences } from './source-inventory.mjs'

/** Identifies the adapter implementation independently of OSCALOps application releases. */
export const ADAPTER_VERSION = '0.1.4'
/** Identifies declared generic policy mapping, including conservative ordered structural fallbacks. */
export const COMPOSITION_PROFILE = 'oscalops:docbook-generic-policy:1'
/** Keeps the existing synchronous callable interface available to existing application consumers. */
export { prepareOscalDocBook }
/** Longest single printed paragraph composition accepts; longer values are refused before layout. */
export { MAX_PRINTED_PARAGRAPH_CHARACTERS }

/**
 * Compose a trusted prepared snapshot using the version-one language-neutral interface.
 * The existing serializer verifies occurrence ownership; it does not authenticate schema/policy authority or validate OSCAL.
 * @param {import('../types/index.js').CompositionRequest} request - Explicit contract version, prepared snapshot and title.
 * @returns {import('../types/index.js').CompositionResult} Deterministic DocBook, bindings, accounting and component hints.
 */
export function composeDocBook(request) {
  if (
    !request ||
    typeof request !== 'object' ||
    Array.isArray(request) ||
    request.version !== '1' ||
    Object.keys(request).some((key) => !['version', 'publication', 'title'].includes(key))
  )
    throw new Error('Composition request requires version 1, publication and title only.')
  return {
    version: '1',
    adapterVersion: ADAPTER_VERSION,
    compositionProfile: COMPOSITION_PROFILE,
    ...prepareOscalDocBook({ publication: request.publication, title: request.title })
  }
}
