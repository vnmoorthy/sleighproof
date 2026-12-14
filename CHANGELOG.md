# Changelog

All notable changes to this project are documented here. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-13

First public release, built at **Sleigh the Backlog** (Vercel x Factory x Orion, San Francisco).

### Added

- **Elf on the Shelf intake.** Production crashes in the Toy Shop file their own backlog tickets, deduplicated by error hash.
- **Factory Droid patcher.** A real Factory Droid runs headless through `droid exec` with `stream-json` output inside an isolated per-trial sandbox, with a Claude fallback patcher when the CLI is missing.
- **Claude court.** A Prosecutor writes adversarial `node:test` suites, a Defender objects to invalid tests, and a Judge rules on each objection and can only lower the score.
- **Validity check against the original code.** Every Prosecutor test has to fail on the unpatched code, which shows it actually targets the bug.
- **3x parallel sandbox runs** of the full suite to catch flaky passes.
- **Test tamper check.** If the patcher edits `test/`, it gets logged and the directory is restored before any test runs.
- **Deterministic gate and Nice Score.** Any unstruck red test is NAUGHTY. NAUGHTY patches go back to the Droid with the failing tests, for multiple rounds.
- **Auto-ship threshold of 70** and **human escalation** for low scores, sensitive changes, or patches still naughty after the last round.
- **Versioned live swap** of production code, a signed **Gift Receipt** (tests, runs, cost, diff, QR), and one-tap **rollback** to any earlier version.
- **Append-only ledger and replay.** Every event is recorded and any trial can be replayed step by step.
- **Hosted replay showcase** at [sleighproof.vercel.app](https://sleighproof.vercel.app) with real recorded trials.
- CI workflow, issue and PR templates, contributing guide, code of conduct, and security policy.

[1.0.0]: https://github.com/vnmoorthy/sleighproof/releases/tag/v1.0.0
