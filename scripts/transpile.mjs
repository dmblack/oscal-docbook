#!/usr/bin/env node
/**
 * @file Transpiles one OSCAL JSON document to DocBook 5.0 with the pinned oscal-metaschema-docbook mapping.
 *
 * Usage: node scripts/transpile.mjs <input.json> <output.xml> <output.map.json>
 *
 * The model comes from the document's root object. The mapping must have been generated from the same
 * oscal-metaschema-typescript package that oscal-docbook pins; the input is validated against that package's NIST JSON
 * Schema. Open clashes applied provisionally, undecided name fields and unresolved references are listed on standard
 * error and in the map. A document that reaches an open clash without a provisional treatment is refused.
 */
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { transpile } from '../src/transpile.mjs'
import { compileValidator, loadSchema } from '../src/validation.mjs'

/** The OSCAL release this library transpiles. */
const RELEASE = 'v1.2.3'
/** The metadata package oscal-docbook pins for that release. */
const PACKAGE = 'oscal-metaschema-typescript-v1.2.3'
/** The models the mapping package provides for that release. */
const MODELS = ['component', 'ssp']

const [input, output, mapOutput] = process.argv.slice(2)
if (!input || !output || !mapOutput) {
  console.error('Usage: node scripts/transpile.mjs <input.json> <output.xml> <output.map.json>')
  process.exit(2)
}

/**
 * Read a file a package exports.
 * @param {string} specifier - Package export.
 * @returns {Promise<string>} Its text.
 */
const readExport = async (specifier) => readFile(fileURLToPath(import.meta.resolve(specifier)), 'utf8')

const source = await readFile(input)
// The package exports no package.json; read it where npm installed it for this checkout.
const installed = JSON.parse(await readFile(new URL(`../node_modules/${PACKAGE}/package.json`, import.meta.url), 'utf8'))
const rootKey = Object.keys(JSON.parse(source.toString('utf8'))).find((key) => key !== '$schema')
let chosen
for (const model of MODELS) {
  const mappingText = await readExport(`oscal-metaschema-docbook/mappings/${RELEASE}/${model}.json`)
  const mapping = JSON.parse(mappingText)
  if (mapping.rootKey === rootKey) chosen = { model, mappingText, mapping }
}
if (!chosen) {
  console.error(`No ${RELEASE} mapping has the root ${rootKey}; supported models: ${MODELS.join(', ')}`)
  process.exit(1)
}
const { oscal } = chosen.mapping.inputs
if (oscal.package !== PACKAGE || oscal.packageVersion !== installed.version)
  throw new Error(`The mapping was generated from ${oscal.package} ${oscal.packageVersion}; oscal-docbook pins ${PACKAGE} ${installed.version}`)
const { metadata } = await import(`${PACKAGE}/${RELEASE}/${chosen.model}`)
const validate = compileValidator(await loadSchema(`${PACKAGE}/${RELEASE}/${chosen.model}.schema.json`, metadata.schema))

const { xml, map } = transpile({ source, mappingText: chosen.mappingText, validate })
await writeFile(output, xml)
await writeFile(mapOutput, `${JSON.stringify(map, null, 2)}\n`)
const counts = {}
for (const how of Object.values(map.accounting)) counts[how] = (counts[how] ?? 0) + 1
console.error(`${input}: ${chosen.model}, ${Object.keys(map.ids).length} IDs; accounted ${Object.entries(counts).map(([how, n]) => `${n} ${how}`).join(', ')}`)
for (const use of map.provisional) console.error(`  provisional ${use.clash} at ${use.pointer}`)
for (const use of map.undecided) console.error(`  undecided ${use.clash} at ${use.pointer}`)
for (const ref of map.unresolved) console.error(`  unresolved ${ref.index} ${ref.value} at ${ref.pointer}`)
