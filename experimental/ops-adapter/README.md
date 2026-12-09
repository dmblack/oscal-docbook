<!-- @section Historical status @description Points readers to the prototype origin and its limits against the new library contract. -->
> Historical experimental adapter: see [ORIGIN.md](ORIGIN.md). This is not the new neutral
> transpiler API. Project code is now [MIT licensed](../../LICENSE).

<!--
@section Prepared OSCAL Composition Package
@description Defines the local reusable library, versioned JSON interface, trust boundary and independent installation evidence.
-->

# OSCAL source preparation and DocBook composition

This private package prepares OSCAL JSON from **explicit trusted schema/profile/policy assets**
and composes a **trusted prepared OSCAL snapshot** into ordinary DocBook 5,
original source bindings, complete occurrence accounting and component page hints. It runs
without OSCALOps, Sheetfed, Java, a browser, generated HTML or a PDF renderer.

Source preparation requires a caller-supplied, verified asset bundle and any declared converter.
The package discovers no checkout, schema registry, HTML stylesheet, workspace settings or tools.
OSCALOps still supplies its asset verification and effective-policy provider; independently
distributing that provider and its generated facts remains extraction work. Source canonical
validation remains separate. A snapshot's hashes
do not authenticate its schema or policy authority; accept snapshots only from your trusted
preparation boundary.

The implementation requires **Node.js 22.19 or later** and pinned `fast-xml-parser`. ESM imports
and CommonJS `require` share the same synchronous module exports, including Electron's embedded
Node runtime. A caller can
use the JSON CLI from another language. Its runtime does not become a caller language requirement.

<!--
@section Library Interface
@description Documents the retained callable API and the separately versioned interchange request and result.
-->

## Library interface

```js
/** Prepare original source using explicit verified assets, with an optional host-owned markup converter. */
import { prepareOscalPublication, composeDocBook } from '@oscalops/oscal-docbook'

/** The caller supplies selector, profile, documentType, schemaManifest, policy and optional report facts. */
const publication = await prepareOscalPublication({ sourceText, assets }, { convertMarkup, signal })

/** Composition and publication remain separate operations. */
const result = composeDocBook({ version: '1', publication, title: 'My publication' })
```

`prepareOscalPublication` accepts `{ sourceText, assets }`. The assets contain the portable
snapshot's `selector`, `profile`, `documentType`, `schemaManifest`, `policy` and `report` fields.
The trusted provider verifies their release/model/profile consistency and authority before this
call; preparation additionally checks the manifest and policy XML against their supplied hashes.
Hashes do not authenticate either the assets or their parsed descriptors.

Preparation parses source JSON, captures normalized JSON and original-byte hashes, inventories
exact formal occurrences and rejects unmapped populated values. Recursive transitions, original
ancestry, empty arrays and distinct equal-valued occurrences retain their existing semantics.
`inventorySourceOccurrences` exposes this same traversal for conversion reconciliation.

Options accept `signal`, an explicit synchronous `normalizeDocument(document)` projection and
an asynchronous `convertMarkup({ jsonText, selector, documentType }, signal)` capability. A
converter is required only for populated formal markup fields and must return OSCAL XML. The
package never launches or selects that converter. Normalization runs before inventory and
conversion; the original input text retains its own hash. Provider facts are detached before
asynchronous conversion. This preparation API does not perform canonical OSCAL validation.

```js
/** Compose trusted prepared data without importing an application or publication engine. */
import {
  ADAPTER_VERSION,
  COMPOSITION_PROFILE,
  composeDocBook,
  prepareOscalDocBook
} from '@oscalops/oscal-docbook'

/** A trusted preparation service supplies publication; this package does not discover it. */
const result = composeDocBook({ version: '1', publication, title: 'My publication' })

/** The original synchronous seam returns only document, sourceMap, accounting, parts and warnings. */
const prepared = prepareOscalDocBook({ publication, title: 'My publication' })
```

`ADAPTER_VERSION` is `0.1.4`. `COMPOSITION_PROFILE` is
`oscalops:docbook-generic-policy:1`. These identify implementation and composition independently
from request/result envelope version `1`, prepared snapshot version `1`, OSCAL release, and the
prepared source's selected caption/report profile.

