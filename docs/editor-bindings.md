<!-- @section Editor bindings @description Defines the approved direction for source-preserving editor bindings without claiming an implemented transpiler or wire format. -->

# Editor bindings and publication ownership

<!-- @section Contract status @description Separates the accepted design direction from remaining implementation and format decisions. -->

## Contract status

Status: design contract, 9 December 2026. The approved direction is to separate preserved source
occurrences, printed regions and Metaschema use sites. Stable identity, explicit carrier bindings,
owned parameter inserts and source-linked schema lookup are required of the future interface.
These capabilities are not implemented by the neutral transpiler. This document defines their
acceptance conditions; it does not announce a production API, a finalized serialization schema
or a supported publication profile.

The sidecar remains independent of OSCAL Ops and Sheetfed. Ordinary DocBook carries native
`xml:id` values; editor bindings and source accounting accompany it outside the content. A
publisher may supply page regions for those IDs without understanding OSCAL or the sidecar.
An editor may use the same bindings with another DocBook publisher.

<!-- @section Source preservation @description Binds editing and accounting to immutable source artifacts while allowing publication visibility to be decided separately. -->

## Source preservation

Every publication includes, or has an explicit immutable reference to, its complete original
source bundle. For an OSCAL input this means the original JSON bytes, a SHA-256 digest, its
declared source identity and its selected model/release. The document digest binds the map to
one source snapshot; it is not used as a durable identity prefix for individual elements.
Resolving an external source-bundle reference requires an explicit caller operation. The
transpiler and editor must not fetch resources implicitly.

Source preservation and printed visibility are separate decisions. A field carried by an
ancestor remains present in the original source and occurrence ledger, with a precise editable
binding. Its presence in the source bundle alone does not authorize a publication rule to hide
it. A versioned content mapping must declare what is printed directly, represented through
generated text or carried by another region. Unknown or unsupported content must not disappear
under a generic carrier rule.

The editor verifies the source digest before dereferencing pointers or applying edits. It does
not reconstruct the source from printed text. Replacing the source produces a new snapshot and
map, even where stable element IDs remain the same. Duplicate keys, lost numeric precision and
unsupported constructs remain input or mapping errors under the main [contract](contract.md).

<!-- @section Source occurrences and regions @description Separates exact authored occurrences, printed locations and schema-use context. -->

## Source occurrences and regions

The interface distinguishes three things:

| Record | Meaning |
| --- | --- |
| Source occurrence | A particular populated JSON value or container, addressed by an RFC 6901 pointer in one digest-bound source snapshot. A markup insert additionally identifies a range inside a string. |
| Printed region | A DocBook element with an `xml:id` expected to survive the publication pipeline and receive a native region when its content is laid out. |
| Schema use | The exact Metaschema definition and use site governing that occurrence, including whether it is a flag, member, field value or collection. |

Each supported source occurrence has one accounting entry, with a direct, semantic or carried
disposition. That accounting answers how its value is preserved or contributes to the view.
Region binding is a separate axis: a semantic contribution can have its own anchor or use an
ancestor, while derivation records explain the generated text. Its presentation binding uses
one of two explicit alternatives:

- **Direct:** the occurrence owns a printed element ID. The ID identifies its own content,
  including an inline value where applicable.
- **Carried:** the entry names `carriedBy`, the ID of a printed ancestor that makes its enclosing
  object available to the editor. This records contextual access; it does not claim that the
  field's value was printed or that the ancestor is a direct region for that value.

The alternatives are mutually exclusive. A carrier must exist, must be an ancestor under the
documented content mapping, and must not introduce a cycle. A sibling or unrelated nearby region
is not an acceptable fallback. A direct binding whose region is missing remains a diagnostic;
it cannot silently become carried after layout. The editor can list carried fields in the
ancestor's side panel without manufacturing invisible regions for them.

Generated labels, resolved link labels and placeholder text have separate derivation records.
They never masquerade as authored source values. Reusing an authored value at another location
creates a recorded derived occurrence rather than a second source owner. Empty containers,
empty strings, `false`, `0` and repeated equal values retain their distinct source occurrences.

