<!-- @section Mission @description Defines the intended library boundary and the maturity of this repository. -->

# oscal-docbook

An independent, schema-driven OSCAL JSON → DocBook transpiling library, under development.

The intended contract is to accept supported OSCAL JSON and produce ordinary DocBook plus a
complete source-and-binding delivery. Authored values and relationships remain preserved even
when a declared publication mapping carries nonprinted fields on printed ancestors. Consumers
choose the mapping and how to publish it. Sheetfed, PDF generation, typography and application
state belong downstream.

```mermaid
%% @description Show the intended content pipeline and independent publishing boundary.
flowchart LR
  Source[OSCAL JSON] --> Library[oscal-docbook]
  Library --> Document[DocBook XML]
  Library --> Bindings[Exact source, bindings and accounting]
  Document --> Publisher[Sheetfed or another publisher]
  Publisher --> PDF[PDF or other output]
```

**The neutral JSON-to-DocBook API is not complete yet.** A first transpiler converts OSCAL v1.2.3
component-definitions and system security plans by applying the generated mapping files of
[oscal-metaschema-docbook](https://github.com/dmblack/oscal-metaschema-docbook). It does not yet produce the complete
source-and-binding delivery the contract requires: the source bundle, schema bindings and insert bindings remain to be
implemented. Nothing is published
to npm; `private: true` prevents accidental package publication and does not affect this public
GitHub repository.

<!-- @section Current implementation @description Distinguishes executable foundations from historical experimental code. -->

## What works now

- Independently pinned NIST OSCAL **v1.2.3 catalog** JSON Schema and complete Metaschema import
  closure, with unchanged upstream files and SHA-256 digests.
- Offline source verification and deterministic source-bundle generation, with generator,
  dependency and toolchain identities recorded in a receipt.
- Two fresh generation processes compared byte for byte under different working directories,
  timezones and locales.
- Strict JSON reading: duplicate member names, malformed UTF-8, invalid grammar and excessive
  nesting are rejected with JSON Pointer, line and column; number lexemes are kept exactly.
- Validation against the unmodified NIST v1.2.3 catalog JSON Schema shipped by the pinned
  [`oscal-metaschema-typescript`](https://github.com/dmblack/oscal-metaschema-typescript) package,
  after checking the schema's digest and identifier against that package's provenance.
- A projection of the package's Metaschema graph into the JSON-facing structure the DocBook mapping
  needs, cross-checked against the NIST JSON Schema locked here. Known upstream schema gaps such as
  [usnistgov/OSCAL#2312](https://github.com/usnistgov/OSCAL/issues/2312) are documented, not repaired.
- Rendering of OSCAL `markup-line` and `markup-multiline` Markdown as DocBook 5.0, following the
  Metaschema markup specification, with every rule, source and failure listed in the
  [markup mapping](docs/markup.md). It renders 24,116 of the 24,117 markup values in NIST's SP 800-53
  rev4 and rev5 catalogs; the exception is an upstream conversion defect, and the result was compared
  with NIST's XML.
- A minimal DocBook node model and a deterministic serializer that refuses characters XML 1.0 cannot carry.
- A [business rules register](docs/business-rules.md) of every recorded decision, after the business
  rules practice of DEF(AUST)IPS-5630: each rule has its layer, quoted authority and enforcing tests.
  `npm run rules:render` regenerates the document from [`rules/business-rules.json`](rules/business-rules.json);
  a test checks the register against the tests, documents and diagnostic codes it names.
- The vendored DocBook 5.0 RELAX NG and Schematron schemas, byte-identical to two independent
  distributions (DocBook CDN and Debian `docbook5-xml`).
- A first transpiler, [`src/transpile.mjs`](src/transpile.mjs), for OSCAL v1.2.3 component-definitions and system
  security plans. It makes no mapping decisions: every treatment comes from the pinned
  [oscal-metaschema-docbook](https://github.com/dmblack/oscal-metaschema-docbook) mapping file for the document's model.
  It validates the input against the NIST JSON Schema and writes DocBook 5.0 with a draft binding map (`oscal-docbook-map/0`).
  The map holds each `xml:id` and its JSON Pointer, how every populated value is accounted for, and reports of:
  - open mapping clashes applied provisionally;
  - name fields not yet decided;
  - references with no target in the document.

  A document that reaches an open clash without a provisional treatment is refused. Of NIST's seven oscal-content v1.6.0
  JSON examples for these models, ifa_ssp-example converts. Five are refused at the open clash for resource remarks in a
  bibliography entry, and example-component-definition because two of its statements share one uuid. So is an internal link that names
  no object, or a parameter insert, which no mapping rule covers yet.
  Run `npm run transpile -- <input.json> <output.xml> <output.map.json>`.
- The extracted OSCAL Ops adapter retained under [`experimental/ops-adapter`](experimental/ops-adapter/ORIGIN.md)
  for review and selective reuse. Its tests pass, but its policy-driven, sometimes lossy behavior
  does **not** satisfy the new library contract.

The bundled catalog source pack is a generation fixture, not a claim that catalog transpilation
or other models/releases are supported. See the [implementation audit](docs/current-implementation-audit.md).

<!-- @section Development @description Provides executable setup and verification commands using locked dependencies. -->

## Development

Use the Node version in [`.node-version`](.node-version) and the checked-in npm lockfile.
[Tested environments](docs/tested-environments.md) records what a clean Ubuntu 24.04 system
needed, and what was observed there.

```sh
# @description Install the exact dependency graph without lifecycle scripts, then verify the foundation.
npm ci --ignore-scripts
npm test
npm run resources:verify

# @description Generate a verified upstream source bundle into a new output directory.
npm run resources:generate -- --output generated/catalog-v1.2.3

# @description Check the retained prototype separately from the new transpiler contract.
npm ci --prefix experimental/ops-adapter --ignore-scripts
npm run test:prototype
npm run typecheck:prototype
```

Generation is offline after installation. It verifies [`sources.lock.json`](sources.lock.json)
and writes `model.json` and `receipt.json`. `model.json` retains the upstream definitions; it is
**not yet** a compiled DocBook layout. Use a new output directory for each generation.

<!-- @section Design and next milestone @description Links the preservation contract and identifies the next acceptance milestone. -->

## Design and next milestone

The [contract](docs/contract.md) defines preservation and version identities. The
[editor-binding contract](docs/editor-bindings.md) separates source occurrences, printed regions
and Metaschema use-sites. Its 9 December 2026 revision addresses the catalog preview review:
identity-based anchors, separately selectable inserts, explicit carriers for nonprinted fields,
and schema lookup qualified by exact source and metadata identities. These are acceptance
requirements; the preview harness and current primitives do not implement the full interface.
The [reproducibility notes](docs/reproducibility.md) explain what the current checks prove.

Next: connect the metadata projection to the [native DocBook mapping](docs/mapping.md) and a binding
ledger, then demonstrate an end-to-end catalog conversion with input validation, DocBook validation
and complete source-occurrence coverage. Broader model/release
support follows the same acceptance gates. OSCAL Ops should depend on this library once that
contract is met.

<!-- @section Licensing @description Identifies project licensing and preserves separate upstream terms. -->

## License

Project code is [MIT licensed](LICENSE). Vendored NIST sources retain their
[upstream notice](vendor/oscal/v1.2.3/LICENSE.md); see [NOTICE](NOTICE). The transpiler's tests use NIST's published
examples from [oscal-content](https://github.com/usnistgov/oscal-content) v1.6.0, unchanged and pinned in
[oscal-content.lock.json](oscal-content.lock.json); they are in the
[public domain](vendor/oscal-content/v1.6.0/LICENSE.md).
