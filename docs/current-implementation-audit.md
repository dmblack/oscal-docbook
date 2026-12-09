<!-- @section Audit @description Answers whether the extracted implementation already meets the neutral transpiler contract. -->

# Implementation audit

Assessment: 9 December 2026, against OSCAL Ops extraction commit
`578273f` on `refactor/extract-oscal-docbook`.

**The existing pipeline is not yet robust enough to claim a neutral, content-preserving OSCAL
JSON-to-DocBook library.** It has useful deterministic preparation/composition boundaries, but
still depends on Ops-derived facts and applies editorial behavior. The retained code is an
experimental reference rather than the accepted public contract.

<!-- @section Findings @description Compares existing behavior with the required standalone library properties. -->

## Findings

| Concern            | Existing adapter/pipeline                                                                               | Required library behavior                                                                                |
| ------------------ | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Source structure   | Ops-generated render manifests, profiles and effective policies supplied by an application provider.    | Compile directly from independently pinned NIST schema/Metaschema definitions.                           |
| Composition        | Policy can suppress fields, group body/annex content and use report-specific plans.                     | Preserve all supported authored content and source relationships through documented neutral rules.       |
| Embedded resources | Base64 content can become a byte-count summary.                                                         | Retain the complete value and associated content.                                                        |
| Empty values       | Some empty strings/nulls are ignored.                                                                   | Distinguish and account for all values permitted by the selected schema.                                 |
| Long paragraphs    | A 100,000-character guard reflects the publication toolchain.                                           | Keep publishing-engine limits outside the content mapping; fail explicitly on declared technical limits. |
| Rich text          | Preparation can require externally supplied OSCAL CLI conversion; the DocBook mapper supports a subset. | Define the markup guarantee, supported constructs and explicit failure behavior.                         |
| Repeatability      | Ops compares isolated generation inventories; fixed prepared snapshots/title compose deterministically. | Keep that evidence and establish direct-source derivation, fidelity and independent consumer behavior.   |
| Validation         | Prototype contract tests do not establish the new preservation contract.                                | Validate OSCAL input, DocBook output and source-occurrence coverage independently.                       |

Repeatable output may still omit or alter content. Hash equality alone cannot establish a correct
mapping. Source pointers also identify revision-local occurrences; they do not promise stable
editing identities or round-trip recovery.

<!-- @section Evidence status @description Qualifies historical receipts and the exact claims supported by new executable checks. -->

## Evidence status

The original Ops generation receipts describe earlier pipeline/package-lock identities. After
the package-extraction changes, their recorded package-lock hash differs from the current Ops
lock. They remain historical evidence and must not be presented as current full attestation.

The new repository verifies its own upstream inputs and source-bundle receipts independently.
Its tests demonstrate digest enforcement, import closure, deterministic metadata and fresh-process
byte equality. The prototype retains separate tests and type checks. Neither suite currently
demonstrates a compliant neutral transpilation.

<!-- @section Next implementation @description Prioritizes the smallest independently verifiable conversion milestone. -->

## Next implementation milestone

Compile one catalog model's structural descriptors directly from the pinned source pack. Specify
the DocBook mapping, settle the rich-text fidelity guarantee, and implement a complete catalog
conversion with precise source coverage. Validate it against pinned OSCAL and DocBook schemas,
including repeated values, Unicode, empty values, references, base64 and long content.

Keep OSCAL Ops using its existing adapter until the replacement passes those gates. Then switch
the application to the independently versioned library and remove its duplicated generation
responsibility. Do not add a dependency on an incomplete package solely to change ownership.
