<!-- @section Markings @description Defines how security classification markings declared in OSCAL reach printed pages, split across oscal-docbook, a marking scheme module, host policy and the publisher. -->

# Security markings

Status: design, 9 December 2026, revised 27 December 2026. Not implemented. The consumer (OSCAL
Ops) needs this from its first release, so it is designed ahead of the transpiler.

A document's classification is declared in its OSCAL source and printed by the publisher. Each layer
does one part, consistent with the [responsibilities](contract.md#responsibilities):

| Layer | Does | Does not |
| --- | --- | --- |
| OSCAL source | Declares classifications with NIST `marking` properties, on the document or any object. | |
| oscal-docbook | Puts a marking name in DocBook `security` on each element that owns a marked object, and reports a marking table: each name's exact declared values, classes and source pointers. | Choose, rank, combine or format markings. |
| Marking scheme module (portable, supplied by the consumer; not part of oscal-docbook) | Knows one marking scheme (for example Australian Government classifications): which declared values are valid, their order from lowest to highest, and how a portion marking is written. Turns the marking table into the publisher's marking settings. | Approve markings. |
| Host policy | Approves every marking text exactly, as OSCAL Ops does today. | |
| Publisher (Sheetfed) | Prints page and portion markings and checks them in the PDF. | Know OSCAL or any marking scheme. |

Decided on 9 December 2026:

- **Classification only.** OSCAL `marking` properties carry the classification. The DLM or handling
  marking stays a publication request setting, as in OSCAL Ops today.
- **The scheme module is not part of oscal-docbook** (revised 27 December 2026; on 9 December it was
  to live here). Ranking, combining and formatting markings is a scheme concern, not a mapping. The
  consumer supplies the module; oscal-docbook emits only the `security` names and the marking table.
- **Pages show the highest marking on them, and marked content carries a portion marking.** A page's
  marking is chosen from the content actually printed on that page, not from its chapter.

<!-- @section Authorities @description Quotes the definitions each layer relies on. -->

## Authorities

- NIST OSCAL, `src/metaschema/oscal_metadata_metaschema.xml` (commit `e061961`), allowed on any
  `property` in the OSCAL namespace: “A label or descriptor that is tied to a sensitivity or
  classification marking system. An optional class can be used to define the specific marking system
  used for the associated value.”
- DocBook 5.0 RELAX NG, `security` attribute, allowed on every element: “Indicates something about the
  security level associated with the element to which it applies”.
- Sheetfed [decision 0001](https://github.com/dmblack/sheetfed/blob/main/docs/decisions/0001-independent-and-content-neutral.md):
  the publisher “knows nothing about where it came from or what it contains”. Its core therefore cannot
  read OSCAL; it reads only the DocBook `security` names and the marking settings it is given.
- Sheetfed [decision 0006](https://github.com/dmblack/sheetfed/blob/main/docs/decisions/0006-markings-and-strict-mode.md):
  “Jobs supply only the marking text.” Page names must match `^[A-Za-z][A-Za-z0-9_-]*$`, so DocBook
  carries a name and the job carries its text.
- OSCAL Ops `docs/investigations/modular-publishing-pipeline.md` (commit `5c76cdf`), marking authority: “authored content or pack styles cannot grant permission.” A declared marking is
  printed only if host policy approves its text.

<!-- @section Library output @description Defines the security names and marking table oscal-docbook emits. -->

## What oscal-docbook emits

For every object with one or more OSCAL-namespace `marking` properties:

1. The element that owns the object gets `security="<name>"`. The name is derived from the object's
   exact declared values and classes, so identical markings share a name. Names match Sheetfed's
   page-name pattern.
2. The marking table in the sidecar lists each name with its declared values, classes and the pointers
   of the properties that declared them, and each element that uses it.
3. The document's own marking (`metadata` properties) is reported as the document marking.
4. The exact `marking` properties remain in the separate, digest-bound source bundle and source
   accounting. Their printed representation is declared by the mapping; publisher
   limitations never authorize their removal or a change to their values.

The library does not decide what a marking means, whether an object without one inherits its parent's,
or which of several values applies. Those are scheme rules.

For the proposed editor interface, a field carried by a printed ancestor still retains its declared
source boundary and marking. A `carriedBy` association is not permission to discard or silently widen
that boundary. The source map must distinguish a declared boundary from the effective publication
boundary when they differ. See [composition](editor-bindings.md#composition) and
[acceptance](editor-bindings.md#acceptance). This interface is not implemented yet.

<!-- @section Scheme module @description Defines the portable module that applies one marking scheme. -->

## The marking scheme module

A scheme module reads the marking table and returns, for the publisher:

- the usual marking, from the document marking or the publication request;
- the text of each named marking;
- the order of the names from lowest to highest, for choosing a page's marking;
- the portion marking text for each name.

It refuses a declared value its scheme does not define, an object with more than one classification,
and a document marking that conflicts with the publication request. Host policy then approves every
text it produces, before any tool runs.

<!-- @section Publisher @description Lists what Sheetfed needs to print page and portion markings. -->

## What Sheetfed needs

Sheetfed today supports “Named page markings selected through DocBook `security`, on components that
start pages. Other elements cannot introduce a different marking.” Highest-on-the-page markings need
a generic extension, with no OSCAL or scheme knowledge:

1. **`security` on any element.** An element's effective marking is its own name, else its nearest
   marked ancestor's, else the usual marking.
2. **An order of marking names**, supplied by the job, from lowest to highest.
3. **Page markings chosen after layout.** Sheetfed already lays out to FOP's intermediate format before
   rendering the PDF, and already knows which IDs print on which page. Each page's marking becomes the
   highest effective marking among the content printed on it. The band height is fixed, so this does not
   change the layout.
4. **Portion markings.** For an element with its own name, print the name's portion marking text at the
   start of its content, and check in the PDF that it is printed.
5. **Checks.** Every printed region must lie on a page marked at least as high as its effective marking.
   Unknown or unordered names are refused.

These would be proposed to Sheetfed as a feature; nothing has been filed.

<!-- @section Unsupported marking scopes @description Requires explicit publication failure or a caller-approved scheme-based promotion when a publisher cannot honor a declared boundary. -->

## Required behavior for unsupported marking scopes

These are acceptance requirements for the publication interface; they do not claim that marking
emission, publisher capability checks or promotion are implemented.

A marked control, part or other object must not lose its marking because it does not start a new
page. The neutral transpiler retains the declared scope in standard DocBook and the marking table.
The publication integration checks whether its publisher can honor that scope. An unsupported scope
fails publication with the object's source pointer, marking name and unsupported boundary; a
successful XML conversion alone is not a successful marked publication.

A caller may instead explicitly approve conservative promotion under a named, versioned marking
scheme and host policy. The scheme must establish that the effective scope is at least as restrictive
as the declared scope; incomparable or undefined markings cannot be promoted by guessing. This is a
separate publication transformation, never an arbitrary promotion by the neutral library.

Any approved promotion must record the exact declared values and classes, source pointers and
original object boundaries, the effective marking and publication boundaries, the scheme rule and
caller approval. It preserves the original source bundle and declared marking table. The caller
must also record any limitation that remains, such as unsupported portion markings; promotion of a
page boundary does not silently waive that requirement. Final publication either satisfies the
approved contract or fails explicitly.

Acceptance includes a marked control and a marked part inside a component that already shares a
page with other content. Neither may silently inherit the component's lower marking. Test evidence
must distinguish faithful rendering, explicitly approved conservative promotion, and refusal; it
must not report any of them as another outcome.

<!-- @section Open @description Lists the decisions still needed before implementation. -->

## Still to decide

- Whether an object without a marking inherits its parent's, or only the document marking (scheme rule).
- Whether a page with only lower-marked content shows that lower marking or the document marking.
- Where a portion marking is printed for a section, a list entry and a table cell, and its format.
- What happens when the document declares a marking and the publication request asks for a different one.
