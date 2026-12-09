<!-- @section Origin @description Preserves provenance of the extracted prototype and identifies its behavioral limits. -->

# Experimental OSCAL Ops adapter

Copied from `packages/oscal-docbook` at OSCAL Ops commit `578273f` on
`refactor/extract-oscal-docbook`, 9 December 2026. This is a code-only extraction; the private
application repository's history, runtime assets and content are not included.

This package is retained for review, regression evidence and selective reuse. It is **not** the
new library's public API and does not satisfy its [neutral preservation contract](../../docs/contract.md).
It expects Ops-derived schema manifests and publication policies, can suppress content and can
summarize embedded base64. Its historical package name/version are retained to keep its tests
and interfaces understandable.

The accompanying README describes this prototype. Statements there about release gates or
licensing describe its original state; code in this repository is now MIT licensed under the
[project license](../../LICENSE). Passing its tests establishes its existing behavior rather
than compliance with the new contract. The root package exposes no legacy adapter export.

The isolated consumer test now derives an exact runtime dependency lock from the retained package
lock before running offline `npm ci`. This removes its original dependency on cached npm registry
metadata and makes the check runnable after a fresh CI installation. The adapter algorithms are
unchanged.