`composeDocBook` returns the original result plus `version`, `adapterVersion` and
`compositionProfile`. Both calls are synchronous and deterministic for the same supplied snapshot
and title. They preserve original source occurrence order and identity. Standard DocBook policy
mapping uses conservative titled-section fallbacks when a compact representation would violate
DocBook content order; the profile does not promise that every field is compact.
Native data tables use content-informed CALS column proportions based on the longest printed
whitespace-delimited header/cell tokens. These are layout hints, not font measurements or a fit
guarantee. The publisher still refuses overflow; source values are never rewritten to force a fit.

Ordinary non-markup scalar values are enclosed in `<phrase role="oscal-scalar-value">`, including
their native links or literal children. This neutral role lets a trusted publication stylesheet
control the value's presentation independently of generated captions and authored rich prose.
The adapter inserts no discretionary break characters, changes no source text, and leaves original
ownership on the containing paragraph, section, list item or table cell. Rich markup keeps its
existing semantic elements and does not receive this scalar role.

A value whose Metaschema datatype is `base64` prints as the size of the file it encodes
("Embedded file, 637.1 KB. Its base64 encoding is not shown."), as the HTML renderer does; the
encoding is never printed. Composition refuses any value that would print a paragraph longer than
`MAX_PRINTED_PARAGRAPH_CHARACTERS` (100,000), naming the field and pointer. FOP lays out a
paragraph whole, so one paragraph that long can exhaust the publisher's memory; the check runs
before FOP does. Formal markup is checked paragraph by paragraph.

The [portable types](types/index.d.ts) describe the fields consumed by composition. Prepared
descriptors retain additional verified fields and provenance. This is a required structural
projection of the preparation snapshot, not a replacement OSCAL schema or the complete application
middleware API.

<!--
@section File And Stdio Interface
@description Defines explicit request/result transport, atomic file completion and failure behavior.
-->

## CLI

```bash
# Form: an explicitly prepared request file. Function: emit one complete JSON result on stdout.
oscal-docbook --request composition-request.json
# Form: explicit file output. Function: atomically create a new private result file without overwriting evidence.
oscal-docbook --request composition-request.json --output new-result.json
# Form: language-neutral standard streams. Function: consume a versioned JSON request from a caller.
oscal-docbook --request - --output - < composition-request.json
```

The request is `{ "version": "1", "publication": <prepared snapshot>, "title": "..." }`.
The command accepts UTF-8 JSON up to 96 MiB. Results use JSON on stdout unless `--output` names
a new file. Errors use `{ "version": "1", "error": { "code": "COMPOSITION_FAILED",
"message": "..." } }` on stderr and exit status 1. Help/version use stdout and exit status 0.
Cancellation removes temporary file staging; an existing output file is never replaced.

The package includes Draft 2020-12 schemas:

- [Request](schemas/request.schema.json), ID `urn:oscalops:oscal-docbook:request:1`.
- [Prepared snapshot](schemas/prepared.schema.json), ID `urn:oscalops:oscal-docbook:prepared:1`.
- [Result](schemas/result.schema.json), ID `urn:oscalops:oscal-docbook:result:1`.

Load all three by their IDs when using a JSON Schema validator. Schemas describe transport
structure; they do not prove hash authority, source completeness, canonical OSCAL validity or
publication proofing. The adapter additionally checks formal traversal and exact occurrence
ownership. Sheetfed or another DocBook publisher separately validates and publishes the output.

The CLI's `publication` value is the prepared snapshot itself. For an OSCALOps prepared replay
bundle `{request,publication}`, select `publication` and the requested title explicitly; do not
pass the entire publisher envelope as a composition request.

```bash
# Form: an existing replay file and Python standard-library JSON bridge. Function: compose without manually rebuilding its prepared snapshot.
python3 - prepared-input.json <<'PY' | oscal-docbook --request - --output new-result.json
"""Select the captured title and trusted snapshot without importing the original preparation service."""
import json
import sys

# Form: explicit local replay input. Function: preserve the captured publication facts while adding the composition envelope.
with open(sys.argv[1], encoding="utf-8") as source:
    replay = json.load(source)
json.dump({"version": "1", "title": replay["request"]["title"], "publication": replay["publication"]}, sys.stdout)
PY
```

