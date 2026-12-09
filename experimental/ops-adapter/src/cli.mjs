#!/usr/bin/env node
/* eslint-disable @typescript-eslint/explicit-function-return-type -- Executable JavaScript declares return contracts through JSDoc. */
/** @file Runs trusted-snapshot composition through files or JSON stdin/stdout without importing application or publisher code. */
import { createReadStream, realpathSync } from 'node:fs'
import { link, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { ADAPTER_VERSION, composeDocBook } from './index.mjs'

/** Bounds complete prepared snapshots, including their formal manifest and policy provenance. */
const MAX_INPUT_BYTES = 96 * 1024 * 1024
/** Documents explicit I/O and the prepared-snapshot trust boundary without assuming an OSCALOps installation. */
const HELP = `Usage: oscal-docbook --request <prepared-composition.json|-> [--output <new-result.json|->]

Compose ordinary DocBook from a trusted prepared OSCAL snapshot. The JSON envelope is
{ "version": "1", "publication": <PreparedOscalPublication version 1>, "title": "..." }.
Use - for stdin or stdout; output defaults to stdout. Existing output files are refused.
Source preparation and canonical OSCAL validation are separate responsibilities. This command
does not discover schemas, policies, files, conversion tools or publication dependencies.

  --help       Show this interface and trust boundary.
  --version    Show the adapter implementation version.
`

/**
 * Read one bounded UTF-8 request; cancellation also releases a consumer waiting indefinitely on stdin.
 * @param {string} path - Explicit request path, or - for standard input.
 * @param {AbortSignal} signal - Command cancellation signal.
 * @returns {Promise<unknown>} Parsed request, without interpreting data as code or resource paths.
 */
async function readRequest(path, signal) {
  const input = path === '-' ? process.stdin : createReadStream(resolve(path))
  /** Stop pending input consumption when the operator cancels the operation. */
  const abort = () => input.destroy(signal.reason)
  signal.throwIfAborted()
  signal.addEventListener('abort', abort, { once: true })
  try {
    const chunks = []
    let length = 0
    for await (const chunk of input) {
      length += chunk.length
      if (length > MAX_INPUT_BYTES) throw new Error('Prepared composition input exceeds 96 MiB.')
      chunks.push(chunk)
    }
    signal.throwIfAborted()
    const text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks))
    return JSON.parse(text)
  } finally {
    signal.removeEventListener('abort', abort)
    if (path !== '-') input.destroy()
  }
}

/**
 * Atomically create a new private result file without replacing existing evidence.
 * @param {string} path - Explicit new output file path.
 * @param {string} text - Exact complete JSON result.
 * @param {AbortSignal} signal - Original command cancellation signal.
 * @returns {Promise<void>} Completes one file or removes its private temporary staging directory.
 */
async function writeResult(path, text, signal) {
  const target = resolve(path)
  await mkdir(dirname(target), { recursive: true })
  const staging = await mkdtemp(join(dirname(target), '.oscal-docbook-'))
  try {
    const partial = join(staging, 'result.json')
    await writeFile(partial, text, { mode: 0o600, signal })
    signal.throwIfAborted()
    await link(partial, target)
  } finally {
    await rm(staging, { recursive: true, force: true })
  }
}

/**
 * Execute explicit command options and keep standard output reserved for the requested machine-readable result.
 * @returns {Promise<void>} Publishes a complete composition result or throws an actionable error.
 */
async function main() {
  const { values } = parseArgs({
    options: {
      request: { type: 'string' },
      output: { type: 'string' },
      help: { type: 'boolean' },
      version: { type: 'boolean' }
    }
  })
  if (values.help) return void process.stdout.write(HELP)
  if (values.version) return void process.stdout.write(`${ADAPTER_VERSION}\n`)
  if (!values.request) throw new Error('An explicit --request <file|-> is required. Use --help.')
  const stop = new AbortController()
  for (const event of ['SIGINT', 'SIGTERM'])
    process.once(event, () => stop.abort(new Error('DocBook composition cancelled.')))
  const result = composeDocBook(await readRequest(values.request, stop.signal))
  const text = `${JSON.stringify(result)}\n`
  stop.signal.throwIfAborted()
  if (!values.output || values.output === '-') process.stdout.write(text)
  else await writeResult(values.output, text, stop.signal)
}

/**
 * Recognize direct and npm-symlink execution while keeping imports inert on supported modern Node runtimes.
 * @returns {boolean} Whether Node selected this file as its executable entry point.
 */
function isExecutableEntry() {
  if (typeof import.meta.main === 'boolean') return import.meta.main
  if (!process.argv[1]) return false
  /** Earlier Node 24 releases need canonical entry-path comparison; metadata failure never executes an imported module. */
  try {
    return realpathSync(resolve(process.argv[1])) === fileURLToPath(import.meta.url)
  } catch {
    return false
  }
}

/** Importing the file never starts input consumption, composition, output or signal handlers. */
if (isExecutableEntry()) {
  main().catch((error) => {
    process.stderr.write(
      `${JSON.stringify({ version: '1', error: { code: 'COMPOSITION_FAILED', message: error.message } })}\n`
    )
    process.exitCode = 1
  })
}
