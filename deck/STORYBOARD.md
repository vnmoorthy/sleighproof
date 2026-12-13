# Naughty or Ship: 3-minute storyboard

**Event:** Sleigh the Backlog: Vercel × Factory × Orion Hackathon, SF, Dec 13 2026
**Format:** about 50 s of slides, then about 75 s of live product, then about 55 s of slides to close.
**Deck:** `deck/index.html` (motion deck: → / space / click to advance, F for fullscreen, `#N` in the URL jumps to slide N, `?static` shows final frames only). Backup: `deck/naughty-or-ship.pptx` (same 10 slides, speaker notes included).

---

## Pre-flight (do this 10 minutes before you go on)

- [ ] `npm run dev` is running and `GET http://localhost:3000/api/health` is green (Droid CLI found, Anthropic key set).
- [ ] The shop is on the **original buggy version** (if a previous run shipped a fix, press **Return gift** on that receipt).
- [ ] **Autopilot is OFF.** You want to start the trial on stage yourself.
- [ ] There's at least **one completed NICE trial in the Ledger** to fall back on (that's your Replay safety net).
- [ ] Browser tabs, in order: **1** deck (`deck/index.html`, fullscreen), **2** `http://localhost:3000/shop`, **3** `http://localhost:3000` (the North Pole Board).
- [ ] Cart in tab 2 already has 2–3 toys in it, so you only need to type the promo code.
- [ ] Zoom the browser to 125% so the back row can read the Droid stream.
- [ ] Phone ready to scan the receipt QR (optional flourish).

> Button labels below match the current build. If the engineer renames one, use whatever the UI says. The beats stay the same.

---

## Beat sheet

| Time | On screen | Say (exact words) | Do |
|---|---|---|---|
| **0:00–0:15** | **Slide 1**: Title. The gavel slams, the NICE stamp lands. | "Every team in this room can get an agent to write code. Nobody here can merge that code without a human reading it first. So we built the fix. This is **Naughty or Ship**: no patch ships until it survives the trial." | Start on slide 1. Press → at the end. |
| **0:15–0:30** | **Slide 2**: Problem. Tickets pile up, the "human review" bar stalls. | "Agents write code faster than humans can trust it. The bottleneck isn't writing the fix anymore. It's believing it. So every agent PR waits on a person, and the backlog grows anyway." | → |
| **0:30–0:40** | **Slide 3**: "Don't build ~~another agent~~. Build the courtroom." | "So we didn't build another agent. We built the **courtroom**. One agent writes the fix, other agents attack it, and code decides the verdict." | → |
| **0:40–0:50** | **Slide 4**: Conveyor: Elf → Droid → Trial → Verdict → Ship. | "Here's the whole factory. Production files the ticket, a real Factory Droid patches it in a sandbox, a court of Claude agents tries it, and only a Nice verdict ships. Let me show you, live." | Switch to **tab 2** (`/shop`). |
| **0:50–1:02** | **LIVE**: North Pole Toy Shop, cart with toys. | "This is our live North Pole Toy Shop. I'll use the promo code everyone types: santa50, lowercase." *(click Checkout)* "And it crashes. Real TypeError, in production." | Type **`santa50`** in the promo field. Click **Checkout**. Let the error show. |
| **1:02–1:12** | **LIVE**: North Pole Board. A new card appears in **Filed**. | "Nobody typed a ticket. Our Elf on the Shelf, the client error reporter, caught it and filed this card on the North Pole Board, with the error attached. Production filed its own bug." | Switch to **tab 3** (Board). Point at the new card. |
| **1:12–1:38** | **LIVE**: Card moves to **Droid**. Tool calls stream in (read file, edit `cart.mjs`, run tests). | "I'll start the trial. That's a real Factory Droid, `droid exec` running headless in a fresh clone that only this trial gets. Every line you see is a Droid tool call streamed live. It's reading the cart, finding the case bug, patching `cart.mjs`. Our measured run is about 26 seconds." | Autopilot starts the trial on its own. Tap **Watch the trial →** on the shop's error card. Narrate over the stream. Don't fill silence with filler; let the stream run. |
| **1:38–1:56** | **LIVE**: Card in **On Trial**. Prosecutor tests appear, the validity check runs, the tile grid fills in. | "Now the trial. The Prosecutor, Claude Haiku, writes tests designed to break this patch: stacked promo codes that push the total negative, duplicate codes, float cents. Watch this: every one of those tests runs against the **original** code first and has to fail. That proves it targets the real bug. Then the whole suite runs against the patch in parallel sandboxes. The Defender can object to an unfair test, and the Judge, Claude Sonnet, rules on it." | Point at the validity column, then the tile grid. |
| **1:56–2:05** | **LIVE**: Stamp slams: **NAUGHTY** (round 2) or **NICE** with a score. Gift Receipt prints. | *If NAUGHTY:* "Naughty. A test went red, so the failing tests go straight back to the Droid for round two. No LLM can talk its way past a red test." *If NICE:* "Nice, with a score of [N]. Tests are a hard gate, and the score comes from coverage, blast radius, and a secret scan. It ships, and here's the receipt: SHA-256 of the diff, sandbox ids, tokens and cost for every agent." | Let the stamp land. Point at the receipt. Optional: switch to tab 2 and check out with `santa50` again; it goes through. |
| **2:05–2:10** | **Slides 5 → 6** (flash past) | "Everything I just showed is on the next two slides, for Q&A." | Back to **tab 1**. Press → twice quickly to reach slide 7. *(Slides 5–6 are your Q&A backup.)* |
| **2:10–2:22** | **Slide 7**: Proof. Numbers count up, the receipt prints. | "Real numbers: the Droid fixed it in about 26 seconds, in 12 turns. Zero tickets typed by a human. Every counted prosecutor test was verified to fail on the original code. Every ship has a SHA-256 receipt, and Return gift is a one-tap rollback." | → |
| **2:22–2:34** | **Slide 8**: Sponsor tech. LIVE cards plus the dashed roadmap chips. | "Live today: Factory Droid, Claude for the whole court, Next.js 16 on Vercel. The dashed row is roadmap, and we're being straight about it: a Vercel Board adapter, the Vercel Sandbox runner, eve agents for the court, and a nightly Factory Automations 'Naughty Sweep' over the whole backlog." | → |
| **2:34–2:46** | **Slide 9**: Why it wins. Four pillars. | "Every team adopting agents needs a trust layer. This one is agent-agnostic, deterministic, auditable, and autonomous. With Autopilot on, production errors become shipped fixes while you sleep. The more agents you add, the more valuable the courtroom gets." | → |
| **2:46–3:00** | **Slide 10**: Close. The mantra lines stagger in, SHIPPED stamp, repo URL. | "**Droids write it. The court tries it. Vercel ships it. The receipt proves it.** That's Naughty or Ship. Sleigh your backlog, and sleep soundly for the holidays. Thank you." | Stop. Leave slide 10 up for Q&A. |

