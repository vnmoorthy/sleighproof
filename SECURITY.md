# Security Policy

Sleighproof lets an AI agent write code that can ship to production, so we take its security model seriously.

## Reporting a vulnerability

**Please do not open a public issue.** Report it privately through [GitHub Security Advisories](https://github.com/vnmoorthy/sleighproof/security/advisories/new).

Include what you found, steps to reproduce (a ticket body, prompt, or trial ID is ideal), and the impact. We aim to acknowledge within 72 hours and to agree on a disclosure timeline with you. We credit reporters in the advisory unless you prefer otherwise.

## Supported versions

| Version | Supported |
|---|---|
| 1.x (`main`) | Yes |
| < 1.0 | No |

## Threat model

The core promise: **an LLM can argue, but it cannot vote a red test green.** These are the threats we design against, and the controls in place.

### 1. Prompt injection in tickets

Tickets come from production (Elf on the Shelf) and from users, so their text is untrusted. A ticket could try to tell the Droid or the court to skip tests, approve the patch, or leak secrets.

- The verdict is decided by a **deterministic gate** in `src/lib/orchestrator.ts`: any red test that the Judge did not strike = NAUGHTY. Model output can't override it.
- The Judge can only **lower** the Nice Score (adjustments are clamped to -20..0). It can never raise it.
- The Judge may strike a test only in response to a Defender objection, and every ruling is recorded in the ledger.
- Changes flagged as sensitive, or that score below the auto-ship threshold (70), go to a human instead of shipping on their own.

### 2. Sandbox escape

The Droid and the Prosecutor's tests run code.

- Every trial runs in its own disposable git workdir. Test runs have timeouts (`runTestFile`, 20 s default).
- The production code is only replaced through the versioned live swap after a NICE verdict, and every version can be rolled back.
- The hosted showcase (`sleighproof.vercel.app`) replays recorded trials and does not run arbitrary agent code.
- Hardening the runner further (Vercel Sandbox microVMs, no network) is on the roadmap. Reports of escape paths are very welcome.

### 3. Test tampering

A patcher that edits the tests is grading its own homework.

- **Tamper check:** after each Droid round, the orchestrator runs `git status -- test`. If the patcher touched anything in `test/`, a `gate.tamper` event goes to the ledger and `test/` is **restored** (`git checkout -- test` + `git clean -fdq test`) before any test runs.
- **Validity check:** every Prosecutor test must **fail on the original code** first. That shows it targets the bug and isn't a trivially green test.
- Each suite runs **3x in parallel** sandboxes to catch flaky passes.

### 4. Secrets

- `FACTORY_API_KEY` and `ANTHROPIC_API_KEY` are read **only on the server** (`import 'server-only'` modules). They are never sent to the browser or written into the sandbox, the ledger, or gift receipts.
- `.env*` files are gitignored. Don't paste keys into issues or logs.

### 5. Ledger integrity

The ledger is append-only. Every stage, ruling, verdict, ship, and rollback is recorded with its trial ID, so a shipped patch can always be traced back to the tests it passed.

## Out of scope

- Findings that need a compromised local machine or leaked API keys.
- Rate limiting or cost exhaustion on a self-hosted instance you control.
- The intentionally buggy demo code in `toyshop/` (it's meant to break).
