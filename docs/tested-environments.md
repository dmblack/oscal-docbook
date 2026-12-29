<!-- @section Tested environments @description Records where the transpiler has been installed and run from a clean system, what it needed, and what was observed. -->

# Tested environments

Each entry records a clean installation: what the system lacked, what was installed, and what the
transpiler produced. Publishing the DocBook is a separate step with its own requirements, which
are the publisher's to document.

## Ubuntu 24.04 LTS (29 December 2026)

A clean `ubuntu:24.04` container. The source was GitHub's archive of commit `3a5990c` on
`consume-mapping`, standing in for a release.

### Requirements

| Need | Source | Notes |
|---|---|---|
| Node.js 22.19 or later | nodejs.org | `engines` asks for 22.19; [`.node-version`](../.node-version) names 24.14.0. Tested with 26.15.1, checksum verified. Ubuntu's own `nodejs` package is 18.19.1, which is too old. |
| `libatomic1` | Ubuntu (`apt install libatomic1`) | nodejs.org's Linux builds need it, and a base Ubuntu system does not include it: without it, `node` stops with `libatomic.so.1: cannot open shared object file`. |
| `ca-certificates`, `curl` | Ubuntu | Only to download Node and the source. |
| Network access to the npm registry and GitHub | | `npm ci` fetches the pinned mapping package from GitHub. git is not needed. |

The transpiler needs no Java, Jing or other external tool.

### Steps

```sh
# @description Install the exact dependency graph without lifecycle scripts.
npm ci --ignore-scripts

# @description Convert one OSCAL JSON document to DocBook and its binding map.
npm run transpile -- input.json output.xml output.map.json
```

### Observed

- Input: NIST's `examples/ssp/json/ssp-example.json` at oscal-content commit `f0de6d8` (v1.6.0),
  checked against [`oscal-content.lock.json`](../oscal-content.lock.json), with only the back-matter
  resource `remarks` deleted, as a labelled variant past the open remarks clash.
- The DocBook and binding map were byte-identical to those produced on Debian 13 from the same
  commit and the same input file.
- The transpiler validates its input against NIST's unmodified JSON Schema. It does not run
  oscal-cli's constraints.

### oscal-cli on the same input

oscal-cli 3.2.0, from Maven Central (`dev.metaschema.oscal:oscal-cli-enhanced:3.2.0`, SHA-1
checked) on Ubuntu's Java 21, was run on the NIST example, unmodified and as the variant:

- `oscal-cli validate --disable-constraint-validation`: valid.
- `oscal-cli validate`: exit 5, for both. The `import-profile` refers to back-matter resource
  `b78aa3ec-915d-475b-8097-46813fae1825`, described as "NIST Special Publication 800-53 Revision
  5: Moderate Baseline Profile". Its only `rlink` is
  `https://github.com/usnistgov/oscal-content/archive/refs/tags/v1.3.0.zip`, with media type
  `application/oscal.catalog+zip`: a zip of the whole oscal-content repository, served as
  `application/zip`. oscal-cli's profile-resolution constraint cannot load it as a profile and stops
  with `FODC0002`.

This is a defect in NIST's example, not in the transpiler, and is recorded rather than repaired
(`source.pure-nist`). It means that NIST's own SSP example does not pass oscal-cli's full
validation. It is still to be reported upstream.
