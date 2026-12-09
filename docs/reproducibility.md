<!-- @section Reproducibility @description States the verified scope and the limits of the current source-bundle evidence. -->

# Reproducible generation

The current generator reproducibly packages verified upstream definitions. It does not yet
derive DocBook structure or transpile OSCAL content. This is the first foundation for a robust
generation pipeline, not evidence of complete conversion correctness.

<!-- @section Source provenance @description Records immutable source identities and their acquisition basis. -->

## Source provenance

[`sources.lock.json`](../sources.lock.json) records the source URLs, exact SHA-256 digests and
NIST OSCAL v1.2.3 commit `e061961c7702afeabffdf5e59894d35e748dade1`. The catalog source pack
includes its JSON Schema, resolved Metaschema, both imported Metaschema modules and the upstream
license notice. The vendored files are unchanged.

The release artifacts were acquired from the [NIST release](https://github.com/usnistgov/OSCAL/releases/tag/v1.2.3)
and checked against its published SHA-256 asset digests. The upstream compiler commit
`22387295d646425ff4f281c5cac6ff9a799f5a73` is the `build/metaschema-xslt` gitlink at the locked
OSCAL source commit. The notice comes from that exact OSCAL commit. Acquisition did not use an
OSCAL Ops-generated manifest to establish source authority.

The lock and vendored files are reviewed project inputs. Hash verification detects changed
bytes; it does not authenticate a maliciously replaced lock or establish correctness of upstream
models. No source acquisition or network access occurs during generation.

<!-- @section Commands @description Gives repeatable installation, verification and generation steps. -->

## Commands

```sh
# @description Use the checked-in Node version, install locked dependencies and verify two fresh generations.
npm ci --ignore-scripts
npm test
npm run resources:verify

# @description Write one complete source bundle and receipt into an unused output directory.
npm run resources:generate -- --output generated/catalog-v1.2.3
```

Use `.node-version` for the maintained runtime. The package engine range is a lower compatibility
bound; reproducibility receipts record the actual runtime. Changing Node, dependencies, generator
files or the source lock changes the corresponding provenance identity even if model bytes remain
equal. A second generation must use a new directory rather than overwrite a completed artifact.

<!-- @section Artifact identity @description Explains stable outputs and what their receipts bind. -->

## Artifact identity

`model.json` contains the original schema and module text plus verified source metadata. Module
and source inventories have locale-independent ordering. Upstream XML text and sequence remain
unchanged; only generated metadata object keys are sorted. It explicitly declares
`structure-compiler-pending`.

`receipt.json` records the exact source-lock hash, Node version, package-lock hash, generator
file hashes and generated artifact digest/size. It excludes time, hostname and absolute checkout
paths. The receipt is a reproducibility record, not a signature or authenticity attestation.

Generation verifies every source digest, UTF-8 decoding, module namespace/model version and the
complete locked import closure. Missing imports, cycles, duplicate source paths, unexpected
modules and changed files fail. XML comments are not interpreted as imports. Output is staged
before the completed directory is renamed into place.

<!-- @section Verification limits @description Separates fresh-process repeatability from hermetic builds and future fidelity checks. -->

## What the verification establishes

`resources:verify` runs two separate Node processes, using different caller directories, locales
and timezones, and compares the complete output filenames and bytes. Each run reads the same
checked-in sources and dependency installation. CI repeats this from a fresh checkout using
locked dependencies and pinned action commits.

These checks detect several common sources of nondeterminism. They are not a hermetic-build
proof or a guarantee across every runtime/platform. They also do not prove that future structural
descriptors interpret Metaschema correctly, or that DocBook preserves source content. Those need
independent model tests, source-coverage assertions and DocBook schema validation before release.
