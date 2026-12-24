# spec
Runnable project specifications.


Connect behavioral requirements to code and executable checks. A project chooses
its specification formats and verification methods. Agents and CI get the same
commands and exit codes across projects.

## Start in a project root

With Node 20+ and Git installed, run

```sh
npx github:fingerskier/spec init --skill
npx github:fingerskier/spec gaps --json
```

Omit `--skill` to create only `spec/manifest.json`. The optional skill lives in
`.agents/skills/spec/SKILL.md`. Repeating init preserves existing files.
The starter intentionally exits 1 on inspection. Replace the example statement,
bind its implementation and add a real check. Review commands before running

```sh
npx github:fingerskier/spec verify --json
```

Pin the GitHub dependency to a reviewed commit in CI. For local development
run `npm test` and `node spec.js verify` here. The [project manifest](spec/manifest.json)
maps two CLI behaviors to their integration tests.

## Manifest v1

Example for a Rust project with an external model

```json
{
  "version": 1,
  "required": ["test"],
  "requirements": [{
    "id": "QUEUE-01",
    "statement": "Replaying an acknowledged message never delivers it twice.",
    "specification": {"format": "quint", "file": "spec/queue.qnt"},
    "implementation": ["src/queue.rs"],
    "additional": ["model"],
    "checks": [
      {"mode": "test", "command": ["cargo", "test", "--test", "replay"]},
      {"mode": "model", "command": ["quint", "verify", "spec/queue.qnt"]}
    ]
  }]
}
```

Use `{"format":"inline"}` when the statement itself is the specification.
Other format names require a file. Paths are relative to the project root.
Each unique ID inherits every project-wide required mode and may add more.
Mode names are project-defined. Supply at least one command per required mode.
All declared checks run, including extras. Use a wrapper executable for complex
workflows. Ensure your runner fails when it selects no tests.

| Command | Behavior |
| --- | --- |
| `gaps` | Validate structure, check file existence and required modes. Checks stay unrun. |
| `verify` | Perform inspection and execute declared checks sequentially, even with binding gaps. |

Both accept `--json`. Exit 0 means no gaps for that action, 1 means gaps or
failed checks, and 2 means malformed input or CLI error. Empty requirements
produce a gap. A malformed manifest prevents any checks from launching.

**Trust boundary.** Verify runs repository commands with your permissions and
environment, without a shell or sandbox. Review them first. Each invocation
uses a 120-second timeout and Node's default output buffer. Failed checks
include up to 3,000 trailing characters of diagnostics. Review before sharing.

File bindings establish traceability only. The CLI doesn't interpret external
models, discover omitted requirements or establish that a test covers a claim.
A zero exit code records a successful command. Proof strength depends on the
selected verifier, specification and assumptions.
