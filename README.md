<div align="center">

<img src="docs/hero.svg" alt="Naughty or Ship: no patch ships until it survives the trial" width="100%" />

<h3>No patch ships until it survives the trial.</h3>

<p>
  <a href="https://nextjs.org"><img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white"></a>
  <a href="https://factory.ai"><img alt="Factory Droid" src="https://img.shields.io/badge/Factory-Droid-7aa2ff?style=for-the-badge"></a>
  <a href="https://vercel.com"><img alt="Vercel" src="https://img.shields.io/badge/Vercel-deploy-000000?style=for-the-badge&logo=vercel&logoColor=white"></a>
  <a href="https://www.anthropic.com/claude"><img alt="Claude" src="https://img.shields.io/badge/Claude-court-d97757?style=for-the-badge&logo=anthropic&logoColor=white"></a>
  <br/>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-f6c453?style=flat-square"></a>
  <a href="#contributing"><img alt="PRs welcome" src="https://img.shields.io/badge/PRs-welcome-2ee59d?style=flat-square"></a>
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&logo=typescript&logoColor=white">
  <img alt="Built at Sleigh the Backlog" src="https://img.shields.io/badge/built%20at-Sleigh%20the%20Backlog%20SF%202026-c81e3a?style=flat-square">
</p>

<p>
  <a href="#quickstart"><b>Quickstart</b></a> ·
  <a href="#how-it-works"><b>How it works</b></a> ·
  <a href="#demo-script"><b>Demo</b></a> ·
  <a href="#api-reference"><b>API</b></a> ·
  <a href="#security-model"><b>Security</b></a> ·
  <a href="#roadmap"><b>Roadmap</b></a>
</p>

</div>

---

<p align="center"><b>🎄 Live showcase:</b> <a href="https://naughty-or-ship.vercel.app">naughty-or-ship.vercel.app</a> (break the Toy Shop, replay real recorded trials) · <b>🎞 Deck:</b> <a href="deck/index.html">deck/index.html</a> · <a href="deck/naughty-or-ship.pptx">.pptx</a></p>

**Naughty or Ship** is a software factory that takes backlog fixes off your plate, and it is built so you can trust what comes out of it. Production files the ticket itself. A real **Factory Droid** writes the patch, headless, in an isolated sandbox. Then the patch goes **on trial**: a Claude **Prosecutor** writes adversarial tests built to break it, a **Defender** objects to unfair ones, and a **Judge** rules. A **deterministic gate** gets the final say, so the LLMs can't vote a red test green. Patches that fail are **Naughty** and go back to the Droid with the failing tests. Patches that pass are **Nice**: they ship to production with a signed **Gift Receipt**, and you can roll them back with one tap.

> Droids write it. The court tries it. Vercel ships it. The receipt proves it.

## Measured on real runs (Dec 13, 2026)

| | Trial 1 | Trial 2 |
|---|---|---|
| Trigger | Elf on the Shelf (prod crash, `santa50`) | Elf on the Shelf (prod crash, from the shop UI) |
| Round 1 | Droid fixed the crash in ~26 s → **NAUGHTY**: Prosecutor proved stacked/duplicate codes drive totals negative (5 red tests, all failed on the original code too) | **NAUGHTY** for the same bug class |
| Round 2 | Droid fixed the invariant → **NICE 93/100**, 9/9 tests green × 3 sandbox runs | **NICE 93/100** |
| Ticket → shipped | 141 s | ~130 s |
| Court costs (Claude) + Droid | $0.26 | $0.24 |
| Defender objections sustained | 0 (Judge overruled all) | 0 |

The Droid's first patch was a correct, minimal fix for the ticket as written. It would have passed code review. It still let a $9.99 cart be charged -$15.00. **That's the gap Naughty or Ship closes.**

## Why

Agents now write code faster than humans can review it. The bottleneck has moved from *writing the fix* to *trusting it*, so the backlog grows anyway: every agent PR still waits for a person to read it.

- **More agents won't fix that.** What's missing is a process that makes agent output trustworthy without a human in the loop.
- **LLM-as-judge alone isn't enough.** A model can be talked into approving anything. Tests can't.
- **Tests alone aren't enough either.** An agent that writes its own tests grades its own homework.

Naughty or Ship separates the roles. One agent writes the fix, a different agent attacks it, and code decides. Every prosecutor test has to **fail on the original code** first, which shows it actually targets the bug. Then it has to **pass on the patch**. A patch that clears both bars has been tested more adversarially than most human PRs.

## How it works

<div align="center">
<img src="docs/architecture.svg" alt="Architecture: Toy Shop, North Pole Board, Trial Orchestrator, Factory Droid in Sandbox, Prosecutor/Defender/Judge, Deterministic Gate, Ship + Gift Receipt, Ledger, Autopilot" width="100%" />
</div>

