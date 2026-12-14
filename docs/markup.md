<!-- @section Markup mapping @description Defines how OSCAL Markdown becomes DocBook 5.0, where each rule comes from, and what fails. -->

# OSCAL markup to DocBook 5.0

Status: markup mapping 1, 9 December 2026. Implemented in [`src/markup.mjs`](../src/markup.mjs).

OSCAL JSON carries `markup-line` and `markup-multiline` values as Markdown. This mapping renders them as
DocBook 5.0 elements with the same meaning. The exact Markdown string remains in the digest-bound
source delivery; its source-map reference need not duplicate the string
([contract](contract.md#preservation)). This delivery interface remains design work.

<!-- @section Authorities @description Orders the sources that define each rule. -->

## Where the rules come from

1. The [Metaschema markup specification](https://pages.nist.gov/metaschema/specification/datatypes/)
   defines the syntax: CommonMark without link references, plus `"quoted"`, `~subscript~`,
   `^superscript^`, `{{ insert: type, id-ref }}` and pipe tables in multiline markup.
2. NIST's markup XSDs (`metaschema-markup-line.xsd`, `metaschema-markup-multiline.xsd`,
   `metaschema-prose-base.xsd`, retained in the pinned metadata package) define the allowed structure.
3. Where the specification is silent, NIST's reference parser,
   [metaschema-java](https://github.com/usnistgov/metaschema-java), decides: delimiter pairing, the
   insert pattern and table cell counts. Its typographic substitutions (curly single quotes,
   `&hellip;` and similar) are presentation, not markup, and are not applied.
4. DocBook 5.0 (the vendored RELAX NG and Schematron) decides what output is valid.

The parser is micromark 4 (CommonMark 0.31.2) with GFM tables and the OSCAL extensions below.

<!-- @section Mapping @description Lists each supported construct with its NIST element and DocBook output. -->

## Mapping

| Markdown | NIST markup | DocBook 5.0 |
| --- | --- | --- |
| `*text*`, `_text_` | `em` | `emphasis` |
| `**text**`, `__text__` | `strong` | `emphasis role="strong"` |
| `` `code` `` | `code` | `code` |
| `"text"` | `q` | `quote` |
| `~text~` | `sub` | `subscript` |
| `^text^` | `sup` | `superscript` |
| `[text](url "title")`, `<url>` | `a href title` | `link xlink:href xlink:title` |
| `<user@example.org>` | `a href="mailto:…"` | `link xlink:href="mailto:…"` |
| `![alt](src)` | `img src alt` | `inlinemediaobject` with `alt` and `imagedata fileref` |
| `{{ insert: type, id-ref }}` | `insert type id-ref` | Nodes supplied by the caller's `insert` resolver |
| Paragraph (multiline) | `p` | `para` |
| `#` … `#####` | `h1` … `h5` | `bridgehead renderas="sect1"` … `"sect5"` |
| `######` | `h6` | `bridgehead renderas="other" otherrenderas="sect6"` |
| `-`, `*`, `+` list | `ul` | `itemizedlist`; a tight list adds `spacing="compact"` |
| `1.` list | `ol start` | `orderedlist`; `startingnumber` when it does not start at 1 |
| `>` quote | `blockquote` | `blockquote` |
| Fenced or indented code | `pre` | `programlisting`; a fence language becomes `language` |
| Pipe table | `table`, `tr`, `th`, `td align` | `informaltable` of `tr`; header-row cells are `th`; `align` kept |

URLs, titles, alt text and code keep their decoded CommonMark values. Nothing is percent-encoded,
resolved or fetched. An empty list item or block quote holds one empty `para`, because DocBook needs a
block there.

`markup-line` is inline content: block syntax such as `1. Introduction` or `# x` stays text, and a
blank line fails. `markup-multiline` yields blocks.

<!-- @section Delimiters @description Defines how quote, subscript and superscript delimiters pair. -->

## Quote, subscript and superscript pairing

These follow metaschema-java's delimiter processors. Each pair uses one delimiter character from each
side, so `^^x^^` nests.

- `"` opens only if left-flanking with no letter or digit before it. It closes only if right-flanking
  with no letter or digit after it. So `5" pipe` and `x"y"z` stay text.
- `~` opens if left-flanking and closes if right-flanking.
- `^` always may open and close, so `x ^ y ^ z` contains a superscript.
- `'` has no markup meaning.
- An escaped delimiter (`\"`, `\~`, `\^`) is text.

Pairing happens within one inline container, after CommonMark emphasis and links. metaschema-java
resolves all delimiters together, so the two can differ when delimiters cross, as in `"a *b" c*`.

<!-- @section Inserts @description Defines the insert construct and its validation. -->

## Inserts

An insert matches metaschema-java's pattern `\{\{\s*insert:\s*(\S+),\s*(\S+)\s*\}\}` and ends at the
first `}}` on its line. Anything else, including an escaped `\{{`, stays text. Its type and `id-ref`
must be XML NCNames, as NIST's `insertType` requires. The renderer never resolves parameter values
itself; the caller's `insert` resolver supplies the DocBook nodes.

The current resolver receives `type`, `idRef` and the containing Markdown string's JSON Pointer,
and returns inline DocBook nodes. It does not yet receive an insert span or produce editor bindings.
The following requirements describe the future interface, not an implemented callback or API.

<!-- @section Insert bindings @description Defines the proposed selectable occurrence and source-span contract without claiming current implementation. -->

## Proposed insert bindings

Each rendered insert needs its own selectable anchor, including repeated inserts of the same
parameter in one Markdown string. That anchor must survive the pinned DocBook XSL path into FO;
an ID on a `link` that the stylesheet drops is insufficient. Selecting an insert must identify
that occurrence, rather than only the surrounding paragraph or the parameter's definition.

The binding records the containing string's JSON Pointer and a half-open span `[start, end)` in
the decoded Markdown string, measured in UTF-16 code units. The span covers the complete original
insert expression, including its delimiters. It is not a byte offset into JSON or an offset into
rendered text. The target parameter is a separate reference, so editing an occurrence and editing
the parameter it refers to remain distinct operations. See [insert bindings](editor-bindings.md#insert-bindings)
and the [interface acceptance gates](editor-bindings.md#acceptance).

An explicit, versioned mapping profile must visually distinguish unresolved assignment or selection
placeholders from source-authored parameter values. A placeholder must not read as an already
decided value. The mapping may generate labels or delimiters, such as an assignment label, only
with provenance identifying the source inputs and mapping rule. It must not invent a parameter
value or silently choose a selection. A missing or ambiguous parameter target remains an error;
an unresolved assignment on an existing parameter is a different condition.

<!-- @section Markup source preservation @description Separates exact source retention from semantic rendering and generated publication text. -->

## Source preservation and generated text

The proposed delivery contract retains the exact source document in a separate, digest-bound source
bundle and preserves each original decoded Markdown value. Semantic rendering and selectable insert
anchors do not modify that source. Generated labels, substituted display text and their source
references belong in separate provenance records; they must not overwrite the original insert or
claim to be authored values. Preservation applies to the complete delivery bundle, while the explicit
mapping profile determines what the DocBook view prints. See [composition](editor-bindings.md#composition).

<!-- @section Failures @description Lists the constructs that fail and why. -->

## What fails

Each failure is a `MarkupError` with a stable code, the string's JSON Pointer and the Markdown line
and column.

| Code | Cause | Reason |
| --- | --- | --- |
| `markup.raw-html` | Inline or block HTML | Strict standards (decided 9 December 2026): CommonMark reads it as HTML, and this version maps no HTML elements. |
| `markup.hard-break` | Trailing double space or `\` line break | No DocBook 5.0 element; not used by NIST content (decided 9 December 2026). |
| `markup.thematic-break` | `---` and similar | Same as hard breaks. |
| `markup.image-title` | `![alt](src "title")` | DocBook 5.0 has no image title; not used by NIST content. |
| `markup.link-reference` | Reference links and definitions | Excluded by the Metaschema specification. |
| `markup.table-cells` | A row with more cells than the header | GFM would drop the extra cells. |
| `markup.code-info` | Text after a fence's language | No place for it in NIST `pre` or DocBook. |
| `markup.docbook-content` | Emphasis, quote or code inside `~sub~` or `^sup^` | DocBook 5.0 `subscript` and `superscript` cannot contain them. |
| `markup.insert-name` | Insert type or `id-ref` not an NCName | NIST `insertType`. |
| `markup.insert-unresolved` | An insert without a resolver | The caller must decide how inserts render. |
| `markup.line-blocks` | A blank line in `markup-line` | Inline content cannot hold paragraphs. |
| `markup.xml-character` | A character XML 1.0 cannot carry | It cannot be preserved. |

<!-- @section Upstream defects @description Keeps strict source interpretation separate from caller-authored transformations of known defective inputs. -->

## Upstream defects and caller transformations

The interface changes above do not relax source interpretation. SC-11's raw `<BREAK>` remains a
`markup.raw-html` failure. The required neutral transpiler also refuses SA-24's missing internal
target `#ac-2_smt.a.5`, under the contract's resolve-or-fail rule. Preview-only replacement text
does not establish supported library behavior.

The neutral library contract provides no override for these refusals. A caller may supply an
explicitly transformed document outside the library, retaining the original
source and recording the transformation, resulting input digest and provenance. That is a new declared
input; it does not change the upstream source or make the library's original refusal disappear.

<!-- @section Evidence @description Records how the mapping was checked against NIST content. -->

## Checked against NIST content

The NIST SP 800-53 rev4 and rev5 catalogs in usnistgov/oscal-content (commit `bc8a528`) contain
24,117 markup values. 24,116 render. For rev5, rendered DocBook was compared with NIST's
authoritative XML, element by element and part by part. The 40 quotes and 530 links match exactly.
Each remaining difference comes from NIST's XML-to-JSON conversion, and tests pin it:

- SC-11 guidance: the XML has the literal text `&lt;BREAK&gt;`, but the JSON's `<BREAK>` is raw HTML
  under CommonMark, so it fails with `markup.raw-html`.
- Two back-matter titles: the XML's `<em> Security and Privacy Controls…</em>` became
  `* Security…*`. CommonMark does not open emphasis on `*` followed by a space, so the asterisks
  are text.
- CM-8 assessment objects: an empty `<p/>` became trailing blank lines, which are not a paragraph.

The tests also validate a document using every supported construct with Jing against the vendored
RELAX NG and Schematron. They process that document with DocBook XSL 1.79.2 (namespaced) under
Saxon 6.5.5, for HTML and FO, without errors. When those tools are not installed, that test is skipped.