<!-- @section Identity @description Defines source-based native XML identity, scoped collision checks and the limits of anonymous fallback stability. -->

## Identity

Generated IDs use the reserved `oscal-` prefix and form valid XML NCNames. Their identity key
contains a document/component scope and the source identity of the represented object. Native
OSCAL identity is used where present: for example a control, part or parameter `id`, or an
object's `uuid`. Identity roles and scopes come from the pinned model and documented mapping;
an arbitrary property named `id` is not automatically a globally unique identifier.

Descendant fields derive their identity from the nearest identified ancestor plus their schema
use and local role. Inserting an unrelated property or moving an identified object within its
declared identity scope must not renumber existing identified objects and their bound fields.
Moving an object into a different local identity scope can change its key; cross-scope editing
continuity is a consumer reconciliation task. Recursive or repeated use of one
definition must not merge distinct source objects. A readable fragment may aid inspection, but
its label or printed text must not become the identity key.

Native source identifiers can contain characters unavailable in XML NCNames, and two scopes can
reuse the same lexical identifier. A specified, versioned encoding preserves the distinction
between these inputs. Removing punctuation, lowercasing identifiers or replacing arbitrary
characters with the same separator is insufficient. Every run checks the complete generated
ID inventory for collisions and fails with both source locations if a collision remains. A
digest used in an encoded ID supplements its documented identity key; collision checks remain
mandatory.

For an anonymous object, the fallback key includes its identified parent's key, schema use or
name, and ordinal among siblings of that same use/name. This limits changes caused by inserting
other kinds of sibling. Inserting or moving an anonymous sibling of the same kind can still
change fallback IDs, as can changing the object's identifying fields. The map reports which
IDs use this fallback; it must not advertise universal stability across edits.