---

## If the live step stalls

The Ledger is an append-only event log, so any past trial can be replayed event by event, exactly as it happened. That's what makes it a safety net.

**If the Droid stream or the court hangs for more than ~8 seconds, say this line word for word:**

> "Live agents on hackathon wifi. Every trial is stored as an append-only event log, so let me replay one we ran an hour ago, event by event, exactly as it happened."

Then:

1. Open the **Ledger** (Board → Ledger tab).
2. Press **Replay** on the most recent **NICE** trial.
3. Resume the script at whatever beat the replay is on. The narration is identical.

| Failure | Fallback |
|---|---|
| Checkout doesn't crash (the shop is already patched) | Press **Return gift** on the last receipt to roll back, then retry. Say: "That's our one-tap rollback, which you just saw for free." |
| No card appears on the Board | Run a pre-typed `curl -X POST localhost:3000/api/elf/report` (with the saved error JSON payload) from a terminal, or go straight to **Replay**. |
| Droid fails auth | Replay. Don't debug on stage. |
| The verdict is NAUGHTY and round 2 is running long | Say: "That's the system working. It refused to ship." Then replay a NICE trial for the receipt. |
| Projector or browser dies | Open `deck/naughty-or-ship.pptx` and present it from the speaker notes. |

---

## Q&A crib

- **"What stops the Prosecutor from writing junk tests?"** The validity check. A test only counts if it fails on the original code. Junk tests pass on both versions, so they get thrown out.
- **"What stops the LLMs from approving a bad patch?"** The gate is code. Any red, non-sustained test means NAUGHTY. The models can only lower a score.
- **"Prompt injection in the ticket?"** Ticket text and diffs reach the models as delimited data. Even a fully hijacked court can't override a red test, and sensitive paths (`auth/`, `payments/`, `.env`) and secrets in a diff lower the Nice Score.
- **"Is it really Vercel Sandbox?"** Today it's an isolated fresh-clone workspace for each trial, behind a runner interface built for `@vercel/sandbox`. That adapter is next on the roadmap.
- **"Why haiku / sonnet?"** Cheap, fast models do the adversarial volume work. The stronger model handles the judgment calls. Per-agent cost is printed on every receipt.
