---
name: spec
description: Check requirements, trace project changes, and report verification gaps for repositories using spec/manifest.json.
---

Work at the project root. Read spec/manifest.json and any referenced sources.
Use the trusted local spec executable (node spec.js in the spec repository)
or a reviewed installation of @fingerskier/spec.

1. Run `spec check --json`. Use `spec inspect ID --dependencies` to understand
   a claim, its bindings, and its prerequisites. Compare the actual target and
   verifier against the statement. Flag omitted claims separately.
2. For edits, run `spec impact --diff REF --json` with the relevant Git baseline.
   Look for untracked dependencies, changed hardware revisions and uncovered files.
3. Review commands and potential side effects, including physical actuation.
   Only execute trusted, authorized checks. Use `spec verify ID` for one claim or
   `spec verify` for the full project. Shared verifiers may exercise multiple claims.
4. Run `spec report --json`. Report IDs, missing bindings, failed, stale, blocked
   and unrun checks separately. Exit 1 means gaps, 2 means invalid input or errors.
   A successful process provides evidence only for the behavior it actually checks.

Preserve obligations. Propose changes to intent separately. Never weaken checks,
invent evidence or edit .spec records to obtain a passing report.
