#!/usr/bin/env node
/** @file Generates one immutable upstream source bundle and records the exact generator/toolchain inputs. */
import {
  mkdir,
  mkdtemp,
  readFile,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import {
  buildModelResources,
  canonicalJson,
  sha256,
} from '../src/model-resources.mjs'

/** Resolve maintained inputs against this project, independently of the caller's working directory. */
const ROOT = fileURLToPath(new URL('../', import.meta.url))

/**
 * Write a complete generation into a new directory; an existing artifact directory is never replaced.
 * @param {{root?: string, output: string, lockPath?: string}} options - Explicit source root, new output directory and source lock.
 * @returns {Promise<object>} Timestamp-free receipt binding source definitions, generator, dependencies and output.
 */
export async function generateResources({
  root = ROOT,
  output,
  lockPath = 'sources.lock.json',
}) {
  const generated = await buildModelResources({ root, lockPath })
  const bundle = canonicalJson(generated.bundle)
  const generator = []
  for (const path of [
    'src/model-resources.mjs',
    'scripts/generate-resources.mjs',
  ])
    generator.push({ path, sha256: sha256(await readFile(join(ROOT, path))) })
  const receipt = {
    version: '1',
    sourceLockSha256: generated.lockSha256,
    toolchain: {
      nodeVersion: process.version,
      packageLockSha256: sha256(
        await readFile(join(ROOT, 'package-lock.json')),
      ),
      generator,
    },
    artifacts: [
      {
        path: 'model.json',
        sizeBytes: Buffer.byteLength(bundle),
        sha256: sha256(bundle),
      },
    ],
  }
  const destination = resolve(output)
  await mkdir(dirname(destination), { recursive: true })
  const stage = await mkdtemp(
    join(dirname(destination), '.oscal-docbook-generation-'),
  )
  try {
    await writeFile(join(stage, 'model.json'), bundle)
    await writeFile(join(stage, 'receipt.json'), canonicalJson(receipt))
    await rename(stage, destination)
  } finally {
    await rm(stage, { recursive: true, force: true })
  }
  return receipt
}

/**
 * Generate from the checked-in source lock using an explicit, new output location.
 * @returns {Promise<void>} Emit one receipt on success and no source acquisition or implicit application state.
 */
async function main() {
  const { values } = parseArgs({
    options: { output: { type: 'string' }, lock: { type: 'string' } },
  })
  const receipt = await generateResources({
    output: values.output
      ? resolve(values.output)
      : join(ROOT, 'generated', 'catalog-v1.2.3'),
    lockPath: values.lock ?? 'sources.lock.json',
  })
  process.stdout.write(canonicalJson(receipt))
}

/** Importing the generator has no filesystem mutations; only an explicit executable invocation generates artifacts. */
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  main().catch((error) => {
    process.stderr.write(`${error.message}\n`)
    process.exitCode = 1
  })
