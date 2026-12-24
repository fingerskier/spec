# How to adopt `spec` in an existing or legacy project

Start with one part of the project where a regression would matter. Ask an
agent to identify what people rely on, connect those claims to existing
work, and show you what still needs verification.

**Separate intended behavior from observed behavior.** Suppose the export
guide promises every row, but the exporter stops at 1,000. Keep the promise
in the manifest and flag the discrepancy. Ask whether the limit is intentional
before turning it into a requirement.

## 1. Initialize the project

If you've already run `spec init`, skip to the first prompt. To add the
optional agent instructions, you can safely rerun initialization from the
project root. It preserves existing files.

```sh
npx @fingerskier/spec init --skill
```

This creates `spec/manifest.json` and `.agents/skills/spec/SKILL.md` if
missing. Track the manifest in version control and ignore the local
`.spec/` evidence cache. The prompts use `spec` as shorthand for the
[CLI invocation you use in this project](README.md#commands).

## 2. Give the agent a discovery prompt

Copy this after initialization. For a large project, name the workflow or
deliverable you want to cover first.

```text
I've initialized spec in this project. Read the project instructions,
documentation, specifications, artifacts, tests and review procedures.
Read .agents/skills/spec/SKILL.md if present.

Populate spec/manifest.json with the project's essential requirements.
Replace the starter placeholder. Preserve existing requirements and IDs.
Limit project edits to the manifest during this pass.

For each requirement:
- State one observable guarantee or constraint and give it a stable ID.
- Cite the source of the obligation when available. List inferred intent
  and conflicting evidence separately for my review.
- Bind it to the files or revisioned external artifacts that satisfy it.
- Link checks that actually evaluate the claim. Include the scripts,
  fixtures and configuration they depend on as declared inputs.
- Add only genuine prerequisite relationships.

Keep documented requirements even when a binding or check is missing.
Leave the gap visible. Never invent evidence or assume current behavior
is correct just because the project exhibits it.

Run spec check --json. Review verifier commands and side effects before
running them. Run spec verify if all checks are trusted and authorized.
Otherwise run only safe, authorized selections and explain what you skipped.
Run spec report --json.

Summarize the guarantees, their sources, what passed, what failed, and
what remains unverified. List ambiguities and omissions separately.
Recommend which gaps to address first and explain why.
```

Review the resulting manifest before expanding it. Pick a requirement ID
and run `spec inspect ID --dependencies`. Could the linked check pass
while the claim is false? For the export example, a test with ten rows
would miss the limit. A check with 1,001 rows could expose it.

## 3. Ask the agent to close verification gaps

Once you've confirmed the requirements, use this follow-up prompt.

```text
Use spec report to prioritize gaps by the consequences of a missed failure.
Reuse existing checks where they fit. Add focused checks for the agreed
requirements and update their links and inputs in spec/manifest.json.

Show how each new check detects a plausible violation. If a check exposes
a discrepancy, report it separately and preserve the requirement. Leave
changes to the underlying deliverable for a separate decision.

Review commands for safety, run authorized verification, then run spec
report. Summarize new coverage, failures, skipped checks and remaining gaps.
```

## 4. Keep the links current

Add this guidance to `AGENTS.md` or your project's equivalent.

```text
This project uses spec/manifest.json. Before making changes, inspect the
affected requirements and their prerequisites. Preserve existing guarantees.
Update requirements when agreed intent changes. Maintain bindings, checks
and declared inputs as the work evolves.

In Git projects, run spec impact --diff REF with the relevant baseline
commit or branch in place of REF. Review changes to unlisted files too.
Run trusted, authorized checks for the affected requirements, then run
spec report and explain remaining gaps. Never weaken a requirement or
check to obtain a passing result.
```
