import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { auditWorkflow, runCli } from '../bin/n8n-guard.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(ROOT, 'bin', 'n8n-guard.mjs');

test('all 6 hardened repo workflows score >= 85 PASS with zero critical/high findings', () => {
  const wfRoot = path.join(ROOT, 'workflows');
  const files = fs.readdirSync(wfRoot).map((d) => path.join(wfRoot, d, 'workflow.json'));
  assert.equal(files.length, 6);
  for (const file of files) {
    const wf = JSON.parse(fs.readFileSync(file, 'utf8'));
    const res = auditWorkflow(wf, file);
    const critHigh = res.findings.filter((f) => f.severity === 'CRITICAL' || f.severity === 'HIGH');
    assert.equal(critHigh.length, 0, `${path.basename(path.dirname(file))} had CRIT/HIGH: ${JSON.stringify(critHigh)}`);
    assert.ok(res.score >= 85, `${path.basename(path.dirname(file))} scored ${res.score}: ${JSON.stringify(res.findings)}`);
  }
});

test('naive vulnerable AI workflow triggers expected critical/high/medium/low rules', () => {
  const badWorkflow = {
    name: 'Unsafe AI Auto-Refund Bot',
    active: true,
    nodes: [
      { name: 'Webhook', type: 'n8n-nodes-base.webhook', parameters: { authentication: 'none' } },
      { name: 'Respond to Webhook', type: 'n8n-nodes-base.respondToWebhook', parameters: {} },
      { name: 'OpenAI Chat', type: '@n8n/n8n-nodes-langchain.openAi', parameters: { apiKey: 'sk-proj-1234567890abcdef1234567890', prompt: '={{ $json.body }}' } },
      { name: 'Gmail Send', type: 'n8n-nodes-base.gmail', parameters: { operation: 'send' } },
      { name: 'Fetch Internal', type: 'n8n-nodes-base.httpRequest', parameters: { method: 'POST', url: 'http://169.254.169.254/latest/meta-data/' } },
    ],
    connections: {
      Webhook: { main: [[{ node: 'OpenAI Chat', type: 'main', index: 0 }]] },
      'OpenAI Chat': { main: [[{ node: 'Gmail Send', type: 'main', index: 0 }, { node: 'Fetch Internal', type: 'main', index: 0 }]] },
    },
  };
  const res = auditWorkflow(badWorkflow, 'unsafe.json');
  const rules = new Set(res.findings.map((f) => f.rule));
  for (const expected of [
    'HARDCODED_SECRET',
    'UNGUARDED_LLM_SIDE_EFFECT',
    'SSRF_OR_RAW_URL',
    'UNAUTHENTICATED_WEBHOOK',
    'ACTIVE_BY_DEFAULT',
    'MISSING_ERROR_RESILIENCE',
    'UNVALIDATED_LLM_OUTPUT',
    'NO_HUMAN_ESCALATION_PATH',
    'MISSING_IDEMPOTENCY',
    'MISSING_HTTP_TIMEOUT',
  ]) {
    assert.ok(rules.has(expected), `Missing rule ${expected}`);
  }
  assert.equal(res.grade, 'HIGH RISK');
  assert.equal(res.score, 0);
});

test('CLI supports --json, --md, --fail-under, and rejects invalid inputs cleanly', () => {
  const sample = path.join(ROOT, 'workflows', 'ai-service-booking-agent', 'workflow.json');
  const jsonOut = execFileSync(process.execPath, [CLI, 'audit', sample, '--json'], { encoding: 'utf8' });
  const parsed = JSON.parse(jsonOut);
  assert.equal(parsed.grade, 'PASS');

  const mdOut = execFileSync(process.execPath, [CLI, 'audit', sample, '--md'], { encoding: 'utf8' });
  assert.match(mdOut, /# n8n-guard Security & LLM Guardrail Audit/);

  assert.equal(runCli(['audit', path.join(ROOT, 'does-not-exist.json')]), 2);
  assert.equal(runCli(['audit', sample, '--fail-under', '150']), 2);
});
