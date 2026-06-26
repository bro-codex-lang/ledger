import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const contract = readFileSync(new URL('../contract/Ledger.py', import.meta.url), 'utf8');
const config = readFileSync(new URL('../src/config/genlayer.js', import.meta.url), 'utf8');

test('contract exposes the frontend method surface', () => {
  for (const method of [
    'create_claim',
    'submit_evidence',
    'issue_verdict',
    'request_recheck',
    'issue_final_verdict',
    'get_claim',
    'get_recent_claims',
    'get_my_claims',
    'get_claim_count',
  ]) {
    assert.match(contract, new RegExp(`def ${method}\\(`));
    assert.match(config, new RegExp(`'${method}'`));
  }
});

test('contract keeps the Ledger brand and final verdict flow', () => {
  assert.match(contract, /class Ledger/);
  assert.match(contract, /You are Ledger/);
  assert.match(contract, /recheck_pending/);
  assert.match(contract, /final_verdict/);
});

