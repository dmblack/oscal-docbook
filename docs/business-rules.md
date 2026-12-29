<!-- @section Business rules @description Lists every recorded transpilation decision, its layer, authority and enforcement. Generated from rules/business-rules.json; do not edit. -->

# oscal-docbook business rules

Register version 6, 2026-12-28. Generated from [rules/business-rules.json](../rules/business-rules.json) by
[scripts/render-business-rules.mjs](../scripts/render-business-rules.mjs); edit the register, not this file.

Each rule is one recorded decision, after the business rules decision points of DEF(AUST)IPS-5630
paragraphs 2.18 to 2.22. Rule IDs are stable, and diagnostics cite them through their codes. This
register is also the tagging conventions record that paragraph 10.14 e asks for: what is used where, and why.

Decided: 65. Proposed: 0. Open: 1. Deferred: 1.

## Layers

- **Standards.** Rules the governing standards already mandate: NIST OSCAL and Metaschema, DocBook 5.0, XML 1.0 and JSON. This project restates and enforces them; it cannot change them. Basis: [DEF(AUST)IPS-5630 Edition 2 AL0](https://www.defence.gov.au/sites/default/files/2024-12/DEFENCE-AUST-IPS-5630.pdf), paragraph 2.22 a (standard): “Default Business Rules provided by the specification that define mandatory requirements of a project.” (quote checked 2026-12-09)
- **Library decisions.** Decisions oscal-docbook makes once for every user of the library: the versioned mapping and its failures. Basis: [DEF(AUST)IPS-5630 Edition 2 AL0](https://www.defence.gov.au/sites/default/files/2024-12/DEFENCE-AUST-IPS-5630.pdf), paragraph 2.22 b (standard): “Business Rules that convey the decisions that are global to all actors and communities involved in Defence projects” (quote checked 2026-12-09)
- **Delegated decisions.** Decisions this library deliberately leaves to the layer that owns them: the caller preparing the source, the publication profile, the publisher or the consumer. Each records where the decision belongs and what oscal-docbook does not do. Basis: [DEF(AUST)IPS-5630 Edition 2 AL0](https://www.defence.gov.au/sites/default/files/2024-12/DEFENCE-AUST-IPS-5630.pdf), paragraph 2.22 c (standard): “The remaining BRDP form the third layer of BR and are for the external communities to complete.” (quote checked 2026-12-09)

## Owners

- **NIST:** NIST OSCAL, its Metaschema definitions and JSON Schemas.
- **DocBook:** The DocBook 5.0 schemas and DocBook XSL 1.79.2.
- **W3C:** XML 1.0.
- **IETF:** JSON (RFC 8259).
- **oscal-docbook:** This library.
- **caller:** Whoever prepares and supplies the OSCAL source.
- **publication profile:** Stylesheet settings and customizations chosen by whoever publishes.
- **publisher:** DocBook XSL, FOP, Sheetfed or another formatter.
- **consumer:** An application using the output, such as the OSCAL Ops Document Editor.
- **marking scheme:** A portable module applying one marking scheme, chosen by the consumer.
- **host policy:** The installation's policy that approves marking text.

## Summary

| Rule | Title | Layer | Owner | Status |
| --- | --- | --- | --- | --- |
| [scope.layers](#scopelayers) | Each concern belongs to the layer that owns it | Library decisions | oscal-docbook | Decided |
| [source.metaschema-package](#sourcemetaschema-package) | OSCAL facts come only from the pinned metadata package | Library decisions | oscal-docbook | Decided |
| [source.structure-projection](#sourcestructure-projection) | Unsupported JSON-shaping constructs fail projection | Library decisions | oscal-docbook | Decided |
| [source.datatype-aliases](#sourcedatatype-aliases) | Datatype projection uses NIST's canonical names | Library decisions | oscal-docbook | Decided |
| [source.json-schema](#sourcejson-schema) | Input is validated against the unmodified NIST JSON Schema | Standards | NIST | Decided |
| [source.pure-nist](#sourcepure-nist) | NIST rules are applied exactly, including known defects | Library decisions | oscal-docbook | Decided |
| [source.metaschema-constraints](#sourcemetaschema-constraints) | Full OSCAL validation happens before transpilation | Delegated decisions | caller | Decided |
| [source.json-syntax](#sourcejson-syntax) | Input is well-formed JSON | Standards | IETF | Decided |
| [source.json-encoding](#sourcejson-encoding) | Input is UTF-8 | Standards | IETF | Decided |
| [source.json-duplicate-keys](#sourcejson-duplicate-keys) | Duplicate member names fail | Library decisions | oscal-docbook | Decided |
| [source.json-numbers](#sourcejson-numbers) | Numbers keep their exact lexemes | Library decisions | oscal-docbook | Decided |
| [source.json-depth-limit](#sourcejson-depth-limit) | Nesting depth has a stated limit | Library decisions | oscal-docbook | Decided |
| [output.docbook-5.0](#outputdocbook-50) | Output is valid DocBook 5.0 that DocBook XSL 1.79.2 processes | Standards | DocBook | Decided |
| [output.xml-characters](#outputxml-characters) | Characters XML 1.0 cannot carry fail | Standards | W3C | Decided |
| [output.text-exact](#outputtext-exact) | Text and attribute values are serialized without change | Library decisions | oscal-docbook | Decided |
| [output.deterministic](#outputdeterministic) | Same input, same output | Library decisions | oscal-docbook | Decided |
| [output.datatype-role](#outputdatatype-role) | Plain values carry their datatype as a role | Library decisions | oscal-docbook | Decided |
| [output.no-processing-instructions](#outputno-processing-instructions) | No formatter processing instructions | Library decisions | oscal-docbook | Decided |
| [preserve.every-occurrence](#preserveevery-occurrence) | Every source occurrence is preserved and accounted for | Library decisions | oscal-docbook | Decided |
| [preserve.source-bundle](#preservesource-bundle) | The delivery includes digest-bound exact source | Library decisions | oscal-docbook | Decided |
| [preserve.no-length-limit](#preserveno-length-limit) | No length limit in the library | Library decisions | oscal-docbook | Decided |
| [preserve.base64](#preservebase64) | Representation of embedded base64 | Library decisions | oscal-docbook | Deferred |
| [markup.semantic](#markupsemantic) | Rich text becomes native DocBook and retains its exact source | Library decisions | oscal-docbook | Decided |
| [markup.authorities](#markupauthorities) | Markup follows NIST's specification, then its reference parser, then DocBook | Standards | NIST | Decided |
| [markup.raw-html](#markupraw-html) | Raw HTML fails | Library decisions | oscal-docbook | Decided |
| [markup.hard-break](#markuphard-break) | Hard line breaks fail | Library decisions | oscal-docbook | Decided |
| [markup.thematic-break](#markupthematic-break) | Thematic breaks fail | Library decisions | oscal-docbook | Decided |
| [markup.image-title](#markupimage-title) | Image titles fail | Library decisions | oscal-docbook | Decided |
| [markup.link-reference](#markuplink-reference) | Reference links fail | Standards | NIST | Decided |
| [markup.table-cells](#markuptable-cells) | Rows wider than their header fail | Library decisions | oscal-docbook | Decided |
| [markup.code-info](#markupcode-info) | Text after a fence language fails | Library decisions | oscal-docbook | Decided |
| [markup.docbook-content](#markupdocbook-content) | Content DocBook cannot hold fails | Standards | DocBook | Decided |
| [markup.inserts](#markupinserts) | Inserts are exact, named, and resolved by the caller | Library decisions | oscal-docbook | Decided |
| [markup.line-blocks](#markupline-blocks) | markup-line stays inline | Standards | NIST | Decided |
| [markup.unsupported](#markupunsupported) | Unmapped Markdown constructs fail | Library decisions | oscal-docbook | Decided |
| [mapping.generic](#mappinggeneric) | Content mappings are explicit, named and versioned | Library decisions | oscal-docbook | Decided |
| [mapping.scalar-elements](#mappingscalar-elements) | Scalar elements reflect the meaning of the OSCAL field | Library decisions | oscal-docbook | Decided |
| [mapping.scalar-value-text](#mappingscalar-value-text) | Printed scalars preserve the authored value | Library decisions | oscal-docbook | Decided |
| [mapping.items-variablelist](#mappingitems-variablelist) | Fields and untitled assemblies are variablelist entries | Library decisions | oscal-docbook | Decided |
| [mapping.flat-records-segmentedlist](#mappingflat-records-segmentedlist) | Repeated flat records are segmentedlists | Library decisions | oscal-docbook | Decided |
| [mapping.properties-visible](#mappingproperties-visible) | Properties are accounted for even without a separate printed table | Library decisions | oscal-docbook | Decided |
| [mapping.label-attribute](#mappinglabel-attribute) | Presentation labels retain their property provenance | Library decisions | oscal-docbook | Decided |
| [mapping.unwrapped-prose](#mappingunwrapped-prose) | Unwrapped prose does not need a caption solely for ownership | Library decisions | oscal-docbook | Decided |
| [mapping.native-docbook](#mappingnative-docbook) | Each OSCAL construct maps to the DocBook element whose definition matches it | Library decisions | oscal-docbook | Decided |
| [mapping.reference-text](#mappingreference-text) | A reference to an untitled object holds its authored value | Library decisions | oscal-docbook | Decided |
| [identity.pointer-ids](#identitypointer-ids) | Region IDs use scoped source identity while pointers remain addresses | Library decisions | oscal-docbook | Decided |
| [identity.id-prefix](#identityid-prefix) | Composition namespaces prevent generated ID collisions | Library decisions | oscal-docbook | Decided |
| [identity.fo-kept](#identityfo-kept) | Selectable regions retain their IDs through the publisher | Library decisions | oscal-docbook | Decided |
| [identity.generated-provenance](#identitygenerated-provenance) | Generated text is recorded with its origin | Library decisions | oscal-docbook | Decided |
| [identity.insert-bindings](#identityinsert-bindings) | Each parameter insert has a selectable source occurrence | Library decisions | oscal-docbook | Decided |
| [identity.schema-bindings](#identityschema-bindings) | Bindings identify the pinned definition and its use occurrence | Library decisions | oscal-docbook | Decided |
| [identity.map-format](#identitymap-format) | The binding map is compact, versioned and source-bound | Library decisions | oscal-docbook | Decided |
| [identity.composition](#identitycomposition) | Composition declares whole documents, components and authored bindings | Library decisions | oscal-docbook | Decided |
| [identity.durable](#identitydurable) | Durable editing identity belongs to the consumer | Delegated decisions | consumer | Decided |
| [identity.unprinted-reported](#identityunprinted-reported) | The consumer reports mapped elements that did not print | Delegated decisions | consumer | Decided |
| [links.resolve-or-fail](#linksresolve-or-fail) | Internal links resolve, or print as authored and are reported | Library decisions | oscal-docbook | Decided |
| [markings.declared-classification](#markingsdeclared-classification) | Declared classifications reach DocBook as security names | Library decisions | oscal-docbook | Decided |
| [markings.handling-from-request](#markingshandling-from-request) | Handling markings come from the publication request | Delegated decisions | caller | Decided |
| [markings.scheme-module](#markingsscheme-module) | A portable module applies the marking scheme | Delegated decisions | marking scheme | Decided |
| [markings.host-approval](#markingshost-approval) | Host policy approves every marking text | Delegated decisions | host policy | Decided |
| [markings.page-highest](#markingspage-highest) | Each page shows the highest marking printed on it | Delegated decisions | publisher | Decided |
| [markings.portion](#markingsportion) | Marked content carries a portion marking | Delegated decisions | publisher | Decided |
| [markings.scheme-rules](#markingsscheme-rules) | Inheritance, page floor, portion format and request conflicts | Delegated decisions | marking scheme | Open |
| [presentation.variablelist-blocks](#presentationvariablelist-blocks) | Variablelist layout is a publication-profile setting | Delegated decisions | publication profile | Decided |
| [presentation.suppressed-elements](#presentationsuppressed-elements) | The publication profile decides whether suppressed elements print | Delegated decisions | publication profile | Decided |
| [presentation.long-values](#presentationlong-values) | Breaking long values is a publication-profile setting | Delegated decisions | publication profile | Decided |
| [presentation.resource-limits](#presentationresource-limits) | Resource limits are the publisher's | Delegated decisions | publisher | Decided |

## Scope

### scope.layers

**Each concern belongs to the layer that owns it.** oscal-docbook owns the declared content mapping, source accounting and portable editor bindings. The caller owns full OSCAL validation and assembly choices; the publication profile and publisher own visual layout and resource limits; consumers own persistent identity reconciliation. The content mapping is separate from visual layout.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, Sheetfed review and contract-first revision accepted 9 December 2026; docs/editor-bindings.md, Contract status (decision)
  - Historical register version 2, Prior contract statement, revised in register version 3: oscal-docbook handles only transpilation. Source validation, presentation, layout, resource limits and editing identity belong to the caller, publication profile, publisher or consumer, and the library does not take them on even where it could. (decision)
  - [DEF(AUST)IPS-5630 Edition 2 AL0](https://www.defence.gov.au/sites/default/files/2024-12/DEFENCE-AUST-IPS-5630.pdf), paragraph 2.14 c (standard): “XML focuses on content, not formatting. Presentation stylesheets apply layout and design (styles, headers, footers, fonts) after authoring.” (quote checked 2026-12-09)
  - Project decision, docs/contract.md, Responsibilities (decision)
  - Historical register version 4, Prior statement, revised in register version 5: oscal-docbook owns the declared content mapping, source accounting and portable editor bindings. The caller owns full OSCAL validation and assembly choices; the publication profile and publisher own visual layout and resource limits; consumers own persistent identity reconciliation. A named readable content mapping is separate from visual layout. (decision)
- **Not yet enforced:** Review the Responsibilities table and binding acceptance gates; production transpilation, composition and publisher checks remain unimplemented.
- **See:** [docs/contract.md\#responsibilities](contract.md#responsibilities)

## Source

### source.metaschema-package

**OSCAL facts come only from the pinned metadata package.** Model structure, datatypes and the NIST JSON Schema come from an exactly pinned release of oscal-metaschema-typescript, never from OSCAL Ops outputs or other derived sources.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, docs/contract.md, Inputs and outputs; AGENTS.md (decision)
- **Enforced by:**
  - [test/structure.test.mjs](../test/structure.test.mjs): projects the same JSON shape, datatypes and formal names as the pinned NIST JSON Schema
  - [test/validation.test.mjs](../test/validation.test.mjs): loads the schema only when its bytes and id match the package provenance
- **See:** [docs/contract.md\#inputs-and-outputs](contract.md#inputs-and-outputs)

### source.structure-projection

**Unsupported JSON-shaping constructs fail projection.** The projection reads JSON member names, choices, value keys and identifier indexes from the metadata graph and evaluates no other Metapath. A construct that would change the JSON shape but is not interpreted fails.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, docs/contract.md, Authoritative structure (decision)
- **Enforced by:**
  - [test/structure.test.mjs](../test/structure.test.mjs): fails explicitly on JSON-shaping constructs it does not interpret
  - [test/structure.test.mjs](../test/structure.test.mjs): derives identifier anchors and references from unconditional index constraints
- **See:** [docs/contract.md\#authoritative-structure](contract.md#authoritative-structure)

### source.datatype-aliases

**Datatype projection uses NIST's canonical names.** The projection resolves NIST's six deprecated datatype names to their canonical spellings on descriptors. The metadata graph retains its original spellings and source links. The projection rejects datatypes outside its supported set.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-15.
- **Basis:**
  - [NIST metaschema-xslt](https://github.com/usnistgov/metaschema-xslt/blob/04a4a4cd276c765a9c0bfd0e9a55ed0980e0adef/src/common/datatypes.xsl#L12-L33), Pinned datatype-normalize function and deprecation-map (reference)
- **Enforced by:**
  - [test/structure.test.mjs](../test/structure.test.mjs): projects scalar datatypes under their canonical names
  - [test/structure.test.mjs](../test/structure.test.mjs): projects SSP and component-definition scalar fields and flags
  - [test/structure.test.mjs](../test/structure.test.mjs): fails explicitly on JSON-shaping constructs it does not interpret
- **See:** [docs/contract.md\#scalar-mapping](contract.md#scalar-mapping)

### source.json-schema

**Input is validated against the unmodified NIST JSON Schema.** Input is validated against the NIST JSON Schema shipped in the pinned package, after checking its digest and identifier. Every violation is reported with its JSON Pointer.

- **Layer:** Standards. **Owner:** NIST. **Status:** Decided 2026-12-09.
- **Basis:**
  - [DEF(AUST)IPS-5630 Edition 2 AL0](https://www.defence.gov.au/sites/default/files/2024-12/DEFENCE-AUST-IPS-5630.pdf), paragraph 10.17 (standard): “XML compliant to the specified schema” (quote checked 2026-12-09)
- **Enforced by:**
  - [test/validation.test.mjs](../test/validation.test.mjs): accepts a minimal valid catalog
  - [test/validation.test.mjs](../test/validation.test.mjs): reports every violation with a JSON Pointer
  - [test/validation.test.mjs](../test/validation.test.mjs): treats prototype-like member names as data rather than schema bypasses
- **See:** [docs/contract.md\#inputs-and-outputs](contract.md#inputs-and-outputs)

### source.pure-nist

**NIST rules are applied exactly, including known defects.** The library neither adds nor relaxes OSCAL rules, even for known upstream defects. Defects are documented and their observed behavior is pinned in tests.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, docs/contract.md, Inputs and outputs; AGENTS.md (decision)
- **Enforced by:**
  - [test/validation.test.mjs](../test/validation.test.mjs): applies the NIST schema exactly, including its known missing required flags (usnistgov/OSCAL\#2312)
  - [test/markup.test.mjs](../test/markup.test.mjs): reads NIST-converted Markdown as CommonMark even where it disagrees with the NIST XML
- **See:** [docs/contract.md\#inputs-and-outputs](contract.md#inputs-and-outputs)

### source.metaschema-constraints

**Full OSCAL validation happens before transpilation.** The caller validates the source against the full OSCAL constraints, including Metaschema allowed-values, index-has-key and is-unique rules (for example with oscal-cli validate), before supplying it. oscal-docbook does not claim Metaschema conformance.

- **Layer:** Delegated decisions. **Owner:** caller. **Status:** Decided 2026-12-09.
- **Basis:**
  - [DEF(AUST)IPS-5630 Edition 2 AL0](https://www.defence.gov.au/sites/default/files/2024-12/DEFENCE-AUST-IPS-5630.pdf), paragraph 10.17 (standard): “The contractor or organisation conducting the work shall be responsible for ensuring that the content document provided is XML compliant to the specified schema” (quote checked 2026-12-09)
  - Project decision, docs/contract.md, Responsibilities (decision)
- **Not yet enforced:** A precondition on the caller; not checked by this library.
- **See:** [docs/contract.md\#responsibilities](contract.md#responsibilities)

### source.json-syntax

**Input is well-formed JSON.** Input must be JSON text as RFC 8259 defines it. Malformed text fails with its position and, where known, its JSON Pointer.

- **Layer:** Standards. **Owner:** IETF. **Status:** Decided 2026-12-09.
- **Diagnostic codes:** `json.control-character`, `json.expected-colon`, `json.expected-delimiter`, `json.expected-name`, `json.invalid-escape`, `json.trailing-content`, `json.unexpected-character`, `json.unexpected-end`, `json.unterminated-string`
- **Basis:**
  - [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259), sections 2-7 (standard)
- **Enforced by:**
  - [test/json-text.test.mjs](../test/json-text.test.mjs): rejects trailing content, invalid literals and excessive nesting precisely
  - [test/json-text.test.mjs](../test/json-text.test.mjs): decodes escapes exactly and keeps lone surrogate escapes for later XML diagnostics
  - [test/json-text.test.mjs](../test/json-text.test.mjs): assigns RFC 6901 pointers in source order
- **See:** [docs/contract.md\#preservation](contract.md#preservation)

### source.json-encoding

**Input is UTF-8.** Byte input is decoded strictly as UTF-8. Malformed bytes fail rather than being replaced.

- **Layer:** Standards. **Owner:** IETF. **Status:** Decided 2026-12-09.
- **Diagnostic codes:** `json.encoding`
- **Basis:**
  - [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259#section-8.1), section 8.1 (standard): “JSON text exchanged between systems that are not part of a closed ecosystem MUST be encoded using UTF-8” (quote checked 2026-12-09)
- **Enforced by:**
  - [test/json-text.test.mjs](../test/json-text.test.mjs): decodes UTF-8 strictly and reports a leading byte-order mark
- **See:** [docs/contract.md\#preservation](contract.md#preservation)

### source.json-duplicate-keys

**Duplicate member names fail.** An object with two members of the same name, including escape-spelled duplicates, fails with both positions, because either value could be the one intended.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Diagnostic codes:** `json.duplicate-key`
- **Basis:**
  - [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259#section-4), section 4 (standard): “When the names within an object are not unique, the behavior of software that receives such an object is unpredictable.” (quote checked 2026-12-09)
- **Enforced by:**
  - [test/json-text.test.mjs](../test/json-text.test.mjs): rejects duplicate member names, including escape-spelled duplicates, with both positions
- **See:** [docs/contract.md\#preservation](contract.md#preservation)

### source.json-numbers

**Numbers keep their exact lexemes.** Numbers are kept as written, without conversion that could lose precision.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, docs/contract.md, Preservation (decision)
- **Enforced by:**
  - [test/json-text.test.mjs](../test/json-text.test.mjs): retains exact number lexemes without precision loss
- **See:** [docs/contract.md\#preservation](contract.md#preservation)

### source.json-depth-limit

**Nesting depth has a stated limit.** Parsing refuses nesting deeper than its configured limit with a precise diagnostic, rather than exhausting the stack.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Diagnostic codes:** `json.depth-limit`
- **Basis:**
  - [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259#section-9), section 9 (standard): “An implementation may set limits on the maximum depth of nesting.” (quote checked 2026-12-09)
- **Enforced by:**
  - [test/json-text.test.mjs](../test/json-text.test.mjs): rejects trailing content, invalid literals and excessive nesting precisely
- **See:** [docs/contract.md\#preservation](contract.md#preservation)

## Output

### output.docbook-5.0

**Output is valid DocBook 5.0 that DocBook XSL 1.79.2 processes.** Output validates against the pinned DocBook 5.0 RELAX NG schema and Schematron rules, and processes without errors through the DocBook XSL 1.79.2 namespaced stylesheets.

- **Layer:** Standards. **Owner:** DocBook. **Status:** Decided 2026-12-09.
- **Diagnostic codes:** `docbook.node-type`, `docbook.root`
- **Basis:**
  - [DEF(AUST)IPS-5630 Edition 2 AL0](https://www.defence.gov.au/sites/default/files/2024-12/DEFENCE-AUST-IPS-5630.pdf), paragraph 10.12 (standard): “deliverables are tool set agnostic and not locking the Commonwealth into specific tools.” (quote checked 2026-12-09)
  - Project decision, docs/contract.md, Inputs and outputs (decision)
- **Enforced by:**
  - [test/markup.test.mjs](../test/markup.test.mjs): produces DocBook that validates and processes with DocBook XSL 1.79.2
  - [test/docbook.test.mjs](../test/docbook.test.mjs): refuses to serialize unrepresentable characters instead of dropping them
- **Still to enforce:** The same check over full transpiled documents, once the transpiler exists.
- **See:** [docs/contract.md\#inputs-and-outputs](contract.md#inputs-and-outputs)

### output.xml-characters

**Characters XML 1.0 cannot carry fail.** A value containing a character outside the XML 1.0 Char production fails with its location instead of being dropped or replaced.

- **Layer:** Standards. **Owner:** W3C. **Status:** Decided 2026-12-09.
- **Diagnostic codes:** `docbook.xml-character`, `markup.xml-character`
- **Basis:**
  - [Extensible Markup Language (XML) 1.0 (Fifth Edition)](https://www.w3.org/TR/xml/#charsets), section 2.2, production \[2\] Char (standard)
- **Enforced by:**
  - [test/docbook.test.mjs](../test/docbook.test.mjs): finds characters XML 1.0 cannot represent
  - [test/docbook.test.mjs](../test/docbook.test.mjs): refuses to serialize unrepresentable characters instead of dropping them
  - [test/markup.test.mjs](../test/markup.test.mjs): follows CommonMark for character references to characters XML cannot carry
- **See:** [docs/markup.md\#what-fails](markup.md#what-fails)

### output.text-exact

**Text and attribute values are serialized without change.** Serialization escapes only what XML requires and changes no character of text or attribute values, including carriage returns and attribute whitespace.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, docs/contract.md, Preservation (decision)
- **Enforced by:**
  - [test/docbook.test.mjs](../test/docbook.test.mjs): serializes text and attributes without changing any character
- **See:** [docs/contract.md\#preservation](contract.md#preservation)

### output.deterministic

**Same input, same output.** The same exact source, declared mapping, composition inputs and toolchain produce byte-identical DocBook, compact map, accounting and source-bundle evidence independently of locale, working directory or wall-clock time. Content layout does not depend on incidental JSON object-key order; exact source digests correctly change when original bytes change.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, Sheetfed review and contract-first revision accepted 9 December 2026; docs/editor-bindings.md, Contract status (decision)
  - Historical register version 2, Prior contract statement, revised in register version 3: The same declared inputs and toolchain produce byte-identical DocBook, source map and accounting, independently of locale, working directory, timestamps or incidental object-key order. (decision)
  - Project decision, docs/contract.md, Acceptance gates, gate 6 (decision)
- **Enforced by:**
  - [test/docbook.test.mjs](../test/docbook.test.mjs): serializes a complete DocBook 5.0 document deterministically
  - [test/structure.test.mjs](../test/structure.test.mjs): produces deterministic descriptors with readable identities independent of graph node ids
- **Still to enforce:** Repeat full transpilation and packaging under independent environments; existing serializer and structure tests establish only their component behavior.
- **See:** [docs/contract.md\#acceptance-gates](contract.md#acceptance-gates)

### output.datatype-role

**Plain values carry their datatype as a role.** The element directly rendering a non-markup scalar value carries a role naming its Metaschema datatype, so a publication profile can style values without the library inserting break characters or computing widths. Carried fields obtain their datatype through the pinned schema binding and do not require a separate printed element.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, Sheetfed review and contract-first revision accepted 9 December 2026; docs/editor-bindings.md, Contract status (decision)
  - Historical register version 2, Prior contract statement, revised in register version 3: The element containing each non-markup scalar value carries a role naming its Metaschema datatype, so a publication profile can style values, such as allowing long ones to break, without the library inserting break characters or computing widths. (decision)
  - OSCAL Ops commit 4746403, fix: wrap long scalar values in native publications (lesson)
  - Project decision, docs/contract.md, Responsibilities (decision)
- **Not yet enforced:** Transpiler tests for direct values and carried bindings; the planned rules checker.
- **See:** [docs/contract.md\#responsibilities](contract.md#responsibilities)

### output.no-processing-instructions

**No formatter processing instructions.** Output contains no stylesheet processing instructions such as \<?dbfo?\> or \<?dbhtml?\>. Presentation choices belong in the publication profile.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, docs/contract.md, Responsibilities (decision)
- **Not yet enforced:** The planned rules checker.
- **See:** [docs/contract.md\#responsibilities](contract.md#responsibilities)

## Preservation

### preserve.every-occurrence

**Every source occurrence is preserved and accounted for.** Every supported source occurrence, including permitted empty values and containers, retains its value, context and multiplicity. The accounting assigns each occurrence a direct rendering, a documented semantic rendering, or an explicit carriedBy relation to a printed owner. A carried field remains available through the digest-bound exact source and binding map. The mapping need not print every occurrence as text: an occurrence it represents semantically, such as an identifier that becomes an xml:id, is accounted as semantic. Silent omission, undeclared summarization and source repair remain forbidden.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, Sheetfed review and contract-first revision accepted 9 December 2026; docs/editor-bindings.md, Contract status (decision)
  - Historical register version 2, Prior contract statement, revised in register version 3: Every populated OSCAL occurrence (assembly instance, flag and field instance) is printed exactly once, with no editorial suppression, summarization or concealed identifiers. An accounting record proves it. (decision)
  - Project decision, docs/contract.md, Preservation; AGENTS.md (decision)
  - OSCAL Ops docs/sheetfed-mvp.md (commit 5c76cdf), Source preparation and native output (lesson): “Every original occurrence is printed or explicitly policy-suppressed.” (quote checked 2026-12-09)
  - Historical register version 4, Prior statement, revised in register version 5: Every supported source occurrence, including permitted empty values and containers, retains its value, context and multiplicity. The accounting assigns each occurrence a direct rendering, a documented semantic rendering, or an explicit carriedBy relation to a printed owner. A carried field remains available through the digest-bound exact source and binding map. A readable mapping need not print every field; silent omission, undeclared summarization and source repair remain forbidden. (decision)
- **Not yet enforced:** Production occurrence accounting must prove coverage, valid carriers and exact source recovery. The historical SP 800-53 rev5 preview counted 161,449 owners under the superseded print-everything proposal; that observation does not enforce the revised contract.
- **See:** [docs/editor-bindings.md\#source-occurrences-and-regions](editor-bindings.md#source-occurrences-and-regions)

### preserve.source-bundle

**The delivery includes digest-bound exact source.** The delivery retains the exact supplied OSCAL source bytes, including original Markdown and embedded values, and binds them by digest to the map and accounting. Carried pointers and source spans resolve within that exact snapshot. A map without its matching source is not a complete editable delivery; preserving the source does not authorize undocumented changes to rendered meaning.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, Sheetfed review and contract-first revision accepted 9 December 2026; docs/editor-bindings.md, Contract status (decision)
- **Not yet enforced:** Production bundle and digest verification, wrong-source rejection and complete pointer/span recovery checks; wire formats and API signatures remain design work.
- **See:** [docs/editor-bindings.md\#source-preservation](editor-bindings.md#source-preservation)

### preserve.no-length-limit

**No length limit in the library.** The library neither truncates nor rejects long values. A publisher that cannot lay out a value within its resources reports a precise diagnostic.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, docs/contract.md, Preservation and Responsibilities (decision)
- **Not yet enforced:** Transpiler test with a very long value.
- **See:** [docs/contract.md\#preservation](contract.md#preservation)

### preserve.base64

**Representation of embedded base64.** How embedded base64 attachments are represented will be decided separately. Until then the preservation rule stands: the full value is kept and a byte count cannot replace it.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Deferred.
- **Basis:**
  - Project decision, docs/contract.md, Responsibilities (decision)
  - OSCAL Ops commit 92baf00, fix: stop printing base64 attachments in native publications (lesson)
- **Not yet enforced:** Decision outstanding.
- **See:** [docs/contract.md\#responsibilities](contract.md#responsibilities)

## Markup

### markup.semantic

**Rich text becomes native DocBook and retains its exact source.** Supported OSCAL Markdown becomes native DocBook elements with the same meaning when the selected mapping renders it. The exact Markdown remains in the digest-bound source bundle, and map entries identify its source pointer and any sub-string spans without requiring a second full copy of each string in the map.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, Sheetfed review and contract-first revision accepted 9 December 2026; docs/editor-bindings.md, Contract status (decision)
  - Historical register version 2, Prior contract statement, revised in register version 3: Supported OSCAL Markdown becomes native DocBook elements with the same meaning. The exact Markdown string is kept in the sidecar source map, not in the DocBook. (decision)
  - Project decision, docs/contract.md, Preservation (decision)
- **Enforced by:**
  - [test/markup.test.mjs](../test/markup.test.mjs): renders inline constructs with their NIST markup meanings
  - [test/markup.test.mjs](../test/markup.test.mjs): renders multiline blocks as DocBook blocks
- **Still to enforce:** Production source-bundle and span tests; existing markup tests establish semantic rendering only.
- **See:** [docs/markup.md\#mapping](markup.md#mapping)

### markup.authorities

**Markup follows NIST's specification, then its reference parser, then DocBook.** The Metaschema markup specification and NIST's markup XSDs define the syntax and structure. NIST's reference parser decides only where they are silent. DocBook 5.0 decides what output is valid.

- **Layer:** Standards. **Owner:** NIST. **Status:** Decided 2026-12-09.
- **Basis:**
  - [Metaschema specification, Data Types](https://pages.nist.gov/metaschema/specification/datatypes/), Markup Data Types (specification): “Structured prose text is designed to map cleanly to equivalent subsets of HTML and Markdown.” (quote checked 2026-12-09)
- **Enforced by:**
  - [test/markup.test.mjs](../test/markup.test.mjs): pairs quote, subscript and superscript delimiters as the NIST reference parser does
- **See:** [docs/markup.md\#where-the-rules-come-from](markup.md#where-the-rules-come-from)

### markup.raw-html

**Raw HTML fails.** Inline or block HTML in Markdown fails; no HTML elements are mapped.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Diagnostic codes:** `markup.raw-html`
- **Basis:**
  - [Metaschema specification, Data Types](https://pages.nist.gov/metaschema/specification/datatypes/), Markup Data Types (specification): “Note that elements such as \<div\>, \<span\>, \<section\> and \<aside\>, used in HTML to provide structure, are not permitted.” (quote checked 2026-12-09)
  - Project decision, docs/contract.md, Preservation (strict standards) (decision)
- **Enforced by:**
  - [test/markup.test.mjs](../test/markup.test.mjs): fails with a located diagnostic where no faithful representation is defined
  - [test/markup.test.mjs](../test/markup.test.mjs): reads NIST-converted Markdown as CommonMark even where it disagrees with the NIST XML
- **See:** [docs/markup.md\#what-fails](markup.md#what-fails)

### markup.hard-break

**Hard line breaks fail.** A trailing double space or backslash line break fails until a representation is deliberately decided.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Diagnostic codes:** `markup.hard-break`
- **Basis:**
  - Project decision, docs/markup.md, What fails (decision)
- **Enforced by:**
  - [test/markup.test.mjs](../test/markup.test.mjs): fails with a located diagnostic where no faithful representation is defined
- **See:** [docs/markup.md\#what-fails](markup.md#what-fails)

### markup.thematic-break

**Thematic breaks fail.** A thematic break (---) fails until a representation is deliberately decided.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Diagnostic codes:** `markup.thematic-break`
- **Basis:**
  - Project decision, docs/markup.md, What fails (decision)
- **Enforced by:**
  - [test/markup.test.mjs](../test/markup.test.mjs): fails with a located diagnostic where no faithful representation is defined
- **See:** [docs/markup.md\#what-fails](markup.md#what-fails)

### markup.image-title

**Image titles fail.** An image with a title fails, because DocBook 5.0 has no place for it.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Diagnostic codes:** `markup.image-title`
- **Basis:**
  - [Metaschema specification, Data Types](https://pages.nist.gov/metaschema/specification/datatypes/), Markup Data Types (specification): “Images (\<img\>) require use of the src attribute and also allow the alt and title attributes.” (quote checked 2026-12-09)
  - Project decision, docs/markup.md, What fails (decision)
- **Enforced by:**
  - [test/markup.test.mjs](../test/markup.test.mjs): fails with a located diagnostic where no faithful representation is defined
- **See:** [docs/markup.md\#what-fails](markup.md#what-fails)

### markup.link-reference

**Reference links fail.** Reference links and link reference definitions fail.

- **Layer:** Standards. **Owner:** NIST. **Status:** Decided 2026-12-09.
- **Diagnostic codes:** `markup.link-reference`
- **Basis:**
  - [Metaschema specification, Data Types](https://pages.nist.gov/metaschema/specification/datatypes/), Markup Data Types; its only listed exception is link references (specification): “All CommonMark features are supported, except:” (quote checked 2026-12-09)
- **Enforced by:**
  - [test/markup.test.mjs](../test/markup.test.mjs): fails with a located diagnostic where no faithful representation is defined
- **See:** [docs/markup.md\#what-fails](markup.md#what-fails)

### markup.table-cells

**Rows wider than their header fail.** A table row with more cells than the header fails, because GFM would drop the extra cells.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Diagnostic codes:** `markup.table-cells`
- **Basis:**
  - Project decision, docs/markup.md, What fails (decision)
- **Enforced by:**
  - [test/markup.test.mjs](../test/markup.test.mjs): fails with a located diagnostic where no faithful representation is defined
- **See:** [docs/markup.md\#what-fails](markup.md#what-fails)

### markup.code-info

**Text after a fence language fails.** A code fence with text after its language fails, because neither NIST pre nor DocBook has a place for it.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Diagnostic codes:** `markup.code-info`
- **Basis:**
  - Project decision, docs/markup.md, What fails (decision)
- **Enforced by:**
  - [test/markup.test.mjs](../test/markup.test.mjs): fails with a located diagnostic where no faithful representation is defined
- **See:** [docs/markup.md\#what-fails](markup.md#what-fails)

### markup.docbook-content

**Content DocBook cannot hold fails.** Emphasis, quote or code inside a subscript or superscript fails, because the DocBook 5.0 content model of subscript and superscript excludes them.

- **Layer:** Standards. **Owner:** DocBook. **Status:** Decided 2026-12-09.
- **Diagnostic codes:** `markup.docbook-content`
- **Basis:**
  - [DocBook 5.0 RELAX NG schema](https://docbook.org/xml/5.0/rng/docbook.rng), db.subscript and db.superscript, content db.\_text (specification)
- **Enforced by:**
  - [test/markup.test.mjs](../test/markup.test.mjs): fails with a located diagnostic where no faithful representation is defined
- **See:** [docs/markup.md\#what-fails](markup.md#what-fails)

### markup.inserts

**Inserts are exact, named, and resolved by the caller.** An insert matches NIST's reference pattern, its type and id-ref are XML NCNames, and the caller's resolver supplies its DocBook. An insert with no resolver fails.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Diagnostic codes:** `markup.insert-name`, `markup.insert-unresolved`
- **Basis:**
  - [NIST metaschema-java](https://github.com/usnistgov/metaschema-java), insert pattern \\{\\{\\s\*insert:\\s\*(\\S+),\\s\*(\\S+)\\s\*\\}\\} (specification)
  - NIST metaschema-prose-base.xsd, insertType (specification)
- **Enforced by:**
  - [test/markup.test.mjs](../test/markup.test.mjs): recognizes inserts only in their exact form and passes them to the resolver
- **See:** [docs/markup.md\#inserts](markup.md#inserts)

### markup.line-blocks

**markup-line stays inline.** Block syntax in markup-line stays text, and a blank line fails, because inline content cannot hold paragraphs.

- **Layer:** Standards. **Owner:** NIST. **Status:** Decided 2026-12-09.
- **Diagnostic codes:** `markup.line-blocks`
- **Basis:**
  - NIST metaschema-markup-line.xsd, markup-line content model (specification)
- **Enforced by:**
  - [test/markup.test.mjs](../test/markup.test.mjs): keeps markup-line inline: block syntax is text and a blank line fails
- **See:** [docs/markup.md\#mapping](markup.md#mapping)

### markup.unsupported

**Unmapped Markdown constructs fail.** Any Markdown construct the mapping does not name fails rather than being dropped.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Diagnostic codes:** `markup.unsupported`
- **Basis:**
  - Project decision, docs/contract.md, Preservation (decision)
- **Not yet enforced:** A guard: the supported parser produces no such construct, so no test input reaches it.
- **See:** [docs/markup.md\#what-fails](markup.md#what-fails)

## Mapping

### mapping.generic

**Content mappings are explicit, named and versioned.** Every mapping declares its name, version, supported definitions and the treatment of occurrences as direct, semantic or carried. Shared construct/datatype rules and explicit definition-specific rules derive OSCAL facts from pinned NIST metadata, with no undocumented field exceptions or label heuristics. Fonts, geometry and pagination remain outside the mapping.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, Sheetfed review and contract-first revision accepted 9 December 2026; docs/editor-bindings.md, Contract status (decision)
  - Historical register version 2, Prior contract statement, revised in register version 3: The mapping is generic by construct kind and datatype, plus a small, versioned table of explicit per-definition rules. It never suppresses, groups or reorders content beyond what is documented, and contains no model-name branches. (decision)
  - Project decision, docs/contract.md, Authoritative structure (decision)
  - OSCAL Ops docs/oscal-docbook-adapter.md (commit 5c76cdf), When the generator should change (lesson): “Do not add model-name branches, label regexes or undocumented field exceptions” (quote checked 2026-12-09)
  - Historical register version 4, Prior statement, revised in register version 5: Every mapping declares its name, version, supported definitions and the treatment of occurrences as direct, semantic or carried. Shared construct/datatype rules and explicit definition-specific rules derive OSCAL facts from pinned NIST metadata, with no undocumented field exceptions or label heuristics. A readable publication mapping and a conservative full view can differ in visible detail while satisfying the same source accounting; fonts, geometry and pagination remain outside either mapping. (decision)
- **Not yet enforced:** Production tests for each advertised mapping and model, including declared ordering, coverage and failure behavior; detailed mapping tables remain design work.
- **See:** [docs/contract.md\#authoritative-structure](contract.md#authoritative-structure)

### mapping.scalar-elements

**Scalar elements reflect the meaning of the OSCAL field.** Use native DocBook 5.0 elements when they fit the NIST field and its document context. Print IP addresses as systemitem with class="ipaddress" and use pubdate for a mapped authored document-publication timestamp in DocBook metadata. Print source modification and system authorization dates as separately labelled values when selected. Use a value element or phrase for general scalar text. The element directly printing a value carries its canonical Metaschema datatype role.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-15.
- **Basis:**
  - [NIST Metaschema Data Types](https://pages.nist.gov/metaschema/specification/datatypes/#simple-data-types), Simple data types and their value domains (specification)
  - [DocBook 5: The Definitive Guide](https://tdg.docbook.org/tdg/5.0/systemitem.html), DocBook 5.0 systemitem element, ipaddress class (reference)
  - [DocBook 5: The Definitive Guide](https://tdg.docbook.org/tdg/5.0/pubdate.html), DocBook 5.0 pubdate element, description and allowed parents (reference)
  - [DocBook 5: The Definitive Guide](https://tdg.docbook.org/tdg/5.0/phrase.html), DocBook 5.0 phrase element (reference)
- **Not yet enforced:** Production renderer tests must verify IPv4 and IPv6 elements, document publication metadata, labelled source modification and authorization dates, and datatype roles against the vendored DocBook 5.0 schema.
- **See:** [docs/contract.md\#scalar-mapping](contract.md#scalar-mapping)

### mapping.scalar-value-text

**Printed scalars preserve the authored value.** Preserve authored date, timestamp and address text. Print booleans as true or false. Render a directly printed JSON number from the retained source token to preserve its spelling and precision.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-15.
- **Basis:**
  - [NIST Metaschema Data Types](https://pages.nist.gov/metaschema/specification/datatypes/#boolean), JSON boolean values (specification)
  - Project decision, docs/contract.md, Scalar mapping and Preservation (decision)
- **Not yet enforced:** Production renderer tests must verify exact printed text for addresses, date offsets, false, zero and integers beyond JavaScript's safe integer range. The existing JSON reader test covers token retention.
- **See:** [docs/contract.md\#scalar-mapping](contract.md#scalar-mapping)

### mapping.items-variablelist

**Fields and untitled assemblies are variablelist entries.** The native mapping renders flags, scalar fields, markup-multiline fields that are not UNWRAPPED, and assemblies with neither a name field nor sections as variablelist entries whose term is the NIST formal name. Rows for specific definitions, identifiers and references take precedence.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-27.
- **Basis:**
  - Project decision, Sheetfed review and contract-first revision accepted 9 December 2026; docs/editor-bindings.md, Contract status (decision)
  - Historical register version 2, Prior contract statement, revised in register version 3: Flags, fields and untitled assemblies such as parts and parameters are variablelist entries whose term is a caption and whose listitem holds the value or content. (decision)
  - [DocBook 5: The Definitive Guide, variablelist](https://tdg.docbook.org/tdg/5.0/variablelist.html), Description (reference): “A variablelist is a list consisting of terms and their definitions or descriptions.” (quote checked 2026-12-09)
  - Project decision, Mapping review, 9 December 2026 (decision)
  - Historical register version 4, Prior statement, revised in register version 5: The conservative full-view mapping may render flags, fields and untitled assemblies as captioned variablelist entries. This recorded mapping option is not a requirement to print every source occurrence in the readable view; each advertised mapping must specify its treatment explicitly. (decision)
  - Project decision, Owner review, 27 December 2026: one standards-driven mapping for every model, aligned to NIST definitions or the closest DocBook definition, with every machine-oriented identifier as an xml:id (decision)
- **Not yet enforced:** Production tests for each native-mapping row that uses variablelist entries. No existing production transpiler implements this contract.
- **See:** [docs/mapping.md\#by-construct](mapping.md#by-construct)

### mapping.flat-records-segmentedlist

**Repeated flat records are segmentedlists.** The native mapping renders repeated records of only flags and inline values as segmentedlists, one segtitle per NIST formal name, splitting consecutive records by their printed columns. Source order and occurrence accounting remain declared and testable.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-27.
- **Basis:**
  - Project decision, Sheetfed review and contract-first revision accepted 9 December 2026; docs/editor-bindings.md, Contract status (decision)
  - Historical register version 2, Prior contract statement, revised in register version 3: Repeated records with only flags and single inline values, such as properties and links, are segmentedlists, split into runs of consecutive records that print the same columns. (decision)
  - [DocBook 5: The Definitive Guide, segmentedlist](https://tdg.docbook.org/tdg/5.0/segmentedlist.html), Description (reference): “A segmentedlist consists of a set of headings (segtitles) and a list of parallel sets of elements.” (quote checked 2026-12-09)
  - Historical register version 4, Prior statement, revised in register version 5: A declared conservative full-view mapping may render repeated flat records as segmentedlists, splitting consecutive records by their printed columns. A readable mapping may instead render their meaning or carry them explicitly; source order and occurrence accounting remain declared and testable. (decision)
  - Project decision, Owner review, 27 December 2026: one standards-driven mapping for every model, aligned to NIST definitions or the closest DocBook definition, with every machine-oriented identifier as an xml:id (decision)
- **Not yet enforced:** Production mapping tests, including the preservation of the records' source order.
- **See:** [docs/mapping.md\#by-construct](mapping.md#by-construct)

### mapping.properties-visible

**Properties are accounted for even without a separate printed table.** Every property retains its full source value and context. The selected mapping declares whether it is printed directly, represented semantically, or carried by a printed ancestor. Placing a property only in normally suppressed DocBook info is not sufficient source accounting. Marking properties retain their independently required security effects.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, Sheetfed review and contract-first revision accepted 9 December 2026; docs/editor-bindings.md, Contract status (decision)
  - Historical register version 2, Prior contract statement, revised in register version 3: Properties follow the generic flat-record rule and are printed. They are not placed in info, whose content DocBook processing suppresses. (decision)
  - NIST OSCAL JSON Schema, property, description (specification): “An attribute, characteristic, or quality of the containing object expressed as a namespace qualified name/value pair.” (quote checked 2026-12-09)
  - [DocBook 5: The Definitive Guide, info](https://tdg.docbook.org/tdg/5.0/info.html), Processing expectations (reference): “Suppressed.” (quote checked 2026-12-09)
- **Not yet enforced:** Production tests for direct, semantic and carried properties, including namespaced and marking properties.
- **See:** [docs/contract.md\#authoritative-structure](contract.md#authoritative-structure)

### mapping.label-attribute

**Presentation labels retain their property provenance.** Where the declared mapping uses a label property without a class or custom namespace as the DocBook label attribute, the derived label records its source provenance. The original property remains accounted for, but need not also be printed in a property table. Detailed eligibility and rendering rules remain mapping decisions.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, Sheetfed review and contract-first revision accepted 9 December 2026; docs/editor-bindings.md, Contract status (decision)
  - Historical register version 2, Prior contract statement, revised in register version 3: A titled assembly's label property without a class or namespace becomes the DocBook label attribute, recorded as generated text. The property itself stays printed. (decision)
  - NIST OSCAL src/metaschema/shared-constraints/allowed-values-control-group-property-name.ent (commit e061961), enum value=label (specification): “A human-readable label for the parent context, which may be rendered in place of the actual identifier for some use cases.” (quote checked 2026-12-09)
  - DocBook 5.0 RELAX NG schema, label attribute (specification): “Specifies an identifying string for presentation purposes” (quote checked 2026-12-09)
- **Not yet enforced:** Production mapping tests for label eligibility, provenance, duplicate presentation avoidance and property accounting.
- **See:** [docs/contract.md\#authoritative-structure](contract.md#authoritative-structure)

### mapping.unwrapped-prose

**Unwrapped prose does not need a caption solely for ownership.** The declared mapping respects the source relationship of markup-multiline fields NIST marks in-xml="UNWRAPPED". Prose may render as native content without inventing a printed caption solely to create an owner. The map records its source relation and printed region or regions; multi-block content and any carrier require an explicit documented rule.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, Sheetfed review and contract-first revision accepted 9 December 2026; docs/editor-bindings.md, Contract status (decision)
  - Historical register version 2, Prior contract statement, revised in register version 3: A markup-multiline field NIST declares in-xml="UNWRAPPED" is placed without a caption when it renders as one block, which then owns it. Prose of more than one block keeps a caption so one element owns it. (decision)
  - NIST OSCAL src/metaschema/oscal\_control-common\_metaschema.xml (commit e061961), define-field name=prose (specification): “in-xml="UNWRAPPED"” (quote checked 2026-12-09)
  - OSCAL Ops docs/oscal-docbook-adapter.md (commit 5c76cdf), Composition and source ownership (lesson): “Multi-block prose retains a titled section to keep one genuine source owner” (quote checked 2026-12-09)
- **Not yet enforced:** Production mapping tests for one-block and multi-block prose with complete bindings. The earlier preview caption rule is historical evidence only.
- **See:** [docs/contract.md\#authoritative-structure](contract.md#authoritative-structure)

### mapping.native-docbook

**Each OSCAL construct maps to the DocBook element whose definition matches it.** One mapping applies to every model. Each OSCAL construct maps to the DocBook 5.0 element whose definition describes the same thing as NIST's description of the construct. Where no DocBook element matches, the construct takes the generic rule for its kind; nothing else decides a mapping. Labels are NIST formal names exactly, values print as authored, and order follows the model. An object's own uuid flag, which NIST defines as its machine-oriented identifier, becomes the xml:id of the element printing the object and is not printed, whether or not a NIST index lists it. DocBook processing and the publication style apply the presentation. The native mapping document holds the tables.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-27.
- **Basis:**
  - Project decision, Owner review, 27 December 2026: one standards-driven mapping for every model, aligned to NIST definitions or the closest DocBook definition, with every machine-oriented identifier as an xml:id (decision)
  - Project decision, docs/contract.md, Preservation: definition of unopinionated (decision)
  - [NIST Metaschema specification](https://pages.nist.gov/metaschema/specification/syntax/definitions/), Definitions, \<formal-name\> (page dated 27 October 2026) (specification): “The optional \<formal-name\> element provides a human-readable, short string label for the definition” (quote checked 2026-12-22)
  - DocBook 5.0 RELAX NG schema, vendor/docbook/5.0/docbook.rng, element documentation of variablelist (standard): “A list in which each entry is composed of a set of one or more terms and an associated description” (quote checked 2026-12-22)
  - [NIST OSCAL-Pages src/content/learn/concepts/identifier-use/\_index.md (commit 73affd7), published as Identifier Use and UUIDs](https://github.com/usnistgov/OSCAL-Pages/blob/73affd7364f9734fb788db0f523de74f25ffed9a/src/content/learn/concepts/identifier-use/_index.md), Identifier Types, 1. Machine-Oriented Identifiers (reference): “In OSCAL, a machine-oriented identifier is implemented using a Universally Unique Identifier (UUID) as defined by RFC 4122.” (quote checked 2026-12-27)
  - [NIST OSCAL-Pages src/content/learn/concepts/identifier-use/\_index.md (commit 73affd7), published as Identifier Use and UUIDs](https://github.com/usnistgov/OSCAL-Pages/blob/73affd7364f9734fb788db0f523de74f25ffed9a/src/content/learn/concepts/identifier-use/_index.md), Identifier Types, 1. Machine-Oriented Identifiers (reference): “These identifiers are intended to be auto-generated by tools when the entity is initially created.” (quote checked 2026-12-27)
  - [NIST OSCAL-Pages src/content/learn/concepts/identifier-use/\_index.md (commit 73affd7), published as Identifier Use and UUIDs](https://github.com/usnistgov/OSCAL-Pages/blob/73affd7364f9734fb788db0f523de74f25ffed9a/src/content/learn/concepts/identifier-use/_index.md), Identifier Types, 1. Machine-Oriented Identifiers (reference): “References to these identifiers typically follow a naming convention of the object type followed by “-uuid”.” (quote checked 2026-12-27)
  - DocBook 5.0 RELAX NG schema, vendor/docbook/5.0/docbook.rng, attribute documentation of xml:id (standard): “Identifies the unique ID value of the element” (quote checked 2026-12-27)
  - oscal-metaschema-typescript vendor/oscal/v1.2.3/src/metaschema, Counted with an XML parser, 27 December 2026: 28 uuid identifier flags in the metadata, catalog, profile, component, implementation-common and ssp modules. NIST describes 16 as "A machine-oriented, globally unique identifier", 7 as "Provides a globally unique means to identify" or "Provides a means to identify" and 5 as "A unique identifier"; all 28 are the uuid datatype, so the datatype, not the wording, identifies them. The 6 token identifier flags are human-oriented. (evidence)
  - Historical register version 4, Prior statement, proposed and revised in register version 5: Each OSCAL construct maps to the DocBook 5.0 element whose definition describes the same thing as NIST's description of the construct. Where no DocBook element matches, the construct takes the generic rule for its kind; nothing else decides a mapping. Labels are NIST formal names exactly, values print as authored, and order follows the model. DocBook processing and the publication style apply the presentation. The native mapping document holds the tables. (decision)
  - Historical register version 4, Withdrawn in register version 5: mapping.readable-publication, decided 2026-12-09, "The readable mapping presents a document with explicit carried fields": The readable publication mapping prioritizes control labels and titles, statements with parameter inserts, guidance and labelled related-control links. Fields not separately printed remain explicitly carried and editable through the source bundle. Placeholder versus settled parameter text stays distinguishable. The conservative full view remains possible. This is an accepted mapping direction, not a completed mapping table or production support claim. It chose which fields print, which no NIST or DocBook definition decides. (decision)
- **Not yet enforced:** Projection support for in-xml and for descendant (//) index paths, the name-field and definition-row check for each further model, then production mapping tests for each row.
- **See:** [docs/mapping.md\#rule](mapping.md#rule)

### mapping.reference-text

**A reference to an untitled object holds its authored value.** A value that a NIST index-has-key constraint checks, or a uuid that names an object in the document by its own uuid (the mapping's general.uuid-reference, including a \# link), becomes an xref with no text of its own when the object prints titled, as a section or a biblioentry, which DocBook processing names. When the object prints untitled, as a varlistentry or a segmented-list item, DocBook XSL would generate only the formal name that every object of that kind shares, or no text at all, so the reference is a link with a linkend whose text is the authored value. An olink into another document follows the same rule.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-28.
- **Basis:**
  - Project decision, Owner review, 27 December 2026: the findings of the rendered preview of the native mapping belong in the library (decision)
  - DocBook 5.0 RELAX NG schema, vendor/docbook/5.0/docbook.rng, element documentation of xref (standard): “A cross reference to another part of the document” (quote checked 2026-12-27)
  - DocBook 5.0 RELAX NG schema, vendor/docbook/5.0/docbook.rng, element documentation of link (standard): “A hypertext link” (quote checked 2026-12-27)
  - DocBook XSL 1.79.2 fo/xref.xsl, Line 745: an xref to a varlistentry takes the text of its first term. Line 293: an xref to an element without a template, such as seglistitem, prints ??? and warns (evidence)
  - Rendered preview of the native mapping, 27 December 2026, An organisation-wide SSP: the provided-uuid of each responsibility, an xref to an untitled provided, printed as Provided Control Implementation (evidence)
  - Project decision, docs/mapping.md, References to other documents (register version 5): an olink to an untitled target holds the authored value (decision)
  - Historical register version 5, Prior statement, revised in register version 6: A value that a NIST index-has-key constraint checks becomes an xref with no text of its own when the indexed object prints titled, as a section or a biblioentry, which DocBook processing names. When the object prints untitled, as a varlistentry or a segmented-list item, DocBook XSL would generate only the formal name that every object of that kind shares, or no text at all, so the reference is a link with a linkend whose text is the authored value. An olink into another document follows the same rule. (decision)
  - NIST OSCAL, Identifier Use and UUIDs, https://pages.nist.gov/OSCAL/learn/concepts/identifier-use/ (standard): “Machine-oriented identifiers provide a persistent identity for an entity within the OSCAL models, which can be used in other locations within related OSCAL models to reference the associated entity.” (quote checked 2026-12-28)
- **Enforced by:**
  - [test/transpile.test.mjs](../test/transpile.test.mjs): NIST ifa\_ssp-example: values NIST checks against an index are references; others are reported
  - [test/transpile.test.mjs](../test/transpile.test.mjs): NIST ssp-example without its resource remarks: references by uuid name their targets; missing targets print as authored
- **Still to enforce:** References through olinks.
- **See:** [docs/mapping.md\#references](mapping.md#references)

## Identity

### identity.pointer-ids

**Region IDs use scoped source identity while pointers remain addresses.** The stable rule ID is retained from the superseded pointer-only proposal. Derive region identities from scoped NIST-defined identities where available, preserving their exact values and definition/index scope. Instance pointers address the current source snapshot and do not supply durable identity. Anonymous fallbacks are explicit and collision-checked, using parent identity and structural context; their limits across edits are declared. Printed labels are not identity, and identity generation never writes private IDs into OSCAL.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, Sheetfed review and contract-first revision accepted 9 December 2026; docs/editor-bindings.md, Contract status (decision)
  - Historical register version 2, Prior contract statement, revised in register version 3: Every printed occurrence owns exactly one element whose xml:id is derived from its JSON pointer, and a sidecar maps each ID back to its pointer. OSCAL identifiers and printed text are never used as IDs. (decision)
  - OSCAL Ops docs/sheetfed-mvp.md (commit 5c76cdf), Source preparation and native output (lesson): “Printed fields keep their original JSON pointer and formal identity in the source map; a digest of that pointer supplies a unique XML ID. Each printed binding must have its own returned region.” (quote checked 2026-12-09)
  - OSCAL Ops docs/investigations/modular-publishing-pipeline.md (commit 5c76cdf), Explicit publication inputs (lesson): “visible labels and PDF text never become editing identity” (quote checked 2026-12-09)
- **Not yet enforced:** Production identity tests for array insertion/reordering of identified objects, scoped duplicate identifiers, missing identifiers, NCName encoding and collisions. Identity precedence, fallback details and API shape remain design work; anonymous fallback is not a durability guarantee.
- **See:** [docs/editor-bindings.md\#identity](editor-bindings.md#identity)

### identity.id-prefix

**Composition namespaces prevent generated ID collisions.** Generated OSCAL IDs use the reserved oscal- prefix plus an explicit document or component namespace and a deterministic XML-safe encoding with collision checks. The historical adapter used sf-source-. A prefix alone does not make independently assembled components collision-free; exact encoding and scope framing remain design work.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, Sheetfed review and contract-first revision accepted 9 December 2026; docs/editor-bindings.md, Contract status (decision)
  - Historical register version 2, Prior contract statement, revised in register version 3: Generated IDs need a fixed prefix before the format is settled. The preview uses oscal-; OSCAL Ops used sf-source-. Consumers join IDs through the source map, so the choice does not affect them. (decision)
  - Project decision, Outstanding (decision)
- **Not yet enforced:** Production namespace/encoding contract and composition tests; the reserved prefix is decided, while exact encoding and scope framing remain open.
- **See:** [docs/editor-bindings.md\#composition](editor-bindings.md#composition)

### identity.fo-kept

**Selectable regions retain their IDs through the publisher.** Each directly selectable region has an ID on DocBook content that survives the supported publication pipeline. A carried field refers to an existing printed owner and does not promise its own page region. Where DocBook XSL drops an ID on an element such as link, an appropriate standard DocBook wrapper must preserve the selectable identity. A missing direct region is a failure, not permission to invent an undeclared carrier. An element that the publication profile declares unprinted has no region to keep; the consumer reports it as unprinted (presentation.suppressed-elements, identity.unprinted-reported).

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, Sheetfed review and contract-first revision accepted 9 December 2026; docs/editor-bindings.md, Contract status (decision)
  - Historical register version 2, Prior contract statement, revised in register version 3: An owning ID is placed on an element whose ID DocBook XSL 1.79.2 carries into FO. Where an element loses its ID (title, link, seg, tr, td and a variablelist entry's listitem), a phrase or para inside it carries the ID instead of the parent. (decision)
  - DocBook XSL 1.79.2 FO under Saxon 6.5.5, ID survival test and SP 800-53 rev5 preview: 161,449 of 161,449 IDs present once in FO (evidence)
  - OSCAL Ops docs/oscal-docbook-adapter.md (commit 5c76cdf), Composition and source ownership (lesson): “A missing native region remains an upstream capability issue, not permission to bind the parent instead.” (quote checked 2026-12-09)
  - Historical register version 4, Prior statement, revised in register version 5: Each directly selectable region has an ID on DocBook content that survives the supported publication pipeline. A carried field refers to an existing printed owner and does not promise its own page region. Where DocBook XSL drops an ID on an element such as link, an appropriate standard DocBook wrapper must preserve the selectable identity. A missing direct region is a failure, not permission to invent an undeclared carrier. (decision)
- **Not yet enforced:** Production DocBook/XSL/region tests, separately checking direct and carried bindings. The historical 161,449-ID FO survival observation does not prove Sheetfed regions or enforcement of this revised contract.
- **See:** [docs/editor-bindings.md\#source-occurrences-and-regions](editor-bindings.md#source-occurrences-and-regions)

### identity.generated-provenance

**Generated text is recorded with its origin.** Generated labels, terms, captions, resolved insert text and book titles record their originating source bindings and declared derivation separately from authored values. An insert has its own selectable token occurrence even when its visible text is generated from another source occurrence; generated text does not become the owner of that target value.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, Sheetfed review and contract-first revision accepted 9 December 2026; docs/editor-bindings.md, Contract status (decision)
  - Historical register version 2, Prior contract statement, revised in register version 3: Text the library generates (labels, terms, captions, insert text, the book title) is recorded in the sidecar with the pointer it was derived from, and never owns a source value. (decision)
  - OSCAL Ops docs/oscal-docbook-adapter.md (commit 5c76cdf), Composition and source ownership (lesson): “Generated captions, headers and resolved labels need provenance separate from authored values.” (quote checked 2026-12-09)
- **Not yet enforced:** Production source-map tests distinguishing authored tokens, generated text, parameter targets and carried occurrences.
- **See:** [docs/editor-bindings.md\#insert-bindings](editor-bindings.md#insert-bindings)

### identity.insert-bindings

**Each parameter insert has a selectable source occurrence.** Every rendered insert has its own selectable owner, including repeated inserts of the same parameter in one string. Its binding identifies the containing Markdown pointer and exact half-open UTF-16 range in the decoded source string. The token occurrence and resolved target binding remain separate, and generated placeholder or resolved text records its provenance. String offsets do not purport to be byte offsets in the original JSON.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, Sheetfed review and contract-first revision accepted 9 December 2026; docs/editor-bindings.md, Contract status (decision)
- **Not yet enforced:** Production insert tests for repeated targets, escaping, Unicode, nested inline formatting, source ranges and region survival; the existing resolver API does not yet expose ranges or owners.
- **See:** [docs/editor-bindings.md\#insert-bindings](editor-bindings.md#insert-bindings)

### identity.schema-bindings

**Bindings identify the pinned definition and its use occurrence.** Every source binding identifies the exact metadata package/model/release and both its Metaschema definition and contextual use occurrence, or the explicit root context. Definition references supply datatype and documentation; use references supply context-dependent cardinality, requirement, aliases and choices. Current JSON addresses and schema references are distinct, and original schema/Metaschema divergences remain visible.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, Sheetfed review and contract-first revision accepted 9 December 2026; docs/editor-bindings.md, Contract status (decision)
- **Not yet enforced:** Production metadata-reference tests including occurrence overrides, recursion, root context, and version/source-lock mismatches; the current structure projection does not retain every use-occurrence ID.
- **See:** [docs/editor-bindings.md\#schema-bindings](editor-bindings.md#schema-bindings)

### identity.map-format

**The binding map is compact, versioned and source-bound.** The delivery uses an explicit versioned compact binding map tied by digest to exact source and generated content. Shared schema/provenance records can be interned rather than copied per field. Direct, semantic, carried, generated and authored-composition relationships remain distinguishable without requiring every source occurrence to allocate a printed ID. The map schema, compact encoding and public API remain design work.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, Sheetfed review and contract-first revision accepted 9 December 2026; docs/editor-bindings.md, Contract status (decision)
- **Not yet enforced:** Production map-schema, digest, completeness and size fixtures; no current map format is advertised as implementing this contract.
- **See:** [docs/editor-bindings.md\#map-format](editor-bindings.md#map-format)

### identity.composition

**Composition declares whole documents, components and authored bindings.** A publication explicitly declares whether the transpiler produces a whole book or composable components. Components supply their identity namespace and map/source evidence; host-authored content supplies its own namespaced authored bindings. Assembly checks duplicate IDs and unresolved or ambiguous cross-component links and does not infer composition from generated labels.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, Sheetfed review and contract-first revision accepted 9 December 2026; docs/editor-bindings.md, Contract status (decision)
- **Not yet enforced:** Production whole-document/component and mixed-authored-content fixtures, namespace-collision rejection and assembled cross-link checks; concrete composition API remains open.
- **See:** [docs/editor-bindings.md\#composition](editor-bindings.md#composition)

### identity.durable

**Durable editing identity belongs to the consumer.** The library provides deterministic scoped source identities, current pointers and explicit fallback limits. Consumers reconcile persistent identity across revisions, anonymous-item edits, identifier changes and external comments or selections. Source-derived IDs improve continuity where source identity remains unchanged, but do not guarantee durable editing identity; the library inserts no private IDs into OSCAL.

- **Layer:** Delegated decisions. **Owner:** consumer. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, Sheetfed review and contract-first revision accepted 9 December 2026; docs/editor-bindings.md, Contract status (decision)
  - Historical register version 2, Prior contract statement, revised in register version 3: Pointer-derived IDs identify occurrences in one source snapshot. Following an object across edits is the consumer's responsibility; the library inserts no private identifiers into OSCAL. (decision)
  - OSCAL Ops docs/oscal-docbook-adapter.md (commit 5c76cdf), Composition interfaces (lesson): “They identify occurrences in a particular source snapshot, not durable entities after array moves.” (quote checked 2026-12-09)
- **Not yet enforced:** A responsibility of the consumer; production documentation and identity fixtures must expose fallback and identifier-change limits.
- **See:** [docs/contract.md\#responsibilities](contract.md#responsibilities)

### identity.unprinted-reported

**The consumer reports mapped elements that did not print.** The consumer that publishes the DocBook compares the binding map with the publisher's page layout and reports each direct binding that has no page region. A missing region for an element that the publication profile declares unprinted is expected (presentation.suppressed-elements); any other missing region is a failure (identity.fo-kept). The publisher's checks compare the PDF with what the stylesheets asked it to print, so they cannot find an element that a stylesheet leaves out. This comparison can, and it needs no OSCAL knowledge in the publisher.

- **Layer:** Delegated decisions. **Owner:** consumer. **Status:** Decided 2026-12-27.
- **Basis:**
  - Project decision, Owner review, 27 December 2026: an element that DocBook presentation leaves out can be expected, but its absence is never silent; the check belongs with the consumer, which knows the content that must print, not in the generic publisher (decision)
  - [Sheetfed README.md (commit 601154d)](https://github.com/dmblack/sheetfed/blob/601154d6ed4f198ddf57641d05ed774143f3cdfc/README.md#docbook), DocBook (reference): “The text comparison starts from the XSL-FO, so it cannot find source content that a stylesheet left out.” (quote checked 2026-12-27)
  - Rendered preview of the native mapping, 27 December 2026, Joining the binding map with the publisher's page layout found an unprinted resource description after every publisher check had passed (evidence)
- **Not yet enforced:** A responsibility of the consumer. As of 27 December 2026 only the preview of the native mapping makes this comparison, and how a profile declares unprinted elements is still to define.
- **See:** [docs/mapping.md\#suppressed-elements](mapping.md#suppressed-elements)

## Links

### links.resolve-or-fail

**Internal links resolve, or print as authored and are reported.** A \# link, a reference by uuid or a parameter insert resolves through the scoped OSCAL identifier index, or the document's own uuids, to an explicit destination binding and an existing printed destination or documented carrier. The insert token retains its own binding. When the document holds no destination, as when a plan that leverages another refers to the leveraged plan's objects, the authored value prints unlinked, a markup link keeps its own text unlinked, and the reference is reported as unresolved in the binding map. An ambiguous destination still fails. Carried destinations do not authorize invented source targets, silent link removal or upstream repairs.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-28.
- **Basis:**
  - Project decision, Owner review, 28 December 2026: references label from their own text, then by cross-reference, then print as authored, unlinked and reported (oscal-metaschema-docbook docs/consumption-review.md, References) (decision)
  - Project decision, Sheetfed review and contract-first revision accepted 9 December 2026; docs/editor-bindings.md, Contract status (decision)
  - Historical register version 2, Prior contract statement, revised in register version 3: A \# link or parameter insert resolves through the index of OSCAL identifiers to the owning element. A missing or ambiguous target fails transpilation. (decision)
  - OSCAL Ops docs/sheetfed-mvp.md (commit 5c76cdf), Source preparation and native output (lesson): “missing, hidden or ambiguous destinations remain explicit failures” (quote checked 2026-12-09)
  - Project decision, docs/contract.md, Responsibilities (decision)
  - Historical register version 5, Prior statement, revised in register version 6: A \# link or parameter insert resolves through the scoped OSCAL identifier index to an explicit destination binding and an existing printed destination or documented carrier. The insert token retains its own binding. An explicitly declared outbound component reference can remain unresolved until the composition boundary; missing or ambiguous targets fail at that boundary, and final assembled output has none. Carried destinations do not authorize invented source targets, silent link removal or upstream repairs. (decision)
  - NIST oscal-content v1.6.0 examples/ssp/json/oscal\_leveraging-example\_ssp.json, inherited/@provided-uuid and two satisfied/@responsibility-uuid name objects that exist only in oscal\_leveraged-example\_ssp.json (evidence)
- **Enforced by:**
  - [test/transpile.test.mjs](../test/transpile.test.mjs): NIST ssp-example without its resource remarks: references by uuid name their targets; missing targets print as authored
  - [test/transpile.test.mjs](../test/transpile.test.mjs): a markup link to a uuid outside the document keeps its text, unlinked, and is reported
- **Still to enforce:** The SP 800-53 rev5 SA-24 missing target, parameter inserts and cross-component links.
- **See:** [docs/contract.md\#responsibilities](contract.md#responsibilities)

## Markings

### markings.declared-classification

**Declared classifications reach DocBook as security names.** For each object with OSCAL-namespace marking properties, its owning printed region receives security set to a marking name derived from the exact declared values and classes, and the sidecar marking table retains the names, values, classes and source pointers. A carried property keeps its security effect. The library does not choose, rank, combine or format markings; no separate printed property table is required solely for accounting.

- **Layer:** Library decisions. **Owner:** oscal-docbook. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, Sheetfed review and contract-first revision accepted 9 December 2026; docs/editor-bindings.md, Contract status (decision)
  - Historical register version 2, Prior contract statement, revised in register version 3: For each object with OSCAL-namespace marking properties, the element that owns it gets security set to a marking name derived from the exact declared values and classes, and the sidecar marking table lists each name's values, classes and pointers. The library does not choose, rank, combine or format markings, and the properties stay printed. (decision)
  - NIST OSCAL src/metaschema/oscal\_metadata\_metaschema.xml (commit e061961), property, allowed name marking (specification): “A label or descriptor that is tied to a sensitivity or classification marking system. An optional class can be used to define the specific marking system used for the associated value.” (quote checked 2026-12-09)
  - DocBook 5.0 RELAX NG schema, security attribute (specification): “Indicates something about the security level associated with the element to which it applies” (quote checked 2026-12-09)
  - [Sheetfed decision 0006](https://github.com/dmblack/sheetfed/blob/main/docs/decisions/0006-markings-and-strict-mode.md), Decision (reference): “Jobs supply only the marking text.” (quote checked 2026-12-09)
  - Project decision, docs/markings.md (decision)
  - Historical register version 4, Prior statement, revised in register version 5: For each object with OSCAL-namespace marking properties, its owning printed region receives security set to a marking name derived from the exact declared values and classes, and the sidecar marking table retains the names, values, classes and source pointers. A carried property or readable mapping must not discard its security effect. The library does not choose, rank, combine or format markings; no separate printed property table is required solely for accounting. (decision)
- **Not yet enforced:** Production tests with direct and carried marked sources. Existing publisher limitations remain explicit blockers, not permission to drop or silently elevate markings.
- **See:** [docs/markings.md\#what-oscal-docbook-emits](markings.md#what-oscal-docbook-emits)

### markings.handling-from-request

**Handling markings come from the publication request.** OSCAL marking properties carry the classification only. The DLM or handling marking stays a publication request setting.

- **Layer:** Delegated decisions. **Owner:** caller. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, docs/markings.md (decision)
- **Not yet enforced:** A responsibility of the caller.
- **See:** [docs/markings.md](markings.md)

### markings.scheme-module

**A portable module applies the marking scheme.** A marking scheme module, supplied by the consumer and not part of oscal-docbook, validates declared values, orders them from lowest to highest, gives each name its page and portion marking text, and produces the publisher's marking settings. oscal-docbook emits only the security names and the marking table.

- **Layer:** Delegated decisions. **Owner:** marking scheme. **Status:** Decided 2026-12-27.
- **Basis:**
  - [Sheetfed decision 0001](https://github.com/dmblack/sheetfed/blob/main/docs/decisions/0001-independent-and-content-neutral.md), Decision (reference): “The publisher accepts an HTML document and knows nothing about where it came from or what it contains.” (quote checked 2026-12-09)
  - Project decision, docs/markings.md (decision)
  - Historical register version 4, Prior statement, revised in register version 5: A marking scheme module in this repository validates declared values, orders them from lowest to highest, gives each name its page and portion marking text, and produces the publisher's marking settings. Consumers choose the scheme. (decision)
  - Project decision, Owner review, 27 December 2026: ranking, combining and formatting markings is a marking scheme concern, not a mapping; NIST's marking property maps to DocBook security (markings.declared-classification) (decision)
- **Not yet enforced:** A responsibility of the consumer's marking scheme module.
- **See:** [docs/markings.md\#the-marking-scheme-module](markings.md#the-marking-scheme-module)

### markings.host-approval

**Host policy approves every marking text.** Every marking text, declared or requested, is printed only if host policy approves it exactly, before any tool runs.

- **Layer:** Delegated decisions. **Owner:** host policy. **Status:** Decided 2026-12-09.
- **Basis:**
  - OSCAL Ops docs/investigations/modular-publishing-pipeline.md (commit 5c76cdf), Marking authority and prepared documents (lesson): “authored content or pack styles cannot grant permission” (quote checked 2026-12-09)
- **Not yet enforced:** A responsibility of the host.
- **See:** [docs/markings.md\#authorities](markings.md#authorities)

### markings.page-highest

**Each page shows the highest marking printed on it.** The publisher chooses each page's marking after layout, as the highest effective marking among the content printed on that page, and checks that no content lies on a page marked lower than it.

- **Layer:** Delegated decisions. **Owner:** publisher. **Status:** Decided 2026-12-09.
- **Basis:**
  - [Sheetfed supported-input contract](https://github.com/dmblack/sheetfed/blob/main/docs/supported-inputs.md), DocBook with Apache FOP, Markings (reference): “Named page markings selected through DocBook \`security\`, on components that start pages. Other elements cannot introduce a different marking.” (quote checked 2026-12-09)
  - Project decision, docs/markings.md (decision)
- **Not yet enforced:** Needs a generic Sheetfed feature; not yet proposed to Sheetfed.
- **See:** [docs/markings.md\#what-sheetfed-needs](markings.md#what-sheetfed-needs)

### markings.portion

**Marked content carries a portion marking.** Content with its own marking prints a portion marking at its start, with text from the marking scheme, and the publisher checks it is printed.

- **Layer:** Delegated decisions. **Owner:** publisher. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, docs/markings.md (decision)
- **Not yet enforced:** Needs a generic Sheetfed feature; not yet proposed to Sheetfed.
- **See:** [docs/markings.md\#what-sheetfed-needs](markings.md#what-sheetfed-needs)

### markings.scheme-rules

**Inheritance, page floor, portion format and request conflicts.** Still to decide: whether unmarked objects inherit their parent's marking; whether a page of lower-marked content shows that marking or the document's; where and how portion markings are written; and what happens when the document's marking and the publication request differ.

- **Layer:** Delegated decisions. **Owner:** marking scheme. **Status:** Open.
- **Basis:**
  - Project decision, docs/markings.md (decision)
- **Not yet enforced:** Decisions outstanding.
- **See:** [docs/markings.md\#still-to-decide](markings.md#still-to-decide)

## Presentation

### presentation.variablelist-blocks

**Variablelist layout is a publication-profile setting.** Deeply nested variablelists can collapse to zero width in DocBook XSL's default FO list layout. The publication profile chooses the layout, for example variablelist.as.blocks=1; the library emits no layout hints.

- **Layer:** Delegated decisions. **Owner:** publication profile. **Status:** Decided 2026-12-09.
- **Basis:**
  - [DocBook XSL 1.79.2 FO parameter reference, variablelist.as.blocks](https://docbook.sourceforge.net/release/xsl/current/doc/fo/variablelist.as.blocks.html), Description (reference): “If you have long terms, proper list markup in the FO case may produce unattractive lists.” (quote checked 2026-12-09)
  - SP 800-53 rev5 preview, 98 blank pages with the default; none with variablelist.as.blocks=1 (evidence)
- **Not yet enforced:** A responsibility of the publication profile.
- **See:** [docs/contract.md\#responsibilities](contract.md#responsibilities)

### presentation.suppressed-elements

**The publication profile decides whether suppressed elements print.** The mapping uses the DocBook element whose definition matches, even where DocBook processing does not present that element in context. DocBook's reference documentation describes a biblioentry as a raw collection of named fields from which the processing system selects, with no expectation that every field is presented. DocBook XSL 1.79.2 does not print abstract inside a biblioentry, where the mapping puts a resource description, and gives no warning. That is standard DocBook presentation, not a publisher fault, and the publisher is not expected to override it. Whether such an element prints is the publication profile's choice: the profile keeps the DocBook XSL presentation and declares the element unprinted, or supplies a stylesheet that prints it. The library does not choose another element to avoid the suppression. The consumer reports elements that did not print (identity.unprinted-reported).

- **Layer:** Delegated decisions. **Owner:** publication profile. **Status:** Decided 2026-12-27.
- **Basis:**
  - Project decision, Owner review, 27 December 2026, revising the same day's statement that the publisher prints such an element or fails: leaving abstract out of a biblioentry is a DocBook feature and expected, so the publisher is not patched to print it, and whether it prints is the publication profile's choice (decision)
  - [DocBook 5: The Definitive Guide, version 1.0.4 for DocBook V5.0](https://tdg.docbook.org/tdg/5.0/biblioentry.html), biblioentry, Processing expectations (reference): “There is no expectation that a system will present all of the fields in a biblioentry” (quote checked 2026-12-27)
  - [DocBook 5: The Definitive Guide, version 1.0.4 for DocBook V5.0](https://tdg.docbook.org/tdg/5.0/abstract.html), abstract, Processing expectations (reference): “Sometimes suppressed.” (quote checked 2026-12-27)
  - DocBook XSL 1.79.2 fo/biblio.xsl and html/biblio.xsl, fo/biblio.xsl line 298 and html/biblio.xsl line 283: the template for abstract in mode bibliography.mode outputs nothing. Of the 68 templates in that mode in fo/biblio.xsl, it is the only one that does (evidence)
  - DocBook 5.0 RELAX NG schema, vendor/docbook/5.0/docbook.rng, element documentation of abstract; its content is one or more paragraph blocks (standard): “A summary” (quote checked 2026-12-27)
  - oscal-metaschema-typescript vendor/oscal/v1.2.3/src/metaschema, oscal\_metadata\_metaschema.xml, the description field of resource, formal name Resource Description, datatype markup-multiline: "An optional short summary of the resource used to indicate the purpose of the resource." (evidence)
  - Rendered preview of the native mapping, 27 December 2026, Under the stock stylesheets an organisation-wide SSP's resource description did not print, while DocBook validation and every publisher check passed; joining the binding map with the publisher's page layout found it. A one-template stylesheet supplied to the publisher printed it, with its ID (evidence)
- **Not yet enforced:** A responsibility of the publication profile. How a profile declares the elements it leaves unprinted is still to define (docs/mapping.md, Needed before implementation).
- **See:** [docs/mapping.md\#suppressed-elements](mapping.md#suppressed-elements)

### presentation.long-values

**Breaking long values is a publication-profile setting.** Whether and where long unbroken values may break is decided by the publication profile, keyed on the datatype role.

- **Layer:** Delegated decisions. **Owner:** publication profile. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, docs/contract.md, Responsibilities (decision)
- **Not yet enforced:** A responsibility of the publication profile.
- **See:** [docs/contract.md\#responsibilities](contract.md#responsibilities)

### presentation.resource-limits

**Resource limits are the publisher's.** Heap size, maximum paragraph length and similar limits are set and reported by the publisher, as precise diagnostics.

- **Layer:** Delegated decisions. **Owner:** publisher. **Status:** Decided 2026-12-09.
- **Basis:**
  - Project decision, docs/contract.md, Preservation and Responsibilities (decision)
  - OSCAL Ops commit 92baf00, an 849,552-character paragraph needed more than 3 GiB of FOP heap (lesson)
- **Not yet enforced:** A responsibility of the publisher.
- **See:** [docs/contract.md\#responsibilities](contract.md#responsibilities)
