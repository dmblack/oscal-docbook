<!-- @section Mission @description Defines the intended library boundary and the maturity of this repository. -->

# oscal-docbook

An independent, schema-driven OSCAL JSON → DocBook transpiling library, under development.

The intended contract is simple: accept supported OSCAL JSON content and express that content
in ordinary DocBook, preserving authored values and structural relationships. Consumers choose
how to publish it. Sheetfed, PDF generation, typography and application state belong downstream.

```mermaid
%% @description Show the intended content pipeline and independent publishing boundary.
flowchart LR
  Source[OSCAL JSON] --> Library[oscal-docbook]
  Library --> Document[DocBook XML]
  Document --> Publisher[Sheetfed or another publisher]
  Publisher --> PDF[PDF or other output]
```

**This repository does not yet expose the neutral JSON-to-DocBook API.** Its first milestone
locks upstream sources and verifies reproducible source-bundle generation. The structure
compiler and content-preserving DocBook mapping remain to be implemented. Nothing is published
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
- The extracted OSCAL Ops adapter retained under [`experimental/ops-adapter`](experimental/ops-adapter/ORIGIN.md)
  for review and selective reuse. Its tests pass, but its policy-driven, sometimes lossy behavior
  does **not** satisfy the new library contract.

The bundled catalog source pack is a generation fixture, not a claim that catalog transpilation
or other models/releases are supported. See the [implementation audit](docs/current-implementation-audit.md).

<!-- @section Development @description Provides executable setup and verification commands using locked dependencies. -->

## Development

Use the Node version in [`.node-version`](.node-version) and the checked-in npm lockfile.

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
[reproducibility notes](docs/reproducibility.md) explain what the current checks prove.

Next: compile structural descriptors directly from the pinned definitions, implement one
documented DocBook mapping, and demonstrate an end-to-end catalog conversion with input
validation, DocBook validation and complete source-occurrence coverage. Broader model/release
support follows the same acceptance gates. OSCAL Ops should depend on this library once that
contract is met.

<!-- @section Licensing @description Identifies project licensing and preserves separate upstream terms. -->

## License

Project code is [MIT licensed](LICENSE). Vendored NIST sources retain their
[upstream notice](vendor/oscal/v1.2.3/LICENSE.md); see [NOTICE](NOTICE).
