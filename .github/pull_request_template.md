## What changed

<!-- One or two sentences. Link the issue: Closes #123 -->

## Why

## Trust impact

- [ ] This PR does **not** change what can reach production
- [ ] This PR changes the gate, court verdict logic, sandbox, or ship path (explain below and add a test)

<!-- If you touched the gate or court: how could a bad patch get through after this change? -->

## How I tested it

- [ ] `npx tsc --noEmit`
- [ ] `npm run lint`
- [ ] `node --test toyshop/test/*.test.mjs`
- [ ] `npm run build`
- [ ] Ran a full trial locally (`npm run dev`, break the Toy Shop, watch it ship or bounce)

## Screenshots / ledger excerpt

<!-- For UI changes, before/after. For pipeline changes, the relevant ledger lines. -->
