<!-- @section Native mapping @description Maps each OSCAL construct to the DocBook element whose definition matches it, so that DocBook processing applies the presentation. -->

# Native DocBook mapping (proposed)

**Status: proposed, 22 December 2026. Not implemented.** This is the mapping table that the
[contract](contract.md#authoritative-structure) and the rule `mapping.generic` leave as design work.
It maps each OSCAL construct to a DocBook 5.0 element. DocBook processing and the publication style
then apply the presentation; the mapping chooses no layout.

## Rule

Each OSCAL construct maps to the DocBook element whose definition describes the same thing as NIST's
description of the construct. Where no DocBook element matches, the construct takes the generic rule
for its kind. Nothing else decides a mapping. This applies the contract's meaning of unopinionated:
"no silent source changes, invented facts or unexplained omissions".

- **Labels are NIST formal names, exactly.** Metaschema: the `<formal-name>` element "provides a
  human-readable, short string label for the definition".
- **Values print as authored.** Tokens such as `this-system` are not recased, and dates are not
  reformatted.
- **Order follows the model.** Array items keep source order.

## Authorities

| Authority | Pinned source |
|---|---|
| NIST OSCAL | `oscal-metaschema-typescript-v1.2.3` 2026.12.9-rc.1: construct kinds, model order, datatypes, formal names, descriptions, `in-xml`, `index` and `index-has-key` |
| NIST Metaschema | [Specification](https://pages.nist.gov/metaschema/specification/syntax/definitions/), page dated 27 October 2026 |
| DocBook 5.0 | `vendor/docbook/5.0/docbook.rng`. Quoted definitions are the schema's element documentation |

## By construct

These apply to every model.

| OSCAL | DocBook | DocBook definition | NIST basis |
|---|---|---|---|
| Root assembly | `article` | "An article" | One document. OSCAL assemblies nest, and `section` is "A recursive section", so one element serves every level |
| Assembly with a name field (see [names](#name-fields)) | `section`, with that field as its `title` | `section`: "A recursive section"; `title`: "The text of the title of a section of a document or of a formal block-level element" | NIST describes the field as the object's human-readable name |
| Assembly without a name field that contains sections | `section`, titled with its formal name | As above | Formal name |
| Assembly without a name field, otherwise | `varlistentry` in its parent's list: `term` is the formal name, `listitem` holds its content | `variablelist`: "A list in which each entry is composed of a set of one or more terms and an associated description" | Formal name |
| Repeated records of only flags and inline values | `segmentedlist`, one `segtitle` per formal name | "A segmented list, a list of sets of elements" | Decided: `mapping.flat-records-segmentedlist` |
| Flag or scalar field | `varlistentry`: `term` is the formal name, `listitem` holds the value | As above | Formal name |
| `markup-multiline` field with `in-xml="UNWRAPPED"` | Its rendered blocks, without a term | `para`: "A paragraph" | Decided: `mapping.unwrapped-prose` |
| Any other `markup-multiline` field | `varlistentry` whose `listitem` holds its rendered blocks | As above | Decided: `markup.semantic` |
| `markup-line` field | Rendered inline DocBook | | Decided: `markup.semantic` |
| Flag that an `index` constraint indexes | `xml:id` of the element printing its assembly. Not printed | | NIST: "A machine-oriented, globally unique identifier". Decided: `identity.pointer-ids` |
| Value that an `index-has-key` constraint checks | `xref` with `linkend` to the indexed object, with no text of its own. DocBook processing generates the text | "A cross reference to another part of the document" | NIST's index names the target |
| `uri` or `uri-reference` value of a link | `link` with `xlink:href`; the value is its text | "A hypertext link" | Datatype |
| `ip-v4-address`, `ip-v6-address` | `systemitem class="ipaddress"` | "A system-related item or term" | Decided: `mapping.scalar-elements` |
| Any other scalar value | `phrase` with the datatype as its `role` | "A span of text" | Decided: `mapping.scalar-elements`, `output.datatype-role` |

A `section` must have content after its title. When an object's only values are its title and its
indexed identifier, the identifier prints as an entry.

## By definition

Where a specific OSCAL definition matches a specific DocBook element.

| OSCAL | DocBook | DocBook definition | NIST description |
|---|---|---|---|
| `metadata/title` | `article/info/title` | `info`: "A wrapper for information about a component or other block" | "A name given to the document, which may be used by a tool for display and navigation" (formal name "Document Title") |
| `metadata/published` | `info/pubdate` | "The date of publication of a document" | "The date and time the document was last made available". Decided: `mapping.scalar-elements` |
| `implemented-requirement/@control-id` | `label` attribute of its `section` | "Specifies an identifying string for presentation purposes" | "A reference to a control with a corresponding id value". The section's title is the formal name "Control-based Requirement" |
| `back-matter` | `bibliography` | "A bibliography" | "A collection of resources that may be referenced from within the OSCAL document instance" |
| `resource` | `biblioentry` | "An entry in a Bibliography" | "A resource associated with content in the containing document instance" |
| `resource/rlink/@href` | `biblioid class="uri"` | "An identifier for a document" | "A URL-based pointer to an external resource" |

`metadata` itself takes the construct rules: a `section` titled "Document Metadata". The `info` entries
above are additional, because DocBook processing suppresses `info` (`mapping.properties-visible`).

### Name fields

A field is a name field when NIST's description says it is the object's human-readable name:

| Assembly | Field | NIST description |
|---|---|---|
| `system-component` | `title` | "A human readable name for the system component." |
| `role` | `title` | "A name given to the role, which may be used by a tool for display and navigation." |
| `party` | `name` | "The full name of the party. This is typically the legal name associated with the party." |
| `information-type` | `title` | "A human readable name for the information type. This title should be meaningful within the context of the system." |
| `leveraged-authorization` | `title` | "A human readable name for the leveraged authorization in the context of the system." |

Other SSP assemblies with a `title` field (`authorized-privilege`, `location`, `protocol`, `resource`,
`system-user`) need their descriptions checked the same way before they are added.

### Considered, without a match

| OSCAL | Closest DocBook | Why it does not match | Mapping |
|---|---|---|---|
| `remarks`: "Additional commentary about the containing object" | `note`: "A message set off from the text"; `remark`: "intended for presentation in a draft manuscript" | Neither is commentary | Construct rule |
| `revision`: "An entry in a sequential list of revisions" | `revision` | DocBook requires a `date`; both OSCAL revision dates are optional | Construct rule |
| `metadata/version`: "Used to distinguish a specific revision of an OSCAL document" | `releaseinfo`: "Information about a particular release of a document" | A revision is not a release. `revnumber` matches but is valid only inside `revision` | Construct rule |
| `metadata/last-modified`: "The date and time the document was last stored for later retrieval" | `date`: "The date of publication or revision of a document" | Storing is neither publication nor revision | Construct rule |

## References to other documents

OSCAL documents refer to each other: a system security plan inherits from a leveraged plan, and a
plan cites the component-definitions its components came from. The library converts one document
at a time (contract, [Inputs and outputs](contract.md#inputs-and-outputs)), so a reference into
another document cannot be a `linkend`. DocBook's element for it is `olink`:

| DocBook | Definition |
|---|---|
| `olink` | "A link that addresses its target indirectly" |
| `@targetdoc` | "Specifies the URI of the document in which the link target appears" |
| `@targetptr` | "Specifies the location of the link target in the document" |

Each document is converted separately with the same identity rules, so an object's anchor is the
same wherever it is referred to. The `targetdoc` is the authored URI of the other document. The
composer supplies DocBook XSL's olink target database for the documents it publishes together; this
is the declared outbound reference that `links.resolve-or-fail` leaves to the composition boundary.
DocBook processing generates the link text from a titled target. For an untitled target, the
`olink` holds the authored value.

### System security plan exports

| OSCAL | DocBook | NIST basis |
|---|---|---|
| `leveraged-authorization/link[@rel='system-security-plan']/@href` | `link xlink:href` with the authored value, and the `targetdoc` of every `olink` that resolves through this leveraged authorization | `rel` value: "A reference to the system security plan for the leveraged authorization" |
| Component prop `leveraged-authorization-uuid` | `xref` to the leveraged authorization in this document | "UUID of the related leveraged-authorization assembly in this SSP" |
| Component prop `inherited-uuid` | `olink`: `targetdoc` from the component's leveraged authorization, `targetptr` the leveraged plan's component anchor | "UUID of the component as it was assigned in the leveraged system's SSP" |
| `inherited/@provided-uuid` | `olink`: `targetdoc` from the leveraged authorization of the by-component's component, `targetptr` the leveraged plan's `provided` anchor | "A machine-oriented identifier reference to an inherited control implementation that a leveraging system is inheriting from a leveraged system" |
| `satisfied/@responsibility-uuid` | The authored value | "A machine-oriented identifier reference to a control implementation that satisfies a responsibility imposed by a leveraged system". NIST indexes no `responsibility` and does not say which leveraged system, so there is no defined target |

### Component-definitions

An SSP has no import of a component-definition. A plan cites one through back matter: the component
links with `rel="reference"` to a `#` resource whose `rlink` is the component-definition.

| OSCAL | DocBook | Basis |
|---|---|---|
| The component's `link` to `#` a resource | `xref` to that `biblioentry` | Decided: `links.resolve-or-fail` |
| The resource's `rlink/@href` | `biblioid class="uri"`, and an `olink` with that `targetdoc` when the composer publishes the component-definition too | `rlink`: "A URL-based pointer to an external resource" |

NIST defines no link from a copied component to the component-definition component it came from, so
the mapping makes none. The component's authored UUID is its only connection.

### What this needs

- **The projection:** descendant index paths. NIST indexes `provided` as
  `implemented-requirement//by-component/export/provided` (`by-component-export-provided-uuid`). The
  projection does not yet read `//` paths, so it gives `provided` no anchor.
- **The publisher:** an olink target database as a staged input. Sheetfed refuses
  `target.database.document` in job styles by design (its decision 0033), so olinks need a supported
  input there before they resolve.
- **The composer:** the set of documents published together and where each is published.

## Upstream gaps

Recorded, not repaired (`source.pure-nist`). They show in the output as NIST wrote them.

- **Responsibilities have no index.** NIST 1.2.3 indexes `provided` but not `responsibility`, and
  `satisfied` names no leveraged authorization, so a `responsibility-uuid` has no defined target.

- **References without an index.** NIST 1.2.3 indexes neither `by-component/@component-uuid` nor
  `leveraged-authorization/party-uuid`, so they print as values, not cross references.
- **Placeholder formal names.** The `title` of `information-type` and of `leveraged-authorization` is
  formally named "title field", and `leveraged-authorization/party-uuid` "party-uuid field". As name
  fields, the two titles print as section titles, so only "party-uuid field" prints.
- **Conditional indexes.** `member-of-organization` refers to an index of organization parties only.
  The projection reads unconditional indexes, so it prints as a value.

## Needed before implementation

- The projection does not yet expose `in-xml`. The pinned graph carries it: in the SSP model only
  `prose` is UNWRAPPED, so every SSP `description` takes a term.
- Each other supported model needs its name fields and definition rows checked under the same rule.
