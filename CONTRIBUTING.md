# Contributing to Sleighproof

Thanks for helping the North Pole ship safer patches. Sleighproof is small on purpose: one state machine, three court agents, one sandbox runner, one Droid runner. Most changes touch one of those four files.

> The one rule: **no change may let a patch reach production that the deterministic gate would have rejected.** If your PR touches the gate, the court, the sandbox, or the ship path, say so in the PR template and add a test.

## Dev setup

Requirements: **Node 24+**, **git**, and API keys for Factory and Anthropic.

```bash
git clone https://github.com/vnmoorthy/sleighproof.git
cd sleighproof
npm i

# Factory Droid CLI (the patcher). Without it, Sleighproof falls back to a Claude patcher.
npm i -g droid

cp .env.example .env.local
```

Fill in `.env.local`:

```bash
FACTORY_API_KEY=fk-...        # https://app.factory.ai/settings/api-keys
ANTHROPIC_API_KEY=sk-ant-...  # used by the court (Prosecutor, Defender, Judge)
```

Then:

```bash
npm run dev                         # http://localhost:3000
node --test toyshop/test/*.test.mjs # Toy Shop baseline tests
npx tsc --noEmit                    # typecheck
npm run lint
```

Open the app, break the Toy Shop (try the `santa50` code), and watch the ticket go through Droid, court, gate, and ship.

Keys are only read on the server. Never import them into a client component, and never commit `.env.local` (it is gitignored).

## Architecture pointers

| File | What it does |
|---|---|
| `src/lib/orchestrator.ts` | The trial **state machine**: intake card, then rounds of patch, prosecute, validate, run x3, defend, judge, gate. Owns the Nice Score, `SHIP_THRESHOLD` (70), `MAX_ROUNDS`, human escalation, ship, and rollback. |
| `src/lib/court.ts` | The **court agents**: `prosecute()` writes adversarial `node:test` files, `defend()` objects to invalid tests, `judge()` rules on objections and may lower (never raise) the score. |
| `src/lib/sandbox.ts` | The **sandbox runner**: per-trial git workdirs, `runSuite()` / `runTestFile()` with TAP parsing, `cloneDir()` for the validity check against the original code. |
| `src/lib/droid.ts` | The **Factory Droid runner**: `droid exec` with `stream-json` output inside the sandbox dir, plus a Claude `fallbackPatch()` when the CLI is missing. |
| `src/lib/store.ts` | Append-only ledger of events, used for live streaming and replay. |
| `src/lib/shop.ts` | The live Toy Shop code, versioned for swap and rollback. |
| `toyshop/` | The demo system under test (`cart.mjs`) and its baseline tests. |

The flow in one line: **ticket -> Droid patch -> tamper check -> Prosecutor tests -> must fail on original -> 3x parallel sandbox runs -> Defender objections -> Judge rulings -> deterministic gate -> NICE ships / NAUGHTY goes back.**

## Adding a new court role

Say you want a **Bailiff** that flags performance regressions.

1. **Write the agent** in `src/lib/court.ts`, following `defend()` / `judge()`: a typed result interface, a `claude({ role, model, maxTokens, system, prompt })` call, `extractJson()` with safe defaults if parsing fails, and the `usage` returned so costs show up on the receipt.
2. **Keep it advisory.** A role may produce tests, objections, or a score adjustment **of 0 or below**. It must never flip a verdict directly. The gate in `orchestrator.ts` counts red tests and nothing else.
3. **Wire it into the state machine** in `src/lib/orchestrator.ts`: add a `stage(trial, '...')`, call your agent, `trial.usage.push(r.usage)`, and `emit(trial.id, '<role>', '<role>.<event>', payload)` so the ledger and replay pick it up.
4. **Add the role to types** in `src/lib/types.ts` if it emits a new actor or event kind.
5. **Show it in the UI** (courtroom feed) and add a line to the README "How it works" section.
6. **Test the unhappy path:** what happens when the model returns garbage JSON or times out? The trial must still reach a verdict.

## Coding style

- TypeScript strict. No `any` unless you are parsing model output, and then narrow it right away.
- Server-only modules start with `import 'server-only'`.
- Prefer small pure functions; side effects live in the orchestrator.
- Every user-visible pipeline step emits a ledger event. If it isn't in the ledger, it didn't happen.
- Model prompts ask for JSON only, and every parse has a fallback.
- Keep PRs focused. One behavior change per PR, with a test or a recorded trial that shows it.
- Commit messages: imperative mood, e.g. `court: add bailiff perf role`.

## Pull requests

1. Fork, branch from `main`, and make your change.
2. Run `npx tsc --noEmit`, `npm run lint`, `node --test toyshop/test/*.test.mjs`, and `npm run build`. CI runs the same steps.
3. Fill in the PR template, including the **Trust impact** section.

By contributing you agree that your contributions are licensed under the [MIT License](LICENSE) and that you will follow our [Code of Conduct](CODE_OF_CONDUCT.md).