1. **The Elf on the Shelf files the ticket.** The live *North Pole Toy Shop* (`/shop`) crashes at checkout: promo code `santa50` in lowercase throws a `TypeError`. The client error reporter POSTs to `/api/elf/report`, which files a card on the **North Pole Board** (`Filed → Droid → On Trial → Naughty/Nice → Shipped`). Nobody typed the ticket. Production filed it.
2. **The Droid patches it.** A real Factory Droid (`droid exec --auto medium -o stream-json`) runs headless in an **isolated sandbox workspace**, a fresh `git clone` for every trial, and patches `cart.mjs`. Its tool calls stream live to the UI over SSE.
3. **The Trial.** Three Claude agents:
   - **Prosecutor** (`claude-haiku`) reads the ticket and the diff, then writes adversarial edge-case tests: stacked promo codes that drive the total negative, duplicate codes, float cents.
   - **Validity check (deterministic):** each prosecutor test must **fail against the original code**, which shows it targets the bug class. The full suite then runs against the patch in **parallel sandbox runs** (the tile grid).
   - **Defender** (`claude-haiku`) can object to invalid tests, and the **Judge** (`claude-sonnet`) rules on each objection.
   - **Deterministic gate:** any red test that wasn't sustained on objection means **NAUGHTY**, whatever the models say. The LLMs can lower the score but can never override a test.
4. **The verdict.** **NAUGHTY** gets a red stamp, and the failing tests go back to the Droid for another round (up to 3). **NICE** gets a gold stamp and a **Nice Score** (0–100) computed from deterministic signals: tests green (a hard gate), prosecutor coverage, blast radius (files and lines changed), sensitive paths (`auth/`, `payments/`, `.env`), and a secret scan.
5. **Ship.** The patched code is promoted to the live Toy Shop as a new version, and a **Gift Receipt** prints in thermal-printer style. It shows the card id, a SHA-256 of the diff, sandbox ids, a test digest, model/tokens/cost per agent, the number of rounds, the verdict, and a QR code to the live shop. **Return gift** rolls back in one tap; **Re-gift** re-applies the patch.
6. **The Ledger.** Every trial is stored as an append-only event log, so you can **replay any trial event by event**. **Autopilot** starts a trial automatically on every production error, so the factory keeps running while you sleep.

### Sequence

```mermaid
sequenceDiagram
    autonumber
    participant Shop as Toy Shop (/shop)
    participant Elf as Elf reporter
    participant Board as North Pole Board
    participant Orch as Trial Orchestrator
    participant Droid as Factory Droid (sandbox)
    participant Pros as Prosecutor (haiku)
    participant Def as Defender (haiku)
    participant Judge as Judge (sonnet)
    participant Gate as Deterministic Gate
    participant Ledger as Ledger

    Shop->>Elf: TypeError at checkout ('santa50')
    Elf->>Board: POST /api/elf/report → card filed
    Board->>Orch: startTrial(card) (manual or Autopilot)
    Orch->>Ledger: append trial.started
    loop up to 3 rounds
        Orch->>Droid: droid exec --auto medium -o stream-json
        Droid-->>Orch: tool calls (SSE) + diff
        Orch->>Pros: ticket + diff
        Pros-->>Orch: adversarial tests
        Orch->>Gate: run tests on ORIGINAL (must fail = valid)
        Orch->>Gate: run suite on PATCH (parallel sandboxes)
        Orch->>Def: failing tests
        Def-->>Judge: objections
        Judge-->>Gate: sustained / overruled
        alt any red, non-sustained test
            Gate-->>Orch: NAUGHTY (failing tests → next round)
        else all green
            Gate-->>Orch: NICE + Nice Score
        end
        Orch->>Ledger: append every event
    end
    Orch->>Shop: promote patch (vN) + print Gift Receipt
```

## Features

| | Feature | What it does |
|---|---|---|
| 🧝 | **Elf on the Shelf** | Client error reporter turns a production crash into a Board card. Zero human-typed tickets. |
| 📋 | **North Pole Board** | Live kanban: `Filed → Droid → On Trial → Naughty/Nice → Shipped`. |
| 🤖 | **Real Factory Droid** | `droid exec` runs headless in a fresh clone per trial, and its tool calls stream to the UI. |
| ⚖️ | **The Trial** | Prosecutor writes attack tests, Defender objects, Judge rules. Three roles, three prompts, two model tiers. |
| ✅ | **Validity check** | Prosecutor tests must fail on the original code, or they don't count. |
| 🧱 | **Parallel sandbox runs** | The suite fans out across sandbox tiles, and results land on a live grid. |
| 🚦 | **Deterministic gate** | Red test = Naughty, in code. LLMs can only *lower* a score. |
| ⭐ | **Nice Score** | 0–100 from coverage, blast radius, sensitive paths, and a secret scan. |
| 🎁 | **Gift Receipt** | SHA-256 of the diff, sandbox ids, test digest, per-agent tokens/cost, QR to the live shop. |
| ↩️ | **Return gift / Re-gift** | One-tap rollback and re-apply of the shipped version. |
| 📜 | **Ledger + Replay** | Append-only event log. Replay any trial, event by event. |
| 🌙 | **Autopilot** | Production errors start trials on their own. The factory runs while you sleep. |

## Quickstart

```bash
git clone https://github.com/vnmoorthy/naughty-or-ship.git
cd naughty-or-ship
npm i
npm i -g droid              # Factory Droid CLI
cp .env.example .env.local  # then add FACTORY_API_KEY and ANTHROPIC_API_KEY
npm run dev
open http://localhost:3000
```

