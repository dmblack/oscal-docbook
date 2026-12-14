/** @file Tests for rendering OSCAL markup-line and markup-multiline Markdown as DocBook 5.0. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { element, serializeDocument, serializeNodes, text } from '../src/docbook.mjs'
import { renderMarkup } from '../src/markup.mjs'

/** Repository root, for the vendored DocBook schemas. */
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/**
 * Test insert resolver: a phrase naming the insert, so the output shows where and what was inserted.
 * @param {{type: string, idRef: string}} insert - Insert reference.
 * @returns {Array<object>} DocBook nodes.
 */
function phraseInsert({ type, idRef }) {
  return [element('phrase', { role: `insert-${type}` }, [text(idRef)])]
}

/**
 * Render Markdown and serialize the resulting fragment.
 * @param {string} markdown - Markdown source.
 * @param {'markup-line' | 'markup-multiline'} [datatype] - Markup datatype.
 * @returns {string} Serialized DocBook fragment.
 */
function render(markdown, datatype = 'markup-line') {
  return serializeNodes(renderMarkup(markdown, { datatype, pointer: '/catalog/x', insert: phraseInsert }))
}

/**
 * Run a command, reporting whether it is installed.
 * @param {string} command - Executable name.
 * @returns {boolean} True when the command can be found.
 */
