/** @file Validates parsed OSCAL JSON against the original NIST JSON Schema shipped by the pinned metadata package. */
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import Ajv from 'ajv'
import addFormats from 'ajv-formats'

/**
 * Load a model's JSON Schema from the pinned package and confirm its bytes match the package's own provenance digest.
 * @param {string} specifier - Package export of the schema, e.g. `oscal-metaschema-typescript-v1.2.3/v1.2.3/catalog.schema.json`.
 * @param {{sha256: string, schemaId: string}} provenance - Schema identity recorded in the model metadata.
 * @returns {Promise<object>} Parsed, digest-verified schema.
 */
export async function loadSchema(specifier, provenance) {
  const bytes = await readFile(fileURLToPath(import.meta.resolve(specifier)))
  const digest = createHash('sha256').update(bytes).digest('hex')
  if (digest !== provenance.sha256)
    throw new Error(`Schema digest ${digest} does not match package provenance ${provenance.sha256}: ${specifier}`)
  const schema = JSON.parse(bytes.toString('utf8'))
  if (schema.$id !== provenance.schemaId)
    throw new Error(`Schema id ${schema.$id} does not match package provenance ${provenance.schemaId}: ${specifier}`)
  return schema
}

/**
 * Compile a reusable validator for one exact schema.
 * Formats used by OSCAL (`date-time`, `email`, `uri`, `uri-reference`) are asserted; Unicode property patterns use `u` regular expressions.
 * `contentEncoding` is a draft-07 annotation known to Ajv; base64 values are asserted only by the schema's own pattern.
 * @param {object} schema - Digest-verified JSON Schema (draft-07).
 * @returns {(value: unknown) => {pointer: string, keyword: string, message: string, params: object}[]} Validator returning every error found.
 */
export function compileValidator(schema) {
  const ajv = new Ajv({ allErrors: true, strict: true, strictTypes: false, unicodeRegExp: true, validateFormats: true })
  addFormats(ajv, ['date-time', 'email', 'uri', 'uri-reference'])
  const validate = ajv.compile(schema)
  return (value) => {
    if (validate(value)) return []
    return validate.errors.map((error) => ({
      pointer: error.instancePath,
      keyword: error.keyword,
      message: error.message ?? error.keyword,
      params: error.params,
    }))
  }
}
