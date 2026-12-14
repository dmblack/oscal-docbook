<!-- @description Records the accepted library scope and implementation requirements for future contributors. -->
# Contributor instructions

- This is a standalone OSCAL JSON to DocBook transpilation project. OSCAL Metaschema metadata,
  document types and the original NIST JSON Schemas come from an exactly pinned release of
  `oscal-metaschema-typescript` (dmblack/oscal-metaschema-typescript), traceable to pinned NIST
  sources. Read structure from its metadata graph and validate with the schema it ships; never
  use OSCAL Ops outputs or derive structure from other sources.
- Keep OSCAL behavior pure to the NIST sources. Do not add, relax or repair upstream rules here,
  even known upstream defects; document them and pin their observed behavior in tests.
- Preserve source content in a complete, digest-bound delivery: ordinary DocBook, the exact retained
  OSCAL source, bindings and accounting. Preservation does not require printing every flag or value.
  A declared, versioned publication mapping may carry nonprinted fields on printed ancestors; no
  silent omission, invented values, source repairs or formatter-specific layout repairs are allowed.
- Separate source occurrence identity, rendered-region identity and Metaschema use-site identity.
  Prefer scoped OSCAL identities for anchors; retain pointers as current addresses. Document the
  limits of anonymous fallback and leave persistent editing reconciliation to the consumer.
- Bind every insert occurrence, including its source span and resolved target, and retain both the
  Metaschema definition and use occurrence against the exact pinned metadata artifact. See
  docs/editor-bindings.md. These are contract requirements, not claims of implemented behavior.
- All developed functions and code sections require JSDoc comments describing their form and purpose.
- Clarify unresolved contract decisions before implementing dependent behavior. Do not invent a
  software license, unsupported model/version support or a lossless round-trip guarantee.
- Keep code, source acquisition, resource generation and verification reproducible and independently runnable.
- The experimental adapter is historical starting code. Passing its tests does not establish the
  new transpiler contract. Keep it separate until individual pieces meet that contract.