<!--
@section Source Preservation And Scope
@description Declares ownership guarantees and supported-scope limitations without claiming a complete editor identity model.
-->

## Ownership and limits

Each printed source identity remains joined to its original pointer, field ID, schema path,
kind and full label. Accounting includes body/annex placement or an explicit suppression reason
for every inventoried occurrence. Repeated equal text does not merge source ownership.

Authored fragment links resolve visible formal identifier declarations and a bounded subset of
declared object indexes. An index must name one direct, unprefixed XML child and have one direct
UUID attribute key without a pattern. The matching source object or array item supplies its existing
navigation destination; the UUID scalar retains its own editing identity and accounting, including
intentional suppression. Duplicate identity occurrences remain ambiguous even when one is hidden.
Repeated index/declaration evidence for the same occurrence is counted once. Missing or hidden
destinations are refused with the authored href and source pointer.

Constraints are consumed from the verified field's `metaschema` or `model`; they are not executable
XPath. Descendant/prefixed/predicate selectors, compound or patterned keys, document-root targets
and imported-source lookup remain outside this capability. Arbitrary equal UUID-valued scalars do
not become destinations merely because their values match a link.

Authored prose headings `h1` through `h5` map to native DocBook `bridgehead` blocks with the
corresponding `sect1` through `sect5` rendering. These headings remain in source order inside
their original prose field, without new source sections or editing identities. Level six remains
unsupported; the native bridgehead rendering enumeration covers five levels. This keeps authored
prose structure separate from the adapter's schema-derived document sections.

Pointer-derived IDs identify an occurrence within its source snapshot. They are not persistent
entity IDs after array moves. Generated captions and page-layout text are not automatically
editable source text. Character-range provenance, cross-document identity, general linked-source
resolution and repeated title/body occurrence handling require separate contracts.

Unsupported source transitions or markup are refused explicitly. Rich markup requires the
declared converted OSCAL XML supplement in the prepared snapshot; this package does not invoke
converters. Images, inserts and hard breaks remain outside the current source mapping. Domain
reference captions must be supported by explicit formal facts/composition rules, not guessed
from UUID spelling or labels.

No font discovery, FOP configuration repairs, PDF inspection, resource resolution, network access
or publication proofing happens in the composition library. The CLI reads only its explicit
request and writes its explicit result.

<!--
@section Local Distribution And Verification
@description Distinguishes private clean-install evidence from a registry release, public licence or extracted source-preparation distribution.
-->

## Local packaging and checks

```bash
# Form: package-local dependencies. Function: install the exact locked runtime and development tools.
npm ci --ignore-scripts
# Form: standalone consumer contracts. Function: check schemas, CLI and deterministic ownership.
npm test
# Form: isolated installation and a Python standard-library caller. Function: prove the package boundary outside the checkout.
OSCAL_DOCBOOK_TEST_INSTALL=1 npm test
# Form: portable declaration fixture. Function: type-check a consumer without application type imports.
npm run typecheck
# Form: a local archive. Function: create an installable artifact for an explicit external consumer.
npm pack --ignore-scripts
```

The clean-install test packs this package, installs it in a temporary directory outside the
checkout, and compares library/CLI results. A Python standard-library caller invokes the installed
CLI over stdin and verifies the same DocBook, source bindings and accounting. Neither consumer
loads OSCALOps or Sheetfed. This proves composition from a trusted captured snapshot and raw-JSON
preparation with explicit trusted facts in a clean installation. It does not prove an independently
distributed asset/policy provider, converter toolchain or complete publication/runtime distribution.
Set `OSCAL_DOCBOOK_TEST_REQUEST` to an explicit versioned composition-request file to replay a
real preparation snapshot through the same clean-install check; otherwise it uses the package's
synthetic formal fixture. The test installs from npm's local dependency cache with `--offline`
after `npm ci`, and requires Python 3 only as a test caller.

The package remains `private: true`; no registry release is performed. Project distribution
licence/notice terms are not declared by this extraction. Dependency licences alone do not assign
release terms to the adapter. Resolve those terms and inventory distributable assets before any
external public release.
