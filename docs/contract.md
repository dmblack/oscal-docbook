<!-- @section Contract @description Defines the accepted mission without claiming an implemented public API. -->

# OSCAL-to-DocBook contract

This design contract was revised on 27 December 2026 to adopt one [native DocBook mapping](mapping.md)
for every model, and on 15 December 2026 to record the scalar mapping decisions.
The neutral transpiler remains design work. The contract defines its intended interface and
acceptance gates.

Convert one supported OSCAL JSON document into valid DocBook and a complete source-and-binding
delivery, preserving every authored value and structural relationship according to a documented,
versioned mapping. Visibility, source preservation and editable ownership are separate concerns.
Reject unsupported content explicitly when preservation cannot be established.

<!-- @section Inputs and outputs @description Describes the intended content boundary and independent publisher responsibilities. -->

## Inputs and outputs

The intended input is OSCAL JSON content plus an explicit supported model/release identity.
OSCAL facts come from an exactly pinned release of `oscal-metaschema-typescript` (decided
9 December 2026; currently `oscal-metaschema-typescript-v1.2.3` at snapshot `2026.12.9-rc.1`,
installed from its GitHub release tarball with an npm integrity hash). It supplies the Metaschema
metadata graph, document types and the original NIST JSON Schema, all traceable to pinned NIST
sources. This library validates input with that unmodified schema, after checking its digest and
identifier against the package's provenance, and projects the graph into the JSON-facing
structure the mapping needs. It must not depend on OSCAL Ops, its generated manifests or its
presentation profiles.