function installed(command) {
  try {
    execFileSync('which', [command], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

test('renders inline constructs with their NIST markup meanings', () => {
  const cases = [
    ['plain & a < b > c', 'plain &amp; a &lt; b &gt; c'],
    ['*em* _em_ **strong** __strong__', '<emphasis>em</emphasis> <emphasis>em</emphasis> <emphasis role="strong">strong</emphasis> <emphasis role="strong">strong</emphasis>'],
    ['`a  b`', '<code>a  b</code>'],
    ['[text *x*](https://example.org/a?b=1&c=2 "Title")', '<link xlink:href="https://example.org/a?b=1&amp;c=2" xlink:title="Title">text <emphasis>x</emphasis></link>'],
    ['<https://example.org/> <user@example.org>', '<link xlink:href="https://example.org/">https://example.org/</link> <link xlink:href="mailto:user@example.org">user@example.org</link>'],
    ['![alt text](images/a.png)', '<inlinemediaobject><alt>alt text</alt><imageobject><imagedata fileref="images/a.png"/></imageobject></inlinemediaobject>'],
    ['![](a.png)', '<inlinemediaobject><imageobject><imagedata fileref="a.png"/></imageobject></inlinemediaobject>'],
    ['H~2~O and 2^10^', 'H<subscript>2</subscript>O and 2<superscript>10</superscript>'],
    ['organization-approved "app stores." Prohibited', 'organization-approved <quote>app stores.</quote> Prohibited'],
    ['the {{ insert: param, ac-1_prm_1 }} value', 'the <phrase role="insert-param">ac-1_prm_1</phrase> value'],
    ['&copy; &#x41; \\*not em\\*', '© A *not em*']
  ]
  for (const [markdown, expected] of cases) assert.equal(render(markdown), expected, markdown)
})

test('pairs quote, subscript and superscript delimiters as the NIST reference parser does', () => {
  const cases = [
    // A quote needs a left-flanking opener and right-flanking closer with no letter or digit outside it.
    ['a 5" pipe and "quoted" text', 'a 5" pipe and <quote>quoted</quote> text'],
    ['x"y"z', 'x"y"z'],
    ['"unclosed', '"unclosed'],
    ['\\"escaped\\"', '"escaped"'],
    ['"a "b" c"', '<quote>a <quote>b</quote> c</quote>'],
    ['""double""', '<quote><quote>double</quote></quote>'],
    ['"*em* [l](u)"', '<quote><emphasis>em</emphasis> <link xlink:href="u">l</link></quote>'],
    // Single quotes have no markup meaning in the NIST specification.
    ["it's 'single'", "it's 'single'"],
    // Subscript uses CommonMark flanking; superscript ignores flanking.
    ['a~ b~', 'a~ b~'],
    ['~a~~b~', '<subscript>a</subscript><subscript>b</subscript>'],
    ['x ^ y ^ z', 'x <superscript> y </superscript> z'],
    ['^^x^^', '<superscript><superscript>x</superscript></superscript>'],
    ['^a^^b^', '<superscript>a</superscript><superscript>b</superscript>'],
    // Pairing does not cross emphasis: CommonMark emphasis is resolved first (metaschema-java would pair the quotes).
    ['"a *b" c*', '"a <emphasis>b" c</emphasis>']
  ]
  for (const [markdown, expected] of cases) assert.equal(render(markdown), expected, markdown)
})

test('recognizes inserts only in their exact form and passes them to the resolver', () => {
  const seen = []
  const nodes = renderMarkup('a {{insert:param,p1}} b {{ insert: param, p2 }}', { datatype: 'markup-line', pointer: '/p', insert: /** Record each insert. @param {object} insert - Insert reference. @returns {Array<object>} Nodes. */ (insert) => (seen.push(insert), [text('[]')]) })
  assert.deepEqual(seen, [{ type: 'param', idRef: 'p1', pointer: '/p' }, { type: 'param', idRef: 'p2', pointer: '/p' }])
  assert.equal(serializeNodes(nodes), 'a [] b []')
  assert.equal(render('\\{{ insert: param, a }}'), '{{ insert: param, a }}')
  assert.equal(render('{{ insert: param, a b }}'), '{{ insert: param, a b }}')
  assert.equal(render('`{{ insert: param, a }}`'), '<code>{{ insert: param, a }}</code>')
  assert.equal(render('{{ insert: param, a}}b}}'), '<phrase role="insert-param">a</phrase>b}}')
  assert.throws(() => render('{{ insert: param, 1bad }}'), { code: 'markup.insert-name' })
  assert.throws(() => renderMarkup('{{ insert: param, a }}', { datatype: 'markup-line' }), { code: 'markup.insert-unresolved' })
})

test('keeps markup-line inline: block syntax is text and a blank line fails', () => {
  assert.equal(render('1. Introduction'), '1. Introduction')
  assert.equal(render('# Not a heading'), '# Not a heading')
  assert.equal(render('- not a list > or quote'), '- not a list &gt; or quote')
  assert.equal(render('[Assignment: organization-defined]'), '[Assignment: organization-defined]')
  assert.equal(render('two\nlines'), 'two\nlines')
  assert.equal(render(''), '')
  assert.throws(() => render('a\n\nb'), { code: 'markup.line-blocks', line: 3, column: 1 })
})

test('renders multiline blocks as DocBook blocks', () => {
  const cases = [
    ['one\n\ntwo', '<para>one</para><para>two</para>'],
    ['# H1\n\n##### H5\n\n###### H6', '<bridgehead renderas="sect1">H1</bridgehead><bridgehead renderas="sect5">H5</bridgehead><bridgehead renderas="other" otherrenderas="sect6">H6</bridgehead>'],
    ['- a\n- b', '<itemizedlist spacing="compact"><listitem><para>a</para></listitem><listitem><para>b</para></listitem></itemizedlist>'],
    ['- a\n\n- b', '<itemizedlist><listitem><para>a</para></listitem><listitem><para>b</para></listitem></itemizedlist>'],
    ['1. a\n2. b', '<orderedlist spacing="compact"><listitem><para>a</para></listitem><listitem><para>b</para></listitem></orderedlist>'],
    ['0. a', '<orderedlist spacing="compact" startingnumber="0"><listitem><para>a</para></listitem></orderedlist>'],
    ['-\n- b', '<itemizedlist spacing="compact"><listitem><para/></listitem><listitem><para>b</para></listitem></itemizedlist>'],
    ['> quoted\n>\n> - item', '<blockquote><para>quoted</para><itemizedlist spacing="compact"><listitem><para>item</para></listitem></itemizedlist></blockquote>'],
    ['>', '<blockquote><para/></blockquote>'],
    ['```json\n{"a": 1}\n```', '<programlisting language="json">{"a": 1}</programlisting>'],
    ['    indented\n    code', '<programlisting>indented\ncode</programlisting>'],
    ['```\n```', '<programlisting/>'],
    ['| A | B |\n|:--|--:|\n| 1 | *2* |\n| 3 |', '<informaltable><tr><th align="left">A</th><th align="right">B</th></tr><tr><td align="left">1</td><td align="right"><emphasis>2</emphasis></td></tr><tr><td align="left">3</td><td align="right"/></tr></informaltable>'],
    ['| A |\n|---|', '<informaltable><tr><th>A</th></tr></informaltable>']
  ]
  for (const [markdown, expected] of cases) assert.equal(render(markdown, 'markup-multiline'), expected, markdown)
})

test('fails with a located diagnostic where no faithful representation is defined', () => {
  const cases = [
    // The only raw HTML in NIST oscal-content: SP 800-53 rev5 SC-11, whose XML has the literal text &lt;BREAK&gt;.
    ['markup-line', 'such as using the <BREAK> key, which', 'markup.raw-html', 1, 19],
    ['markup-multiline', '<div>\nx\n</div>', 'markup.raw-html', 1, 1],
    ['markup-line', 'a <q>b</q>', 'markup.raw-html', 1, 3],
    ['markup-multiline', 'a  \nb', 'markup.hard-break', 1, 2],
    ['markup-line', 'a\\\nb', 'markup.hard-break', 1, 2],
    ['markup-multiline', 'a\n\n---', 'markup.thematic-break', 3, 1],
    ['markup-multiline', '[a]\n\n[a]: https://example.org/', 'markup.link-reference', 1, 1],
    ['markup-line', '![alt](a.png "title")', 'markup.image-title', 1, 1],
    ['markup-multiline', '| A |\n|---|\n| 1 | 2 |', 'markup.table-cells', 3, 5],
    ['markup-multiline', '```js title\nx\n```', 'markup.code-info', 1, 1],
    ['markup-line', 'x ~*em*~', 'markup.docbook-content', 1, 3],
    ['markup-line', '^"q"^', 'markup.docbook-content', 1, 1],
    ['markup-line', 'a\u0001b', 'markup.xml-character', 1, 2]
  ]
  for (const [datatype, markdown, code, line, column] of cases) {
    assert.throws(() => renderMarkup(markdown, { datatype, pointer: '/catalog/x', insert: phraseInsert }), (error) => {
      assert.equal(error.name, 'MarkupError', markdown)
      assert.deepEqual({ code: error.code, pointer: error.pointer, line: error.line, column: error.column }, { code, pointer: '/catalog/x', line, column }, markdown)
      assert.match(error.message, /\(\/catalog\/x, Markdown line \d+, column \d+\)$/)
      return true
    })
  }
  assert.throws(() => renderMarkup('x', { datatype: 'markup' }), TypeError)
})

test('reads NIST-converted Markdown as CommonMark even where it disagrees with the NIST XML', () => {
  // SP 800-53 rev5 back matter: the XML has `<em> Security and Privacy Controls …</em>`. The published JSON's
  // `* Security …*` opens with `*` followed by a space, which CommonMark does not read as emphasis.
  const title = 'NIST Special Publication 800-53, Revision 5: * Security and Privacy Controls for Information Systems and Organizations* (PDF)'
  assert.equal(render(title), title)
  // SP 800-53 rev5 CM-8: the XML ends with an empty `<p/>`. The JSON's trailing blank lines are not a paragraph.
  assert.equal(render('Organizational personnel with component inventory management responsibilities\n\norganizational personnel with security responsibilities\n\n', 'markup-multiline'), '<para>Organizational personnel with component inventory management responsibilities</para><para>organizational personnel with security responsibilities</para>')
})

test('follows CommonMark for character references to characters XML cannot carry', () => {
  // CommonMark replaces a reference to a control character with U+FFFD; the renderer does not alter that result.
  assert.equal(render('a&#1;b'), 'a�b')
})

test('produces DocBook that validates and processes with DocBook XSL 1.79.2', (t) => {
  const line = 'organization-approved "app stores." H~2~O 2^10^ ^[l](u)^ ~![a](i.png)~ *em* **st** `c` [link *x*](https://example.org/ "T") ![alt](img.png) {{ insert: param, ac-1_prm_1 }} "q *e* `c`"'
  const multi = '# H1\n\n## H2 *e*\n\n###### H6\n\npara "q" {{ insert: param, p }}\n\n- a\n- b\n  - nested\n\n  ## heading in item\n\n3. x\n4. y\n\n> q\n>\n> - in quote\n\n>\n\n-\n\n```json\n{"a":1}\n```\n\n    indented\n\n| A *e* | B |\n|:-|-:|\n| 1 "q" | ![i](x.png) |\n| 3 |\n\n| only |\n|---|'
  const document = serializeDocument(element('article', {}, [
    element('info', {}, [element('title', {}, renderMarkup(line, { datatype: 'markup-line', insert: phraseInsert }))]),
    element('section', {}, [element('title', {}, [text('Section')]), ...renderMarkup(multi, { datatype: 'markup-multiline', insert: phraseInsert })])
  ]))
  if (!installed('jing')) return t.skip('jing is not installed')
  const directory = mkdtempSync(path.join(tmpdir(), 'oscal-docbook-markup-'))
  t.after(/** Remove the temporary directory. @returns {void} */ () => rmSync(directory, { recursive: true, force: true }))
  const file = path.join(directory, 'markup.xml')
  writeFileSync(file, document)
  execFileSync('jing', [path.join(ROOT, 'vendor/docbook/5.0/docbook.rng'), file])
  execFileSync('jing', [path.join(ROOT, 'vendor/docbook/5.0/docbook.sch'), file])

  const saxon = '/usr/share/java/saxon-6.5.5.jar'
  const stylesheets = '/usr/share/xml/docbook/stylesheet/docbook-xsl-ns'
  if (!existsSync(saxon) || !existsSync(stylesheets)) return t.skip('Saxon 6.5.5 or DocBook XSL (namespaced) is not installed')
  for (const output of ['html', 'fo']) {
    execFileSync('java', ['-cp', saxon, 'com.icl.saxon.StyleSheet', '-o', path.join(directory, `markup.${output}`), file, path.join(stylesheets, output, 'docbook.xsl')], { stdio: ['ignore', 'ignore', 'pipe'] })
  }
})
