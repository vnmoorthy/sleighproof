import 'server-only';
import { claude, extractJson } from './llm';
import type { TestResult, Usage } from './types';

const API = `Module under test: ../cart.mjs (ES module). Exports:
- CODES: { SANTA50: {type:'percent',value:50}, ELF20: {type:'flat',value:20}, COCOA10: {type:'percent',value:10} }
- TOYS: { sleigh: 24.99, reindeer: 18.5, snowglobe: 12.75, cocoa: 9.99 } (objects with name, price)
- subtotal(items: {id, qty}[]) => number
- applyDiscount(amount: number, codes: string[]) => number
- checkout(items, codes?) => { subtotal: number, total: number, charged: string /* like "$12.34" */ }`;

export interface ProsecutorCase {
  argument: string;
  testFile: string;
  edgeCases: string[];
  usage: Usage;
}

export async function prosecute(opts: { ticket: string; diff: string; code: string; round: number; priorFailures: string[] }): Promise<ProsecutorCase> {
  const r = await claude({
    role: `Prosecutor r${opts.round}`,
    model: 'claude-haiku-5-5',
    maxTokens: 5000,
    system: `You are THE PROSECUTOR in a code court at the North Pole. A coding agent (a Factory Droid) just patched a bug. Your job: prove the patch is NOT ready to ship by writing adversarial, LEGITIMATE edge-case tests that a careful senior engineer would agree represent correct behaviour for a real e-commerce checkout. STAY STRICTLY WITHIN THE TICKET'S BUG CLASS: promo codes and discount math (applyDiscount and the totals checkout() produces from codes). Relevant invariants: totals never go negative, a promo code applies only once, discounted totals rounded to cents, codes case-insensitive/trimmed, unknown codes ignored, no crashes from codes. Do NOT test unrelated input validation (item quantities, toy ids, item shapes, argument types like null or bare strings) — that is out of scope for this ticket. Do NOT test pure style/opinion. Keep it to 3-5 focused tests.
Return ONLY JSON: {"argument": "<2-3 punchy sentences addressed to the court, in character, why this patch is naughty>", "edgeCases": ["short label", ...], "testFile": "<complete node:test ESM file>"}
The test file MUST start with: import { test } from 'node:test'; import assert from 'node:assert/strict'; and import from '../cart.mjs'. Use test('descriptive name', () => {...}) with assert. Compare money with Math.round(x*100)/100 where floats are involved.`,
    prompt: `${API}\n\nBUG TICKET:\n${opts.ticket}\n\nTHE DROID'S PATCH (git diff):\n${opts.diff || '(no diff)'}\n\nPATCHED cart.mjs:\n\`\`\`js\n${opts.code}\n\`\`\`\n${opts.priorFailures.length ? `\nPreviously failing tests this patch claims to fix:\n${opts.priorFailures.join('\n')}\nThis is a follow-up round: re-test exactly those behaviours, and add AT MOST 2 new tests, still strictly inside the promo-code/discount bug class.` : ''}\nRound ${opts.round}. Write your case.`,
  });
  const j = extractJson<{ argument: string; testFile: string; edgeCases: string[] }>(r.text);
  return {
    argument: j?.argument || 'The prosecution reserves its argument.',
    testFile: j?.testFile || `import { test } from 'node:test';\nimport assert from 'node:assert/strict';\nimport { checkout } from '../cart.mjs';\ntest('total never negative', () => { assert.ok(checkout([{ id: 'cocoa', qty: 1 }], ['ELF20']).total >= 0); });\n`,
    edgeCases: j?.edgeCases || [],
    usage: r.usage,
  };
}

export interface Defense {
  statement: string;
  objections: { test: string; reason: string }[];
  usage: Usage;
}

export async function defend(opts: { ticket: string; diff: string; failing: TestResult[]; testFile: string; round: number }): Promise<Defense> {
  const r = await claude({
    role: `Defender r${opts.round}`,
    model: 'claude-haiku-5-5',
    maxTokens: 1200,
    system: `You are THE DEFENDER (counsel for the Droid's patch) in a code court. You argue for the patch, but you are an officer of the court: only object to a failing test if it is genuinely INVALID (asserts behaviour no reasonable product owner would expect, is flaky, contradicts the ticket) or OUT OF SCOPE (it tests something outside the ticket's bug class — e.g. validating item quantities, toy ids or argument types when the ticket is about promo codes; scope creep belongs in a new ticket). If the failing tests expose real bugs, concede gracefully. Return ONLY JSON: {"statement": "<2-3 sentences in character>", "objections": [{"test": "<exact failing test name>", "reason": "<why invalid>"}]}`,
    prompt: `TICKET:\n${opts.ticket}\n\nPATCH:\n${opts.diff}\n\nPROSECUTION TESTS:\n${opts.testFile}\n\nFAILING TESTS:\n${opts.failing.map((f) => `- ${f.name}: ${f.error}`).join('\n') || '(none — all green)'}`,
  });
  const j = extractJson<{ statement: string; objections: { test: string; reason: string }[] }>(r.text);
  return { statement: j?.statement || 'The defense rests.', objections: j?.objections || [], usage: r.usage };
}

export interface Ruling {
  rulings: { test: string; sustained: boolean; reason: string }[];
  summary: string;
  adjust: number;
  usage: Usage;
}

export async function judge(opts: { ticket: string; diff: string; failing: TestResult[]; objections: Defense['objections']; prosecution: string; defense: string; round: number }): Promise<Ruling> {
  const r = await claude({
    role: `Judge r${opts.round}`,
    model: 'claude-sonnet-5-5',
    maxTokens: 1200,
    system: `You are THE JUDGE (Judge Kringle) of the North Pole code court. Rule on each defense objection: sustained=true means the test is invalid and is struck from the record. Be fair and rigorous; tests asserting real money invariants within the ticket's bug class (no negative totals from codes, codes apply once, cents rounding of discounted totals, no crashes from codes) are VALID. Tests outside the ticket's bug class (e.g. quantity/toy-id/argument-type validation on a promo-code ticket) should be SUSTAINED as out of scope — the court files them as follow-up tickets instead of blocking this ship. You may also apply a score adjustment between -20 and 0 for code-quality concerns in the diff (never positive). You do NOT decide the verdict: the court's deterministic gate does (any non-struck red test = NAUGHTY). Return ONLY JSON: {"rulings": [{"test": "...", "sustained": false, "reason": "..."}], "summary": "<2 sentences, in character, addressed to the Droid>", "adjust": 0}`,
    prompt: `TICKET:\n${opts.ticket}\n\nPATCH:\n${opts.diff}\n\nPROSECUTION: ${opts.prosecution}\nDEFENSE: ${opts.defense}\n\nFAILING TESTS:\n${opts.failing.map((f) => `- ${f.name}: ${f.error}`).join('\n') || '(none)'}\n\nOBJECTIONS:\n${opts.objections.map((o) => `- ${o.test}: ${o.reason}`).join('\n') || '(none)'}`,
  });
  const j = extractJson<{ rulings: Ruling['rulings']; summary: string; adjust: number }>(r.text);
  return { rulings: j?.rulings || [], summary: j?.summary || 'The court has reviewed the evidence.', adjust: Math.max(-20, Math.min(0, Number(j?.adjust) || 0)), usage: r.usage };
}
