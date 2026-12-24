# Spec manifest v2

The normative shape is [JSON Schema 2020-12](manifest.schema.json).
One UTF-8 JSON document lives at spec/manifest.json. The following semantic
rules accompany the schema. Implementations may use any language.

- Project names, statements, formats, roles, revisions and references are
  nonblank strings. Requirement and verifier IDs share a unique namespace.
  Use stable IDs. References to requirements must resolve. The dependsOn
  relation points to prerequisites and must be acyclic.
- required lists project-wide verification modes. A requirement can add
  modes via additional. Each must have a linked verifier. Every declared
  verifier counts toward full coverage, including extra modes.
- Each requirement has a statement. Optionally supply a source file and
  format. An explicit format other than inline needs a source. The CLI
  leaves interpretation of these files to discipline tools.
- Each requirement needs a binding. Use file with optional ref for a symbol,
  route or component, or ref plus revision for an external target. Role is
  descriptive and defaults to implements. File existence is checked. Actual
  symbols, physical identity, roles and revisions are assertions by the author.
- Paths identify individual files relative to the root. Use forward slashes,
  avoid symlinks and list every relevant input. Absolute paths and parent
  traversal are invalid. No implicit import scanning or glob expansion.
- Verification entries can cover multiple claims. Each runs once per invocation.
  A shared result applies to all linked claims. Split checks for finer reporting.
  Project inputs are prepended to each verifier's inputs with duplicates removed.
  Include scripts, fixtures, lockfiles, procedures and configuration as applicable.
- Empty requirements, missing files, incomplete bindings, and missing modes
  are gaps. Unknown IDs, cycles, invalid types or unknown keys are errors.
  A missing verifier input blocks that check. Other gaps do not prevent
  independent checks from running.

## Impact and evidence

From a Git root, impact compares the current worktree with the specified commit,
including staged, unstaged and nonignored untracked paths. A change to a source,
binding file, or verifier input selects its requirements and transitive dependents.
Any manifest change selects all current requirements. Deleted claims, unlisted
dependencies, environment changes and physical modifications need separate review.

Each execution writes the latest [record](evidence.schema.json) under
`.spec/check-<ID>.json`. The CLI fingerprints the project name, required modes,
effective verifier declaration, linked claims and their transitive prerequisites,
bindings, and contents of their source, binding and input files. The reference
implementation uses SHA-256 over JSON and file digests in declaration order.
Cache fingerprints are implementation-specific. A missing record is unrun.
A mismatched fingerprint is stale. Otherwise the last result is passed or failed.
Blocked checks have no new record. Records are unsigned and do not attest to
the machine, toolchain or physical unit. Track changes explicitly in inputs,
adapter version labels and revisions. Coverage counts claims with complete
links and passing evidence for every linked check. Dependencies propagate
change impact. They do not automatically execute prerequisite checks.

## Compatibility

The CLI reads original v1 manifests without rewriting them. The old gaps
command aliases check. To migrate, keep required and each ID, statement and
additional list. Move specification.format and specification.file to format
and source. Turn implementation paths into binding rows and checks into
verification rows with stable IDs and a requirements array. Set project and
version 2. Declare verifier inputs explicitly before relying on freshness.

## Changes during verification

The runner fingerprints inputs immediately before and after each check.
A check that changes its own inputs cannot pass. Later checks use the contents
they actually start with. A final comparison marks earlier results stale if
their inputs have since changed. A manifest change during a check stops the run.
These comparisons cannot detect a temporary change reverted between samples.
The revised fingerprint invalidates older local evidence once. Run a full
verification to refresh it.

When a shared check's inputs change, impact includes every requirement
linked to that check and their transitive dependents. A rename includes
both the removed and added paths. Coverage is evaluated per requirement.
A prerequisite's failed check affects its own coverage, while edits to its
bound files also invalidate dependent evidence.
