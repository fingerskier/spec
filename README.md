# spec

`spec` codifies the link between what must be true and how it's verified.

[How to adopt `spec` in an existing or legacy project](existing.md) includes
copyable agent prompts for finding requirements and closing verification gaps.

## Start in your project root

With Node.js 20+ and npm, run these commands from your project root.
The `impact` command also requires Git.

```sh
npx @fingerskier/spec init --skill
npx @fingerskier/spec check
```

The first check exits with code 1 because the starter has one intentionally
unbound requirement. Replace the statement
and supply a binding and verifier in `spec/manifest.json`. Omit `--skill` to skip
`.agents/skills/spec/SKILL.md`. Init preserves existing files. Ignore `.spec/`
in version control.

For repeated use or CI, install a pinned version locally and commit the lockfile.

```sh
npm install --save-dev --save-exact @fingerskier/spec@0.2.0
npx spec check
```

## One manifest, three relationships

This [hardware example](examples/hardware) checks a saved bench reading.
The included sample is synthetic. The command never drives equipment.

```json
{
  "version": 2,
  "project": "hardware",
  "required": ["bench"],
  "requirements": [
    {"id": "PCB-01", "statement": "Measured output stays between 4.75 and 5.25 V."}
  ],
  "bindings": [
    {"requirement": "PCB-01", "ref": "board:PSU-1/TP3", "revision": "B"}
  ],
  "verification": [
    {"id": "V1", "requirements": ["PCB-01"], "mode": "bench",
     "command": ["node", "verify.cjs"], "inputs": ["verify.cjs", "output-mV.txt"]}
  ]
}
```

Try the [HTTP contract](examples/server), [game simulation](examples/game)
or [spec's own manifest](spec/manifest.json). From a checkout run
`cd examples/hardware` then `node ../../spec.js verify`.

## Commands

Use `npx spec` after local installation, `npx @fingerskier/spec` without
installation, or `node spec.js` in this checkout. Only `verify` and
`impact --verify` run adapters.

| Command | Purpose |
| --- | --- |
| `spec init --skill` | Create the manifest and optional agent instructions |
| `spec check` | Validate the graph, input paths, bindings and required modes |
| `spec inspect PCB-01 --dependencies` | Trace a claim and its prerequisites |
| `spec verify [ID] [--mode bench]` | Run matching checks once each and record results |
| `spec impact --diff main [--verify]` | Find affected claims and optionally run their checks |
| `spec report` | Summarize gaps and current evidence. Bare `spec` does the same |

Use `--json` on any read or verify command. Report also accepts
`--format mermaid` for the graph. Check with `--strict` requires passing
evidence like report. Exit 0 means the selected operation succeeded, 1 means
gaps or failures, and 2 means invalid input or an operational error.
Filtered verification applies evidence checks only to selected modes and IDs.
Use the full report before claiming project coverage.

**Review commands before running them.** Adapters inherit process permissions,
environment and access to connected equipment. Evidence is a local cache.
For protected decisions run trusted checks afresh in an isolated environment.

## Design and development

- [Standard and migration](standard/README.md)
- [Executable adapter protocol](standard/adapters.md)
- [Manifest schema](standard/manifest.schema.json) and [evidence schema](standard/evidence.schema.json)

Run `npm test` for integration tests. CI uses the CLI itself to check, verify
and report on the repository. A self-check can catch regressions, but a bug in
the runner could misreport its own results. Run the tests independently too.

## What coverage means

A covered requirement has complete bindings, checks for every required mode,
and current passing evidence for every linked check. This tells you which
checks passed against the declared inputs. Review the checks themselves to
decide whether they establish the claim. A check that always exits zero can
still leave a false claim marked as covered.