OSCAL behavior stays pure to the NIST sources (decided 9 December 2026). The library neither adds
nor relaxes validation rules, including for known upstream defects. For example, the v1.2.x JSON
Schemas omit required flags on assemblies with a choice ([usnistgov/OSCAL#2312](https://github.com/usnistgov/OSCAL/issues/2312)):
a catalog parameter without `id`, or a party without `uuid` or `type`, is schema-valid and is
converted as authored, without inventing the missing OSCAL identifier. Anonymous region IDs do
not create an OSCAL identifier or a reference target that was absent in the source. Tests pin this
observed behavior so a corrected upstream release is adopted deliberately.

The primary publication output is ordinary DocBook XML. The complete delivery also contains or
explicitly references a digest-bound source snapshot, with source bindings, accounting, diagnostics
and deterministic provenance. Each source occurrence is represented directly, represented semantically, or explicitly
retained with a printed ancestor as its carrier. A carrier associates an editable field with a region;
it does not assert that the field has its own printed text or region. A pointer alone does not preserve
a value: the matching source snapshot is a required companion whenever content is carried. Public
API signatures remain design work; the repository currently exports neither a production
transpiler nor a support guarantee. The output targets DocBook 5.0 (decided 9 December 2026),
validated against the pinned 5.0 RELAX NG schema, and must process without errors through the
DocBook XSL 1.79.2 namespaced stylesheets.

The library does not select fonts, page sizes, application report profiles or a PDF engine. It must not
require Sheetfed to convert content. Resolving OSCAL profile imports into a catalog is a separate
operation; a transpiler must not silently replace an authored profile with a resolved document.
External resources must not be fetched implicitly.

Source bindings remain outside the DocBook content. The content uses ordinary DocBook IDs and
links, without OSCAL Ops `data-*` attributes or Sheetfed-specific markup. The intended binding
contract is specified in [Editor bindings](editor-bindings.md); the exact public API and wire schema
remain unimplemented. Whole-document and component output must be distinguished explicitly,
with an ID namespace and a declared link-resolution boundary.

<!-- @section Responsibilities @description Assigns each concern to the layer that owns it so the transpiler does not absorb validation, presentation or publishing logic. -->

## Responsibilities

Each concern is handled once, by the layer that owns it (decided 9 December 2026). The
transpiler does not take on work belonging to the layers before or after it, even when it could.

| Layer                                         | Owns                                                                                                                                                                                                                                                                            | Does not own                                                                                       |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Source preparation (the caller)               | Full OSCAL validation, including Metaschema constraints such as `allowed-values`, `index-has-key` and `is-unique` (for example with `oscal-cli validate`); profile resolution; selecting the model and release; the future treatment of embedded base64 attachments.           | DocBook.                                                                                           |
| `oscal-metaschema-typescript`                 | OSCAL facts: structure, datatypes, XML wrapping (`in-xml`), identifier indexes, the JSON binding and the unmodified NIST JSON Schema.                                                                                                                                             | Presentation and DocBook.                                                                          |
| `oscal-docbook` (this library)                | Applying the declared mapping; Markdown rendering; NIST JSON Schema validation; scoped identity-based anchors, insert owners, source/schema bindings and complete accounting; reference checks; valid, deterministic DocBook 5.0 and the source delivery. | Metaschema constraint validation, typography, layout repair, arbitrary marking promotion, persistent editing identity. |
| [Native mapping](mapping.md) (versioned)       | Each construct's DocBook element, from matching NIST and DocBook definitions: NIST formal names as labels, model order, machine-oriented identifiers as `xml:id`, references as links, inline parameter inserts and source-backed front matter. | Altering the source, selecting or summarizing fields, inventing values or labels, bypassing unsupported constructs or claiming a carrier is a direct region. |
| Publication style (stylesheet settings)      | Standard DocBook XSL parameters and customizations: list layout, long-value breaking, table widths, running headers, fonts and page geometry; whether an element that DocBook XSL suppresses, such as a bibliography entry's `abstract`, prints ([suppressed elements](mapping.md#suppressed-elements)). | Semantic source ownership, content accounting and changes to source values. |
| Publisher (DocBook XSL, FOP, Sheetfed)        | Formatting, pagination, actual page regions, PDF proofing, supported marking scopes and precise layout/resource diagnostics. | Mapping OSCAL to DocBook or silently discarding markings unsupported by its current capabilities. |
| Consumer/composer (for example OSCAL Ops)    | Choosing the mapping version and output mode; composing authored and generated components; persistent editing identity, reconciliation, source editing and painting; final cross-component link/ID checks; comparing the binding map with the page layout, and reporting elements that did not print. | Inferring source ownership from printed text or treating positional pointers as durable identities. |

Input reaching this library must already satisfy the full OSCAL constraints. The library validates
against the NIST JSON Schema only (see [Inputs and outputs](#inputs-and-outputs)) and does not
claim Metaschema conformance. It checks `#` link targets for its own reason: it must resolve each
one to a DocBook `linkend`, or retain a declared unresolved component reference for the composer.
Unresolved targets fail at the declared resolution boundary; final assembled output must have none.
This is not a substitute for validation.

Consequences decided on 9 December 2026:

- **Long unbroken values.** An element directly printing a non-markup scalar value carries a `role`
  naming its Metaschema datatype. Whether and where long values may break is a publication-profile
  rule keyed on that role. The library inserts no break characters and computes no widths.
- **Very long values.** The library sets no length limit. A publisher that cannot lay out a value
  within its resources reports that as a diagnostic; see [Preservation](#preservation).
- **Security markings.** Classifications declared in OSCAL reach the publication through DocBook
  `security` names and a marking table. A publisher that cannot honor a marked control or part
  must fail explicitly; it cannot silently drop the scope. A marking scheme, host policy and the
  publisher handle any explicitly authorized effective-scope changes. See
  [Security markings](markings.md).
- **Embedded base64.** Its representation will be decided separately. Until then the preservation
  rule below stands.
- **List layout.** Deeply nested `variablelist`s can collapse to zero width in DocBook XSL's default
  FO list layout: in a full SP 800-53 rev5 preview, 98 pages printed blank. The documented
  `variablelist.as.blocks` parameter ("If you have long terms, proper list markup in the FO case may
  produce unattractive lists.", DocBook XSL 1.79.2 reference) belongs in the publication profile.
  The library emits no `<?dbfo?>` processing instructions.

<!-- @section Preservation @description Defines source-value accounting and separates content fidelity from lexical JSON recovery. -->

## Preservation

“Unopinionated” means no silent source changes, invented facts or unexplained omissions. It does
not mean that every source flag must be printed as a labelled field. OSCAL and DocBook have
different vocabularies, so representational rules must be documented, versioned and tested.
The preview's earlier print-every-occurrence rule is superseded by complete accounting across
the delivery. One mapping applies to every model: the [native DocBook mapping](mapping.md), where
each construct takes the DocBook element whose definition matches NIST's description.

Every supported source occurrence must retain its value, context and multiplicity. Preserve
array order. Derive structural ordering from explicit model definitions and a documented
mapping; JSON object-key order must not drive layout. Preserve complete identifiers, URIs,
timestamps and base64 content. A byte count cannot replace an embedded value. Distinguish
`false`, `0`, empty strings, empty containers and null wherever the selected schema permits them.

Do not silently truncate long content or reject it merely because a particular PDF engine has
layout limits. A technical resource limit must produce a precise diagnostic rather than an
apparently successful partial document. Unknown properties and unsupported populated constructs
must be rejected or handled by an explicitly documented preservation rule.

Nonprinted occurrences remain in the retained source snapshot and are accounted for by an explicit
carrier; base64 and long values are not replaced by summaries in that snapshot. The source digest
binds every pointer and source range to the correct revision. Visible labels and abbreviations are
derived presentation with their source and rule recorded, not substitute authored values.

DocBook and the map do not promise reconstruction of original JSON bytes, whitespace, member
order, escape spelling or numeric spelling. When JSON text is supplied, the delivery retains those
original bytes separately; its identity is their digest. Input handling must avoid silently losing
numeric precision or accepting duplicate keys with ambiguous values. A future structured-object
input mode must define its snapshot representation explicitly rather than imply original bytes exist.

OSCAL rich text is rendered semantically (decided 9 December 2026): supported Markdown becomes
native DocBook elements, and the exact source Markdown string is retained through the digest-bound
source snapshot. A compact map can reference it without duplicating it. This guarantees semantic
fidelity in the DocBook, not recovery of the original delimiters. Markup the mapping does not support
fails with a source-path diagnostic. This does not
promise arbitrary round trips.

Markdown follows strict standards (decided 9 December 2026): the Metaschema markup specification
and NIST's markup XSDs, with NIST's reference parser deciding only where the specification is
silent, and DocBook 5.0 deciding what output is valid. Raw HTML, hard line breaks, thematic breaks
and image titles fail until a representation is deliberately decided; NIST's published content uses
none of them except one upstream conversion defect. The [markup mapping](markup.md) lists every
rule, its source and each failure. Known failures such as SC-11's unsupported raw HTML and SA-24's
missing internal target remain explicit failures in the neutral path. This revision adds no permissive
override. A caller transformation must produce a separately identified input and preserve its own
provenance; an additional faithful mapping requires a reviewed mapping-version change.

<!-- @section Publication composition @description Separates the native mapping's composition from source accounting and physical layout. -->

## Publication composition

The [native mapping](mapping.md) decides what prints and where; nothing else selects, groups or
reorders fields. Labels are NIST formal names and order follows the model. Each machine-oriented
identifier becomes its element's `xml:id` rather than printed text, and remains editable through its
source binding. The mapping adds no property table, caption or label that no NIST formal name
supplies. The mapping version is a declared input.

Unresolved assignment/selection placeholders are visibly distinct from assigned values. Generated
brackets, labels and resolved insert text have separate provenance from the authored Markdown and
parameter values. Every insert occurrence has its own retained anchor and source range, including
repeated references to the same parameter. The edit target for an insert token and the edit target for
its parameter are distinct; [Insert bindings](editor-bindings.md#insert-bindings) defines the boundary.

DocBook `info` carries the supported source-backed title, version and authored dates, with publisher,
authorship and legal notices only where an explicit source mapping or caller input supplies them.
Do not infer a publisher from an arbitrary party or invent a legal notice. Preserve source UUIDs in
the binding/source delivery; an object's own UUID is its element's `xml:id`, not printed text. The
publisher's PDF metadata and cover must be checked against the chosen front-matter mapping.

Authored publication dates, source modification dates and a publication/build date are separate
facts. A publication job's date is an explicit caller input, or is omitted where permitted. Neither the
current clock nor an epoch fallback supplies a missing date. An explicitly dated test fixture is not
production evidence. Identical declared inputs, including any supplied date, remain reproducible.

OSCAL Ops may assemble authored content with generated components. The portable result must
declare its book/component mode, namespace, exports, references and source bindings. Authored
content has its own producer/source identity and bindings, for example a declared `authored` origin;
it is not assigned an invented OSCAL pointer. The composer checks global ID uniqueness, preserved
markings and links across both origins before publishing. See [Composition](editor-bindings.md#composition).

<!-- @section Authoritative structure @description Separates source-model facts from DocBook mapping and downstream visual design. -->

## Authoritative structure

Model structure comes from the pinned metadata graph, which carries the formal model
relationships, sequence, cardinalities, datatypes and constraints from the NIST Metaschema
definitions. The projection derives JSON member names, choice membership and value keys. It derives
identifier anchors and references from unconditional `index` and `index-has-key` constraints and
evaluates no other Metapath. Constructs that would change the JSON shape but are not interpreted
fail projection. A test checks the projection against the NIST JSON Schema locked in this
repository. None of these define a canonical DocBook publication layout. A maintained mapping
must make the necessary DocBook decisions while retaining the source relationships and values.
The mapping is generic by construct kind and datatype, plus a small, versioned table of explicit
per-definition rules (decided 9 December 2026). It never suppresses, groups or reorders content
beyond what is documented.

The existing source-bundle generator predates the metadata-package decision. It verifies and
retains pinned NIST definitions but does not establish a DocBook mapping. Its vendored JSON Schema
now serves as the independent cross-check for the projection; whether the rest of the bundle is
retired is still to be decided. Model constructs that the
mapping does not support must fail explicitly.

<!-- @section Scalar mapping @description Records the source authorities, element choices and fidelity requirements for directly printed scalar values. -->

## Scalar mapping

NIST defines the datatype and meaning of each OSCAL field. The declared mapping selects a DocBook
5.0 element that fits that meaning and is valid in its document context. The element directly
printing the value carries the canonical Metaschema datatype in its `role`, as specified under
[Responsibilities](#responsibilities). [NIST Metaschema datatypes](https://pages.nist.gov/metaschema/specification/datatypes/),
[DocBook 5.0 conformance](https://docs.oasis-open.org/docbook/specs/docbook-5.0-spec-os.html#s.conformance).

The projection resolves the six deprecated datatype names using NIST's pinned alias table. The
descriptor carries the canonical name. The metadata graph retains the release's original spelling
and source link, and its datatype bindings expose the preferred spelling as `preferredName`.
The projection rejects unsupported datatypes. [NIST `datatype-normalize`](https://github.com/usnistgov/metaschema-xslt/blob/04a4a4cd276c765a9c0bfd0e9a55ed0980e0adef/src/common/datatypes.xsl#L12-L33).

- **IP addresses.** Render both `ip-v4-address` and `ip-v6-address` as `systemitem` with
  `class="ipaddress"`, the corresponding datatype role and the authored address text.
  [DocBook `systemitem`](https://tdg.docbook.org/tdg/5.0/systemitem.html).
- **Dates and timestamps.** Preserve the authored string, including any offset and fractional
  seconds. Use `pubdate` when the declared mapping supplies the document's authored publication
  timestamp in DocBook metadata. Present the source modification timestamp and a system's
  authorization date as separately labelled values when printed. The publication job date remains
  a separate fact under [Publication composition](#publication-composition).
  [DocBook `pubdate`](https://tdg.docbook.org/tdg/5.0/pubdate.html),
  [NIST OSCAL publication and modification timestamps](https://github.com/usnistgov/OSCAL/blob/4f02dac6f698efda387cc5f55bc99581eaf494b6/src/metaschema/oscal_metadata_metaschema.xml#L992-L1010),
  [NIST SSP `date-authorized`](https://github.com/usnistgov/OSCAL/blob/4f02dac6f698efda387cc5f55bc99581eaf494b6/src/metaschema/oscal_ssp_metaschema.xml#L378-L381).
- **Booleans and integers.** Write booleans as `true` or `false`. For a directly printed JSON number,
  use the original number token retained by the JSON reader. Use the existing value element if it
  can carry the datatype role on that value, or use `phrase` where an inline wrapper is needed.
  [NIST Metaschema booleans](https://pages.nist.gov/metaschema/specification/datatypes/#boolean),
  [DocBook `phrase`](https://tdg.docbook.org/tdg/5.0/phrase.html).

Datatype recognition is implemented in the projection. The output rules above apply to the planned
neutral renderer. The preview currently converts parsed JavaScript numbers to text, which can
change the printed value. For example, it prints `9007199254740992` for `9007199254740993`. The JSON
reader already retains the exact token. [JSON reader](../src/json-text.mjs).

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
| Publication style identity             | Separately selected physical presentation rules.                                                    |
| Binding format and metadata artifact identity | Map decoding, exact schema-use lookup and interpretation of build-local graph IDs.                |
| Source document and composition namespace | Exact content revision and the scope of stable anchors across combined producers.                |
| DocBook target version                 | Vocabulary/schema used to validate the output.                                                      |
| Generator, dependency lock and runtime | Rebuildable implementation and toolchain identities.                                                |

Do not infer a Metaschema language release from an OSCAL version. The initial source pack records
OSCAL v1.2.3, module model version 1.2.3, the declared namespace and the upstream compiler commit
separately. Supporting a new release requires a deliberate source lock and compatibility checks.

<!-- @section Defence alignment @description Records how the project follows Defence technical-publication principles, with verified quotations. -->

## Alignment with DEF(AUST)IPS-5630

The project follows the publishing principles of DEF(AUST)IPS-5630, Edition 2 AL0 (March 2026)
(decided 9 December 2026). OSCAL remains the authored format; this does not adopt S1000D. The
quotations below were checked against the [official PDF](https://www.defence.gov.au/sites/default/files/2024-12/DEFENCE-AUST-IPS-5630.pdf)
on 9 December 2026.

| Paragraph | Text                                                                                                                                                                                                                        | How this project applies it                                                                                                                                                                                        |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2.14      | Source XML, authoring, presentation stylesheets and software tools are separate aspects: "XML focuses on content, not formatting. Presentation stylesheets apply layout and design (styles, headers, footers, fonts) after authoring." | The library emits content only. Layout belongs to the publication profile and publisher ([Responsibilities](#responsibilities)).                                                                                     |
| 2.18–2.19 | Business rules cover "the structure, format, data exchange, … data creation rules"; "BREX enables automated checks to ensure content complies with agreed BR".                                                               | The [business rules register](business-rules.md) records every decision with its layer, quoted authority and enforcing tests. A test keeps it consistent with the tests, documents and diagnostic codes it names; DocBook RNG and Schematron validation checks the output. |
| 10.12     | "deliverables are tool set agnostic and not locking the Commonwealth into specific tools."                                                                                                                                 | Output is standard DocBook 5.0 that stock DocBook XSL can process, with no dependency on Sheetfed or OSCAL Ops.                                                                                                      |
| 10.14     | Deliverables include "the associated schema files", "the tagging conventions document or BRDPs, which describes what tags were used where and why", and "all stylesheets and filters used".                            | Pinned, digest-checked schemas and sources; the mapping documents record each tag choice and its authority; publication profiles stay separate, versioned artifacts.                                                 |
| 10.17     | The supplier is responsible for content "XML compliant to the specified schema"; the publication is then checked to conform "to the correct format and layout".                                                            | Source validity is established before transpilation ([Responsibilities](#responsibilities)). Output schema validity and assessment of the presentation are separate evidence.                                      |

<!-- @section Acceptance @description Defines correctness and reproducibility gates beyond deterministic output. -->

## Acceptance gates

1. Validate input against its explicitly selected, unmodified NIST schema from the pinned package.
2. Take structure from the pinned metadata graph, never from Ops-generated assets.
3. Account for every supported source occurrence exactly once as direct, semantic or carried; retain
   the exact source snapshot and validate every pointer. The complete delivery preserves every value.
4. Validate output against a pinned DocBook schema and its applicable constraints.
5. Check identifiers/references and fail with source paths where a required mapping is unsupported.
6. Keep existing identified control, part and parameter anchors stable under unrelated insertions
   and array reorderings within their declared identity scope. Test scope/collision handling and
   anonymous fallback limits; do not promise stable anonymous identities from an ordinal alone.
7. Give each insert a retained inline anchor, a precise decoded-source range and a distinct resolved
   target. Repeated inserts remain separately selectable and placeholders remain visibly unresolved.
8. Resolve every editor binding to both its definition and use-site against the exact pinned metadata
   artifact, retaining context-dependent cardinalities, requirements and JSON/Metaschema divergences.
9. Prove each direct anchor survives exactly once through supported DocBook processing. Carried fields
   name existing acyclic ancestors and do not claim independent page regions. Sheetfed's adapter checks
   expected editable regions after layout; XML/FO ID survival alone does not prove a page region exists.
10. Test AC-2, a component-definition and an SSP against the native mapping's tables: each construct
    in its mapped DocBook element, NIST formal names as labels, model order, inline parameter inserts,
    every machine-oriented identifier as an `xml:id` and complete accounting. Check source-backed
    `info` and declared publication dates independently.
11. Reject unrepresentable marking scopes, unresolved links and unsupported content with located
    diagnostics. Test marked controls/parts, full-book and mixed-origin component assembly; no silent loss.
12. Decode compact and readable map encodings to the same data, and record map, XML and layout-index
    sizes separately. Measure timing, page count, memory, text loss, missing regions and markings in
    publisher acceptance runs; no numerical budgets or successful measurements are invented here.
13. Produce byte-identical DocBook, maps and accounting from identical exact source inputs and declared
    mapping/toolchain identities, independently of locale, working directory and undeclared clocks.
    Source reserialization may change its byte digest even when semantic layout is unaffected.
14. Exercise independent consumer installation and each advertised model/release combination.

Source coverage, semantic correctness, schema validity and repeatability are separate evidence.
Passing one does not establish the others. The [binding acceptance cases](editor-bindings.md#acceptance)
make these requirements concrete. Preview measurements are design evidence, not production test
coverage; running the existing foundation checks does not establish these new gates.
