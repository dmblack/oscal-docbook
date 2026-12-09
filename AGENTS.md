<!-- @description Records the accepted library scope and implementation requirements for future contributors. -->
# Contributor instructions

- This is a standalone OSCAL JSON to DocBook transpilation project. Source structure must come
  directly from pinned upstream NIST schemas and Metaschema definitions, never OSCAL Ops outputs.
- Preserve source content. Editorial suppression, summarization, base64 replacement, report-specific
  grouping and PDF layout repairs do not belong in the neutral transpiler.
- All developed functions and code sections require JSDoc comments describing their form and purpose.
- Clarify unresolved contract decisions before implementing dependent behavior. Do not invent a
  software license, unsupported model/version support or a lossless round-trip guarantee.
- Keep code, source acquisition, resource generation and verification reproducible and independently runnable.
- The experimental adapter is historical starting code. Passing its tests does not establish the
  new transpiler contract. Keep it separate until individual pieces meet that contract.
