export type Lane = 'filed' | 'droid' | 'trial' | 'naughty' | 'nice' | 'shipped' | 'human';

export interface Card {
  id: string;
  title: string;
  body: string;
  source: 'elf' | 'human' | 'sweep';
  lane: Lane;
  createdAt: number;
  trialId?: string;
  errorHash?: string;
  labels: string[];
}

export interface TestResult {
  name: string;
  ok: boolean;
  error?: string;
  file?: string;
}

export interface TrialEvent {
  seq: number;
  ts: number;
  trialId: string;
  type: string;
  actor: 'system' | 'elf' | 'droid' | 'prosecutor' | 'defender' | 'judge' | 'sandbox' | 'gate' | 'ship';
  data: Record<string, unknown>;
}

export interface Usage {
  role: string;
  model: string;
  input: number;
  output: number;
  usd: number;
  credits?: number;
}

export interface Receipt {
  id: string;
  trialId: string;
  cardId: string;
  cardTitle: string;
  version: number;
  diffHash: string;
  testDigest: string;
  sandboxes: string[];
  rounds: number;
  verdict: 'NICE' | 'NAUGHTY';
  niceScore: number;
  usage: Usage[];
  totalUsd: number;
  durationMs: number;
  linesChanged: number;
  filesChanged: string[];
  shippedAt: number;
  testsPassed: number;
  testsTotal: number;
}

export interface Trial {
  id: string;
  cardId: string;
  status: 'running' | 'nice' | 'naughty' | 'shipped' | 'human' | 'error' | 'rolledback';
  stage: 'filed' | 'droid' | 'prosecute' | 'validate' | 'sandbox' | 'defend' | 'judge' | 'verdict' | 'ship' | 'done';
  round: number;
  startedAt: number;
  endedAt?: number;
  baseVersion: number;
  niceScore?: number;
  diff?: string;
  patchedCode?: string;
  receiptId?: string;
  usage: Usage[];
  mode: 'live' | 'fallback';
  naughty?: number;
}

export interface LiveVersion {
  version: number;
  code: string;
  trialId?: string;
  shippedAt: number;
  note: string;
}
