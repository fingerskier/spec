# Executable adapter protocol v1

A verifier is any executable that evaluates the specified claims. No SDK or
Node runtime is required by the protocol. Use a wrapper for tools with different
exit conventions. The manifest's optional adapter string identifies the tool
and version for readers and fingerprinting.

1. Launch the command array directly from the project root. The first element
   is the executable and the rest are literal arguments. No shell expansion.
2. Inherit the environment and set SPEC_TASK to JSON of the form
   `{"version":1,"verifier":{...}}`. The verifier is the manifest entry
   with merged inputs. Existing tools may ignore it. Read requirements and
   bindings from spec/manifest.json by ID if needed.
3. Exit zero only when all linked claims passed the intended evaluation.
   Return nonzero for failed, inconclusive or skipped checks. Reject empty
   test selections. Emit diagnostics to stdout or stderr. Standard input is closed.
4. The runner owns evidence records. Launch failures, nonzero exits, signals,
   timeout and buffer overflow count as failures. The Node runner requests
   termination after 120 seconds and limits captured output to 1 MiB per stream.
   It reports up to 3,000 trailing diagnostic characters on failure. Keep
   secrets out of diagnostics. Use an external supervisor for hard deadlines.

A bench adapter might evaluate recorded measurements. A proof adapter might
invoke a compiler against a theorem. The protocol reports command outcomes
and leaves the meaning and strength of the checks to the adapter.