Consumers retain responsibility for persistent comment identity, reconciliation across source
revisions, and anonymous-object identity beyond these guarantees. A consumer-provided identity
registry, if introduced, belongs to an explicitly versioned input contract and does not modify
OSCAL source bytes. The exact NCName encoding and any registry protocol remain
[open decisions](#open-decisions).

<!-- @section Schema bindings @description Preserves both definition and use-site links under exact metadata provenance without copying model facts into each source entry. -->

## Schema bindings

A schema binding identifies a readable `definitionPath` and the applicable `occurrenceId`, with
a facet distinguishing root, member, flag, field value and collection. Root definitions have no
member occurrence; this absence is explicit. A flagged field's object, its value member and its
flags must be distinguishable even when several entries refer to the same field definition.
Array containers and individual member occurrences also have distinct facets.

Definition paths are lexical model names, such as
`oscal-metadata:assembly:metadata/assembly:role`, rather than source-document JSON pointers or
invented JSON Schema paths. They are unique within the selected model artifact; they are not a
promise that a definition retains the same path across OSCAL releases. Resolved definition IDs
may be included for exact graph navigation.

The use-site link is necessary. A shared definition can occur with different cardinalities,
required flags, names, documentation, datatypes, defaults or choice membership. An editor must
not read the definition alone and assume these are the effective facts. The pinned metadata
artifact supplies the occurrence and its enclosing groups; the source pointer supplies the
actual object and siblings in the current snapshot. Full Metapath constraint evaluation remains
a separate downstream responsibility.

Graph-local definition, occurrence and group IDs are meaningful only with their exact metadata
artifact. The map pins its package name/version and package integrity or content digest, selected
OSCAL release/model, original JSON Schema digest, and metadata implementation/source-lock
identity. Lookup against a different artifact fails explicitly. Readable paths do not justify
silently substituting a newer artifact.

The shared binding dictionary refers to the authoritative metadata instead of repeating editor
kind, datatype and cardinality on every source entry. Editor control selection remains consumer
policy. Additional published facts must identify their authority and must not become a second,
independently maintained model.

NIST JSON Schema behavior and Metaschema declarations remain separate. For example, a required
Metaschema flag can be absent from a published schema's `required` list. The map preserves the
Metaschema link and original schema provenance without repairing either. An editor may explain
the difference; it must not report Metaschema requirements as an observed JSON Schema
validation result. The pending metadata JSON-binding API is not present in the currently pinned
`2026.12.9-rc.1` package, so adopting it requires a separately verified artifact update.

<!-- @section Insert bindings @description Distinguishes an authored insert token, its rendered region, its resolved parameter target and generated placeholder text. -->

## Insert bindings

Each authored parameter insert receives its own inline printed owner. The source binding
records the containing JSON string pointer and an end-exclusive range in that string's decoded
UTF-16 code units. Offsets refer to the decoded string value, not the byte offsets of its JSON
escape syntax or the rendered DocBook. The exact string remains available from the digest-bound
source bundle. Range boundaries must not split a surrogate pair.

The insert record retains its exact type and identifier reference, its rendered ID, and the
resolved target's source identity/pointer and schema binding. The token and its target are
different editable things. Clicking the token can select its authored occurrence, while an
explicit editor action opens the referenced parameter. It must not invent a JSON pointer for an
insert that exists only inside markup text.

Repeated inserts referring to one parameter have distinct occurrence owners and the same target
reference. An insert's generated text records its derivation and all contributing sources,
including a parameter label, selection or value where used. A range or occurrence discriminator
is necessary when the same string contains several otherwise identical inserts. Stability of
anonymous inline occurrences is subject to the [identity limits](#identity).

Parameter placeholders remain visibly distinguishable from assigned values under an explicit
mapping rule. Resolving a label must not present an unresolved assignment as settled prose.
The exact placeholder vocabulary, selection/assignment display and mapping across models remain
separate publication decisions. Missing or ambiguous insert targets fail with token and target
context; an optional override must not be inferred from the editor's ability to select a token.

<!-- @section Map format @description Specifies the information and consistency properties of a compact, versioned sidecar without freezing an unimplemented public schema. -->

## Map format

The serialization will have an explicit format version. The following are required information
groups, not finalized property names or a production function signature:

| Group | Required information |
| --- | --- |
| Header | Format and mapping versions; DocBook target; declared document/component scope; exact source-bundle identity and digest; DocBook digest; metadata artifact and model provenance. |
| Schema-use dictionary | Interned definition path, exact use-site reference, facet and optional resolved definition ID under one pinned artifact identity. |
| Source ledger | Every supported populated source occurrence, its source pointer, dictionary reference, accounting disposition and either direct owner ID or explicit carrier ID. |
| Insert records | Parent source pointer, decoded UTF-16 range, reference type/name, own region ID, resolved target and derivation references. |
| Derived records | Rendered location, named derivation rule/version and exact contributing source pointers or ranges. |
| Diagnostics | Stable codes with source context; explicit unsupported content, unresolved references and region/ownership failures. |

Compact JSON is the default transport. Repeated paths, schema facts and provenance belong in
shared dictionaries; whitespace formatting is an optional diagnostic representation. Both forms
decode to the same logical records. Interned keys and ordering are deterministic for identical
declared inputs, with no dependence on locale, object-key insertion order, current time or
working directory. Compression, index layout and record-order conventions remain format design
work; compactness never permits dropping source accounting.

The source bundle supplies exact authored content. A map need not duplicate large strings,
embedded resources or the full Metaschema graph simply to make them accessible. It must retain
enough identity to verify and locate those resources independently. Small maps do not require a
publisher to allocate a layout ID or page region for every carried field.

<!-- @section Composition @description Defines explicit standalone and component boundaries and the checks needed when a host combines authored and OSCAL content. -->

## Composition

The interface distinguishes standalone-document and component outputs explicitly. This is an
approved separation of responsibilities; support for either mode, exact root elements and
public signatures remain unimplemented design work.

A standalone result owns its whole DocBook document and complete map. A component result declares
its permitted insertion context, ID namespace/scope, produced IDs, outbound references, source
bundle and map. It must not depend on undocumented surrounding chapters or metadata. A host
chooses the combined book structure and owns book-level metadata and publication content that
does not originate in the OSCAL input.

Host-authored content can have its own source bundle and a distinct binding origin, such as
`authored`; it must not claim an OSCAL pointer or Metaschema definition. The host preserves the
separate source identities when merging maps. A prefix alone does not prove global uniqueness:
two copies of the same component require different declared scopes or an explicit supported
reuse mechanism.

Composition verifies all IDs, internal links, declared external-component targets and carrier
references against the assembled output. Duplicate IDs, missing destinations or incompatible
map/artifact versions fail before publication. A host that rewrites IDs must rewrite their
references and map bindings atomically, recording the transformation; it may not leave a map
that addresses an earlier component. No OSCAL Ops assembly strategy is assumed here.

<!-- @section Acceptance @description Lists concrete verification cases for the proposed source, identity, metadata, insert and composition contracts. -->

## Acceptance

These are required future acceptance cases, not claims that current tests enforce them:

1. A digest mismatch or wrong metadata artifact is rejected before pointer or schema-use lookup.
   Source bundle bytes and NIST schema bytes remain unchanged through generation.
2. Every supported populated occurrence has one ledger entry, including equal repeated values,
   empty strings/containers, `false` and `0`. Unknown content cannot be hidden by assigning it to
   a carrier.
3. A direct owner exists exactly once in DocBook and survives the supported DocBook-to-FO path.
   Carried fields point to an existing mapped ancestor and do not demand independent regions.
   A missing direct region, unrelated carrier or carrier cycle is diagnosed explicitly.
4. Inserting an unrelated property or moving an identified control within its declared scope
   preserves the IDs of existing identified objects and fields while updating their JSON pointers.
   Different documents, local identity scopes and components do not collide.
5. Identifiers containing punctuation, case differences or non-ASCII characters produce valid,
   distinct NCNames. Deliberately colliding encoded keys fail with both source locations. Tests
   expose the documented changes caused by inserting a same-kind anonymous sibling.
6. Two uses of one definition with different required/cardinality/default or datatype settings
   resolve to their own occurrences. Choice membership, flagged-field values, collection
   containers and repeated items remain distinguishable. JSON Schema/Metaschema divergences
   are reported without changing validation rules.
7. Two identical inserts in one string receive distinct source ranges and inline owners while
   resolving to the same parameter. Escaped JSON, supplementary characters and repeated inserts
   exercise decoded UTF-16 boundaries. Clicking a reference cannot silently edit its target.
8. Insert regions survive supported publication paths. Unresolved assignments are distinguishable
   from assigned values, and generated text records its contributing sources and mapping rule.
9. Compact and diagnostic forms decode to equivalent maps. Independent runs produce identical
   artifacts for identical declared inputs; preservation counts do not change with serialization.
10. Whole-document and component cases declare their boundary. Assembling OSCAL and authored
    components checks duplicate IDs, cross-component links, source origins and carrier closure;
    incompatible or incomplete assemblies fail before layout.

The full-catalog run should additionally report input/output/map bytes, direct and carried
counts, insert counts, elapsed time, pages, peak memory, missing/duplicate regions and text-loss
diagnostics. Performance evidence complements these correctness checks; it does not replace
them or establish a universal resource guarantee.

<!-- @section Open decisions @description Records choices that require resolution before dependent implementation can claim this contract. -->

## Open decisions

- Exact ID encoding, anonymous-ordinal conventions, optional consumer identity-registry inputs
  and the declared scope required for repeated component reuse.
- Final map property names, schema version, interning/index conventions, digest framing and
  separately delivered source-bundle packaging.
- The human-readable parameter assignment/selection notation. The [native mapping](mapping.md)
  decides which occurrences are represented semantically rather than printed, such as identifiers
  as `xml:id`; a carrier mechanism alone does not settle the notation.
- Standalone/component API shape, supported DocBook component roots and host composition protocol.
- Adoption of a published, verified metadata artifact exposing the needed JSON bindings, with
  compatibility checks against the currently pinned release.

These decisions must be resolved before their dependent runtime changes. The experimental
adapter and existing preview measurements are useful evidence, not implementations of this
contract or grounds for a lossless round-trip guarantee.
