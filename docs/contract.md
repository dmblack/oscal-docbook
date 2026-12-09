<!-- @section Contract @description Defines the accepted mission without claiming an implemented public API. -->

# OSCAL-to-DocBook contract

Status: design contract, 9 December 2026. The neutral transpiler is not implemented yet.

Convert one supported OSCAL JSON document into valid DocBook, preserving every authored value
and structural relationship according to a documented, versioned mapping. Reject unsupported
content explicitly when preservation cannot be established.

<!-- @section Inputs and outputs @description Describes the intended content boundary and independent publisher responsibilities. -->

## Inputs and outputs

The intended input is OSCAL JSON content plus an explicit supported model/release identity.
The library must validate that content against its selected schema. Schema discovery must not
depend on OSCAL Ops, its generated manifests, presentation profiles or TypeScript byproducts.

The primary output is ordinary DocBook XML. Source bindings, occurrence accounting, diagnostics
and deterministic provenance should accompany it so consumers can assess preservation. Public
API signatures and the target DocBook version remain design work; the repository currently
exports neither a production transpiler nor a support guarantee.

The library does not select fonts, page sizes, report profiles or a PDF engine. It must not
require Sheetfed to convert content. Resolving OSCAL profile imports into a catalog is a separate
operation; a transpiler must not silently replace an authored profile with a resolved document.
External resources must not be fetched implicitly.

<!-- @section Preservation @description Defines source-value accounting and separates content fidelity from lexical JSON recovery. -->

## Preservation

“Unopinionated” means no editorial suppression, summarization, concealed identifiers or inferred
report grouping. OSCAL and DocBook have different vocabularies, so representational rules are
unavoidable: those rules must be documented, versioned and tested.

Every supported source occurrence must retain its value, context and multiplicity. Preserve
array order. Derive structural ordering from explicit model definitions and a documented
mapping; JSON object-key order must not drive layout. Preserve complete identifiers, URIs,
timestamps and base64 content. A byte count cannot replace an embedded value. Distinguish
`false`, `0`, empty strings, empty containers and null wherever the selected schema permits them.

Do not silently truncate long content or reject it merely because a particular PDF engine has
layout limits. A technical resource limit must produce a precise diagnostic rather than an
apparently successful partial document. Unknown properties and unsupported populated constructs
must be rejected or handled by an explicitly documented preservation rule.

Content fidelity does not promise recovery of original JSON bytes, whitespace, member order,
escape spelling or numeric spelling. Input handling must nevertheless avoid silently losing
numeric precision or accepting duplicate keys with ambiguous values.

OSCAL rich text needs an explicit decision before implementation: rendering Markdown semantics
and retaining its exact source delimiters are different guarantees. The mapping must state which
it provides and how unsupported markup is handled. This contract does not silently settle that
choice or promise arbitrary round trips.

<!-- @section Authoritative structure @description Separates source-model facts from DocBook mapping and downstream visual design. -->

## Authoritative structure

Use pinned NIST OSCAL JSON Schemas and Metaschema definitions directly. Metaschema supplies
formal model relationships, sequence, cardinalities, datatypes and constraints. It does not
define a canonical DocBook publication layout. A maintained mapping must make the necessary
DocBook decisions while retaining the source relationships and values.

The existing source-bundle generator verifies and retains those definitions. It does not yet
interpret all Metaschema constructs, generate structural descriptors or establish a correct
DocBook mapping. Unsupported model constructs must fail explicitly when the compiler is added.

<!-- @section Version identity @description Keeps independent release and implementation identities distinct. -->

## Version identity

| Identity                               | Purpose                                                                                             |
| -------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Library version                        | Public API and implementation release.                                                              |
| OSCAL release and source commit        | Exact supported source-model release.                                                               |
| Metaschema module `schema-version`     | Declared version of the modeled OSCAL vocabulary.                                                   |
| Metaschema namespace/dialect           | Syntax interpreted by the structure compiler; a namespace suffix is not proof of a tooling release. |
| Upstream Metaschema compiler commit    | Tool revision associated with the published resolved source pack.                                   |
| Source-lock and resource digests       | Exact input bytes and generated resources.                                                          |
| Mapping version                        | Rules translating supported source constructs to DocBook.                                           |
| DocBook target version                 | Vocabulary/schema used to validate the output.                                                      |
| Generator, dependency lock and runtime | Rebuildable implementation and toolchain identities.                                                |

Do not infer a Metaschema language release from an OSCAL version. The initial source pack records
OSCAL v1.2.3, module model version 1.2.3, the declared namespace and the upstream compiler commit
separately. Supporting a new release requires a deliberate source lock and compatibility checks.

<!-- @section Acceptance @description Defines correctness and reproducibility gates beyond deterministic output. -->

## Acceptance gates

1. Validate input against its explicitly selected OSCAL schema.
2. Compile structure from the locked upstream definitions without Ops-generated assets.
3. Preserve all supported source occurrences and relationships, with precise accounting.
4. Validate output against a pinned DocBook schema and its applicable constraints.
5. Check identifiers/references and fail with source paths where a required mapping is unsupported.
6. Produce byte-identical output from the same declared inputs/toolchain, independently of locale,
   working directory, timestamps or incidental object-key order.
7. Exercise independent consumer installation and each advertised model/release combination.

Source coverage, semantic correctness, schema validity and repeatability are separate evidence.
Passing one does not establish the others.
