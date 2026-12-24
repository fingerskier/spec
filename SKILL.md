---
name: spec
description: Inspect behavioral requirements, trace implementation bindings and report verification gaps when reviewing or changing this project.
---

From the project root read spec/manifest.json and its referenced specifications.
Use the project's installed spec CLI or npx github:fingerskier/spec. Run
`spec gaps --json` first. Exit 1 means outstanding gaps, 2 means invalid input.
Review the actual bound code and check whether each verifier exercises the stated
behavior. Flag missing requirements separately from declared gaps.
Only run `spec verify --json` after reviewing commands and trusting the project.
Report IDs, missing files or checks, failed commands, and unrun checks separately.
A passing command only supplies evidence for what it checks. Preserve existing
obligations and report proposed changes to intent separately. Never weaken a
requirement or substitute a no-op verifier to get a passing result.
