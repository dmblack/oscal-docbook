/** @file Type-checks the independent public interface without importing application types or compiling its backend. */
import {
  ADAPTER_VERSION,
  COMPOSITION_PROFILE,
  composeDocBook,
  prepareOscalPublication,
  prepareOscalDocBook,
  type CompositionRequest,
  type CompositionResult,
  type PreparedOscalPublication
} from '@oscalops/oscal-docbook'

/** A separately trusted preparation service supplies this value; the library does not discover source assets. */
declare const publication: PreparedOscalPublication
/** A consumer supplies the versioned language-neutral request explicitly. */
const request: CompositionRequest = { version: '1', publication, title: 'Portable consumer' }
/** Both public operations expose source-owned DocBook without importing Sheetfed. */
const result: CompositionResult = composeDocBook(request)
const prepared = prepareOscalDocBook({ publication, title: request.title })
/** Exported versions retain literal identity, independently of envelope versions. */
const implementation: '0.1.4' = ADAPTER_VERSION
const profile: 'oscalops:docbook-generic-policy:1' = COMPOSITION_PROFILE
/** Public results retain the declared ordinary XML and original source pointer types. */
const document: string = result.document
const pointer: string | undefined = prepared.sourceMap[0]?.bindingId
void [implementation, profile, document, pointer]
/** Explicit formal facts prepare raw source without any application types or renderer asset discovery. */
const preparation = prepareOscalPublication(
  {
    sourceText: publication.source.jsonText,
    assets: {
      selector: publication.selector,
      profile: publication.profile,
      documentType: publication.documentType,
      schemaManifest: publication.schemaManifest,
      policy: publication.policy,
      report: publication.report
    }
  },
  {
    /** A separately trusted converter capability supplies formal markup when needed. */
    convertMarkup: async () => publication.intermediateXml ?? ''
  }
)
void preparation
/** A successor transport version requires an explicit contract update. */
// @ts-expect-error Version two has not been defined by this interface.
composeDocBook({ ...request, version: '2' })
