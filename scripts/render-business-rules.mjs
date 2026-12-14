#!/usr/bin/env node
/** @file Renders the business rules register (rules/business-rules.json) as docs/business-rules.md, or checks that it is current. */
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** Repository root. */
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
/** Register location. */
export const REGISTER_PATH = path.join(ROOT, 'rules/business-rules.json')
/** Generated document location. */
export const DOCUMENT_PATH = path.join(ROOT, 'docs/business-rules.md')

/** Section headings for rule-ID areas, in the order they appear. */
const AREAS = {
  scope: 'Scope',
  source: 'Source',
  output: 'Output',
  preserve: 'Preservation',
  markup: 'Markup',
  mapping: 'Mapping',
  identity: 'Identity',
  links: 'Links',
  markings: 'Markings',
  presentation: 'Presentation'
}

/** Status wording. */
const STATUS = { decided: 'Decided', proposed: 'Proposed', open: 'Open', deferred: 'Deferred' }

/**
 * Escape characters Markdown would read as syntax or HTML.
 * @param {string} value - Plain text.
 * @returns {string} Markdown text that displays the same characters.
 */
export function escapeMarkdown(value) {
  return value.replace(/[\\`*_[\]<>|#]/g, (character) => `\\${character}`)
}

/**
 * GitHub's heading anchor for a heading text.
 * @param {string} heading - Heading text as written.
 * @returns {string} Anchor slug.
 */
export function headingAnchor(heading) {
  return heading
    .toLowerCase()
    .replace(/[^\p{L}\p{N} -]/gu, '')
    .replace(/ /g, '-')
}

/**
 * Link to a repository document from docs/.
 * @param {string} target - Repository-relative path such as `docs/contract.md#responsibilities`.
 * @returns {string} Markdown link.
 */
function docsLink(target) {
  return `[${escapeMarkdown(target)}](${target.replace(/^docs\//, '')})`
}

/**
 * One basis entry as a list item.
 * @param {{kind: string, source: string, locator: string, url?: string, quote?: string, verified?: string}} basis - Basis entry.
 * @returns {string} Markdown text.
 */
function renderBasis(basis) {
  const source = basis.url ? `[${escapeMarkdown(basis.source)}](${basis.url})` : escapeMarkdown(basis.source)
  const quote = basis.quote ? `: “${escapeMarkdown(basis.quote)}” (quote checked ${basis.verified})` : ''
  return `${source}, ${escapeMarkdown(basis.locator)} (${basis.kind})${quote}`
}

/**
 * One rule as a Markdown section.
 * @param {object} rule - Register rule.
 * @param {object} register - Whole register, for layer titles.
 * @returns {string} Markdown text.
 */
function renderRule(rule, register) {
  const status = rule.status === 'decided' ? `${STATUS.decided} ${rule.decided}` : STATUS[rule.status]
  const lines = [
    `### ${rule.id}`,
    '',
    `**${escapeMarkdown(rule.title)}.** ${escapeMarkdown(rule.statement)}`,
    '',
    `- **Layer:** ${register.layers[rule.layer].title}. **Owner:** ${escapeMarkdown(rule.owner)}. **Status:** ${status}.`
  ]
  if (rule.codes?.length) lines.push(`- **Diagnostic codes:** ${rule.codes.map((code) => `\`${code}\``).join(', ')}`)
  lines.push('- **Basis:**', ...rule.basis.map((basis) => `  - ${renderBasis(basis)}`))
  if (rule.enforcement.tests.length) {
    lines.push('- **Enforced by:**', ...rule.enforcement.tests.map((t) => `  - [${t.file}](../${t.file}): ${escapeMarkdown(t.name)}`))
  }
  if (rule.enforcement.pending) lines.push(`- **${rule.enforcement.tests.length ? 'Still to enforce' : 'Not yet enforced'}:** ${escapeMarkdown(rule.enforcement.pending)}`)
  if (rule.docs) lines.push(`- **See:** ${docsLink(rule.docs)}`)
  return lines.join('\n')
}

/**
 * Render the register as the generated business rules document.
 * @param {object} register - Parsed register.
 * @returns {string} Complete Markdown document, ending with a newline.
 */
export function renderBusinessRules(register) {
  const areas = [...new Set(register.rules.map((rule) => rule.id.split('.')[0]))]
  for (const area of areas) if (!AREAS[area]) throw new Error(`No heading for rule area ${area}`)
  const counts = Object.keys(STATUS).map((status) => [status, register.rules.filter((rule) => rule.status === status).length])
  const parts = [
    '<!-- @section Business rules @description Lists every recorded transpilation decision, its layer, authority and enforcement. Generated from rules/business-rules.json; do not edit. -->',
    '',
    `# ${escapeMarkdown(register.title)}`,
    '',
    `Register version ${register.version}, ${register.date}. Generated from [rules/business-rules.json](../rules/business-rules.json) by`,
    '[scripts/render-business-rules.mjs](../scripts/render-business-rules.mjs); edit the register, not this file.',
    '',
    'Each rule is one recorded decision, after the business rules decision points of DEF(AUST)IPS-5630',
    'paragraphs 2.18 to 2.22. Rule IDs are stable, and diagnostics cite them through their codes. This',
    'register is also the tagging conventions record that paragraph 10.14 e asks for: what is used where, and why.',
    '',
    `${counts.map(([status, count]) => `${STATUS[status]}: ${count}`).join('. ')}.`,
    '',
    '## Layers',
    '',
    ...Object.values(register.layers).flatMap((layer) => [`- **${escapeMarkdown(layer.title)}.** ${escapeMarkdown(layer.description)} Basis: ${renderBasis(layer.basis)}`]),
    '',
    '## Owners',
    '',
    ...Object.entries(register.owners).map(([owner, description]) => `- **${escapeMarkdown(owner)}:** ${escapeMarkdown(description)}`),
    '',
    '## Summary',
    '',
    '| Rule | Title | Layer | Owner | Status |',
    '| --- | --- | --- | --- | --- |',
    ...register.rules.map((rule) => `| [${rule.id}](#${headingAnchor(rule.id)}) | ${escapeMarkdown(rule.title)} | ${register.layers[rule.layer].title} | ${escapeMarkdown(rule.owner)} | ${STATUS[rule.status]} |`)
  ]
  for (const area of areas) {
    parts.push('', `## ${AREAS[area]}`)
    for (const rule of register.rules.filter((r) => r.id.split('.')[0] === area)) parts.push('', renderRule(rule, register))
  }
  return `${parts.join('\n')}\n`
}

/**
 * Write the document, or with `--check` exit non-zero when it is not current.
 * @param {Array<string>} args - Command-line arguments.
 * @returns {void}
 */
function main(args) {
  const expected = renderBusinessRules(JSON.parse(readFileSync(REGISTER_PATH, 'utf8')))
  if (args.includes('--check')) {
    let actual = null
    try {
      actual = readFileSync(DOCUMENT_PATH, 'utf8')
    } catch {}
    if (actual !== expected) {
      console.error('docs/business-rules.md is not current; run npm run rules:render')
      process.exitCode = 1
    }
    return
  }
  writeFileSync(DOCUMENT_PATH, expected)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2))
