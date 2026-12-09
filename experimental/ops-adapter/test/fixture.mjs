/* eslint-disable @typescript-eslint/explicit-function-return-type -- Executable fixtures declare return contracts through JSDoc. */
/** @file Defines explicit synthetic formal facts for standalone transport tests, without claiming canonical OSCAL validity. */
import { createHash } from 'node:crypto'

/**
 * Identify exact synthetic snapshot bytes for fixture provenance without asserting their authority.
 * @param {string} text - Fixture text.
 * @returns {string} Lowercase SHA-256 identity.
 */
function digest(text) {
  return createHash('sha256').update(text).digest('hex')
}

/**
 * Build a self-contained trusted-test snapshot with two equal-valued, distinct original scalar occurrences.
 * @returns {import('../types/index.js').CompositionRequest} Versioned composition fixture.
 */
export function compositionFixture() {
  const document = { catalog: { first: 'Same value', second: 'Same value' } }
  const fields = ['first', 'second'].map((jsonName) => ({
    fieldId: `field-${jsonName}`,
    path: `/catalog/${jsonName}`,
    parentPath: '/catalog',
    jsonName,
    xmlName: jsonName,
    instancePath: `/catalog/${jsonName}`,
    nodeKind: 'element',
    containerKind: 'scalar',
    title: jsonName,
    label: jsonName,
    display: 'field',
    visibility: 'visible'
  }))
  const jsonText = JSON.stringify(document)
  const manifest = '<explicit-test-manifest/>'
  const policy = '<explicit-test-policy/>'
  return {
    version: '1',
    title: 'Standalone composition',
    publication: {
      version: '1',
      selector: { releaseTag: 'v1.2.1', schemaName: 'oscal_catalog_schema' },
      profile: { id: 'fixture:explicit-catalog', labelPresentation: 'full' },
      documentType: 'catalog',
      source: { document, jsonText, sha256: digest(jsonText), inputSha256: digest(jsonText) },
      schemaManifest: {
        xmlText: manifest,
        sha256: digest(manifest),
        rootJsonKey: 'catalog',
        rootElementName: 'catalog',
        fields
      },
      policy: {
        layer: 'lossless',
        xmlText: policy,
        sha256: digest(policy),
        description: {
          fields,
          basePolicy: fields,
          recommendedPolicy: fields,
          effectivePolicy: fields
        }
      },
      report: null,
      occurrences: fields.map(({ fieldId, path }) => ({
        pointer: path,
        bindingId: path,
        fieldId,
        schemaPath: path,
        ancestorFieldIds: [],
        kind: 'scalar'
      })),
      intermediateXml: null
    }
  }
}