`.env.local`:

```bash
FACTORY_API_KEY=fk-...        # Factory Droid CLI
ANTHROPIC_API_KEY=sk-ant-...  # Prosecutor / Defender / Judge
VERCEL_TOKEN=                 # optional, for Sandbox / deploy adapters
```

> **Requirements:** Node 20+, git, and the `droid` CLI on your `PATH`. You don't need keys to replay a past trial from the Ledger.

## Demo script

1. Open **http://localhost:3000/shop**, add toys to the cart, and enter promo code **`santa50`** (lowercase). Checkout crashes.
2. Switch to the **North Pole Board**. A new card has appeared in **Filed**, filed by the Elf. Nobody typed it.
3. **Autopilot** (on by default) starts the trial by itself. Tap **Watch the trial →** on the shop's error card. The card moves to **Droid**, and the Droid's tool calls stream in live. Our measured run: **~26 s, 12 turns** (model `claude-opus-5-5` inside Droid).
4. **On Trial:** the Prosecutor's tests appear. Watch the **validity check** show them failing against the original code, then watch the tile grid run the suite against the patch.
5. **Verdict:** a red **NAUGHTY** stamp sends the failing tests back for round 2. A gold **NICE** stamp shows the Nice Score.
6. **Ship:** the Gift Receipt prints. Scan the QR code, go back to `/shop`, and `santa50` now checks out.
7. Tap **Return gift** to roll back, then **Re-gift** to re-apply.
8. **Safety net:** if any live step stalls, open the **Ledger** and press **Replay** on a past trial.

## API reference

| Method | Route | Description |
|---|---|---|
| `POST` | `/api/elf/report` | Client error reporter. Files a card on the North Pole Board (and starts a trial if Autopilot is on). |
| `POST` | `/api/trials` | Starts a trial for a card. Returns the trial id. |
| `GET` | `/api/trials/[id]/events` | **Server-Sent Events** stream of the trial: Droid tool calls, tests, objections, rulings, verdict, receipt. |
| `POST` | `/api/trials/[id]/rollback` | "Return gift": rolls the live Toy Shop back to the previous version. |
| `POST` | `/api/shop/checkout` | The North Pole Toy Shop's checkout (the code that gets patched and promoted). |
| `GET` | `/api/health` | Liveness, plus which integrations are configured (Droid CLI, Anthropic key). |

## Security model

- **A sandboxed workspace per trial.** Every trial runs in a fresh `git clone` behind a runner interface that's ready for Vercel Sandbox. The Droid never touches the live tree. Only a **NICE** verdict promotes code.
- **A deterministic gate.** The verdict is computed in code from test results. LLM output can lower a Nice Score but can never flip a red test to green.
- **Validated tests.** Prosecutor tests must fail on the original code. That blocks vacuous tests (`assert(true)`) that would let a bad patch pass.
- **Prompt injection.** Ticket text, error messages, and diffs are untrusted input. They reach the models as data inside delimited blocks, never as instructions. Even a fully hijacked court can't ship a patch past a red test. Sensitive paths (`auth/`, `payments/`, `.env`) and secrets in a diff cut the Nice Score.
- **Keys stay on the server.** `FACTORY_API_KEY` and `ANTHROPIC_API_KEY` are read only in server routes and are never sent to the client or written into the sandbox workspace.
- **An auditable record.** The append-only Ledger and the SHA-256-stamped Gift Receipt let anyone check what shipped, who tried it, and what it cost.

## Roadmap

These are adapters and next steps. They are **not** in the current build.

- [ ] **Vercel Board adapter**: an `@vercel/board` watcher that calls `startTrial` on new cards
- [ ] **Vercel Sandbox runner**: `@vercel/sandbox` behind the existing runner interface
- [ ] **Sign in with Vercel**
- [ ] **Factory Automations**: a nightly "Naughty Sweep" that puts the whole backlog on trial
- [ ] **eve agents**: package Prosecutor, Defender, and Judge as eve agents
- [ ] **GitHub PRs**: open a PR with the Gift Receipt as the body
- [ ] AI Gateway routing and per-role model budgets

## Contributing

PRs welcome. Open an issue first for anything large.

```bash
npm run dev     # app
npm run lint    # lint
node --test     # toyshop tests (in app/toyshop)
```

Please keep the gate deterministic: no PR may let a model override a test result.

## License

[MIT](LICENSE) © 2026 vnmoorthy

## Credits

Built in one day at **Sleigh the Backlog: Vercel × Factory × Orion Hackathon** (San Francisco, Dec 13 2026).

- [**Factory**](https://factory.ai): Droid CLI, the agent that writes the patch
- [**Vercel**](https://vercel.com): Next.js, deploy, Sandbox, Board, AI Gateway
- [**Anthropic**](https://www.anthropic.com): Claude, the court
- **Orion Sleep Systems**: for helping us sleep soundly for the holidays

<div align="center"><sub><i>Sleigh your backlog. Sleep soundly for the holidays.</i></sub></div>
