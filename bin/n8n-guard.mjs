#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

const SEVERITY_ORDER = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
const SECRET_RE = /\b(?:sk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{25,}|ghp_[A-Za-z0-9]{25,}|xox[baprs]-[A-Za-z0-9-]{16,}|Bearer\s+[A-Za-z0-9._-]{24,})\b/;
const ENV_REF_RE = /\$env\.|\$credentials\.|\{\{\s*\$env\b/i;
const PRIVATE_URL_RE = /https?:\/\/(?:169\.254\.169\.254|127\.0\.0\.1|localhost|0\.0\.0\.0|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)/i;
const RAW_EXPR_URL_RE = /^=\s*\{\{\s*\$json\b/i;

const NODE_CLASS = {
  llm: /(?:openai|anthropic|gemini|ollama|langchain|lmchat|agent|mistral|groq|perplexity)/i,
  guard: /(?:code|function|functionitem|if|switch|filter|outputparserstructured|guardrail)/i,
  sideEffect: /(?:gmail|emailSend|sendEmail|smtp|slack|telegram|whatsapp|twilio|stripe|hubspot|salesforce|pipedrive|googleCalendar|postgres|mysql|mongodb|airtable|notion|shopify|zendesk|jira)/i,
  webhook: /(?:^|\.)webhook$/i,
  http: /httpRequest/i,
};

const LLM_URL_RE = /(?:openai\.com|anthropic\.com|generativelanguage\.googleapis\.com|openrouter\.ai|groq\.com|chat\/completions|\/messages|LLM_API_URL)/i;
const SAFE_ALERT_NAME_RE = /(?:dlq|alert|escalat|review|human|queue|audit|log|draft|hold|quarantine|clarify|reject)/i;
const WRITE_METHOD_RE = /^(?:POST|PUT|PATCH|DELETE)$/i;
const IDEMPOTENCY_RE = /(?:idempoten|dedup|removeDuplicates|message_id|event_id|slot_key)/i;
const SCHEMA_GUARD_RE = /(?:json\.parse|strict\s+json|json\s+schema|response_format|outputparser|structured\s+output|allowed_keys|risk_flags)/i;

const RULE_META = {
  HARDCODED_SECRET: {
    severity: 'CRITICAL',
    penalty: 30,
    fix: 'Replace literal API keys/tokens with n8n Credentials or {{ $env.KEY_NAME }}.',
  },
  UNGUARDED_LLM_SIDE_EFFECT: {
    severity: 'CRITICAL',
    penalty: 25,
    fix: 'Insert a deterministic Code + If/Switch guardrail between the LLM node and outbound/write side effects.',
  },
  SSRF_OR_RAW_URL: {
    severity: 'HIGH',
    penalty: 20,
    fix: 'Allowlist target hostnames in a Code node before HTTP Request; never fetch private/metadata IPs or raw $json URLs.',
  },
  UNAUTHENTICATED_WEBHOOK: {
    severity: 'HIGH',
    penalty: 15,
    fix: 'Enable webhook authentication (headerAuth/basicAuth/jwtAuth) or verify an HMAC/shared secret header immediately downstream.',
  },
  ACTIVE_BY_DEFAULT: {
    severity: 'MEDIUM',
    penalty: 10,
    fix: 'Ship exported workflow templates with "active": false so imports cannot trigger live traffic unexpectedly.',
  },
  MISSING_ERROR_RESILIENCE: {
    severity: 'MEDIUM',
    penalty: 10,
    fix: 'Configure retryOnFail, onError (continueErrorOutput), or a workflow-level errorWorkflow on LLM/HTTP nodes.',
  },
  UNVALIDATED_LLM_OUTPUT: {
    severity: 'MEDIUM',
    penalty: 10,
    fix: 'Enforce strict JSON schema output and validate parsed fields in a Code node before branching.',
  },
  NO_HUMAN_ESCALATION_PATH: {
    severity: 'MEDIUM',
    penalty: 10,
    fix: 'Add an If/Switch route so high-risk, ambiguous, or policy-violating LLM outputs route to human review instead of executing.',
  },
  MISSING_IDEMPOTENCY: {
    severity: 'LOW',
    penalty: 5,
    fix: 'Compute an idempotency/dedup key on webhook triggers before writing records or sending customer messages.',
  },
  MISSING_HTTP_TIMEOUT: {
    severity: 'LOW',
    penalty: 5,
    fix: 'Set an explicit options.timeout (e.g. 15000-30000 ms) on HTTP Request nodes to avoid hung executions.',
  },
};

const isLlmNode = (n) => {
  const t = String(n.type || '');
  if (NODE_CLASS.llm.test(t) && !/memory|embedding|document|textSplitter|vectorStore|outputParser/i.test(t)) return true;
  if (NODE_CLASS.http.test(t)) {
    const url = String(n.parameters?.url || '');
    return LLM_URL_RE.test(url);
  }
  return false;
};

const isGuardNode = (n) => NODE_CLASS.guard.test(String(n.type || ''));

const isExternalSideEffect = (n) => {
  const t = String(n.type || '');
  const name = String(n.name || '');
  if (SAFE_ALERT_NAME_RE.test(name)) return false;
  if (NODE_CLASS.sideEffect.test(t)) {
    const op = String(n.parameters?.operation || n.parameters?.resource || '');
    if (/^(?:get|getAll|list|search|read)$/i.test(op)) return false;
    if (/draft/i.test(op)) return false;
    return true;
  }
  if (NODE_CLASS.http.test(t) && !isLlmNode(n)) {
    const method = String(n.parameters?.method || 'GET');
    return WRITE_METHOD_RE.test(method);
  }
  return false;
};

function buildAdjacency(workflow) {
  const adj = new Map();
  const conns = workflow.connections || {};
  for (const [src, outputs] of Object.entries(conns)) {
    const targets = adj.get(src) || [];
    for (const branchList of Object.values(outputs || {})) {
      if (!Array.isArray(branchList)) continue;
      for (const group of branchList) {
        if (!Array.isArray(group)) continue;
        for (const edge of group) {
          if (edge && typeof edge.node === 'string') targets.push(edge.node);
        }
      }
    }
    adj.set(src, targets);
  }
  return adj;
}

function findDirectUnguardedSideEffects(startName, adj, nodeByName) {
  const hits = [];
  const visited = new Set([startName]);
  const queue = [...(adj.get(startName) || [])];
  while (queue.length > 0) {
    const curr = queue.shift();
    if (visited.has(curr)) continue;
    visited.add(curr);
    const node = nodeByName.get(curr);
    if (!node) continue;
    if (isGuardNode(node)) continue; // Deterministic gate blocks direct path
    if (isExternalSideEffect(node)) {
      hits.push(curr);
      continue;
    }
    for (const nxt of adj.get(curr) || []) queue.push(nxt);
  }
  return hits;
}

function scanSecrets(value, pathPrefix = '') {
  const hits = [];
  if (typeof value === 'string') {
    if (!ENV_REF_RE.test(value) && SECRET_RE.test(value)) {
      hits.push(pathPrefix || 'parameter');
    }
    return hits;
  }
  if (Array.isArray(value)) {
    value.forEach((v, i) => hits.push(...scanSecrets(v, `${pathPrefix}[${i}]`)));
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (k === 'jsCode' || k === 'functionCode') continue; // Guardrail redaction regexes live in Code nodes
      hits.push(...scanSecrets(v, pathPrefix ? `${pathPrefix}.${k}` : k));
    }
  }
  return hits;
}

export function auditWorkflow(workflow, fileLabel = '<memory>') {
  if (!workflow || typeof workflow !== 'object' || !Array.isArray(workflow.nodes)) {
    throw new Error(`Invalid n8n workflow JSON (missing "nodes" array): ${fileLabel}`);
  }
  const nodes = workflow.nodes;
  const nodeByName = new Map(nodes.map((n) => [String(n.name || ''), n]));
  const adj = buildAdjacency(workflow);
  const findings = [];
  const add = (rule, nodeName, detail) => {
    const meta = RULE_META[rule];
    findings.push({ rule, severity: meta.severity, penalty: meta.penalty, node: nodeName, detail, fix: meta.fix });
  };

  if (workflow.active === true) {
    add('ACTIVE_BY_DEFAULT', '<workflow>', 'Top-level "active" is true.');
  }

  const allText = JSON.stringify(workflow);
  const hasErrorWorkflow = Boolean(workflow.settings?.errorWorkflow);
  const llmNodes = [];
  const sideEffectNodes = [];
  const webhookNodes = [];

  for (const n of nodes) {
    const name = String(n.name || '<unnamed>');
    const type = String(n.type || '');
    const params = n.parameters || {};

    const secretPaths = scanSecrets(params);
    if (secretPaths.length > 0) {
      add('HARDCODED_SECRET', name, `Literal credential/token pattern in ${secretPaths.slice(0, 2).join(', ')}.`);
    }

    if (NODE_CLASS.http.test(type)) {
      const url = String(params.url || '').trim();
      if (PRIVATE_URL_RE.test(url)) {
        add('SSRF_OR_RAW_URL', name, `HTTP Request targets private/metadata host (${url.slice(0, 60)}).`);
      } else if (RAW_EXPR_URL_RE.test(url)) {
        add('SSRF_OR_RAW_URL', name, `HTTP Request uses raw unvalidated $json URL (${url.slice(0, 60)}).`);
      }
      if (!params.options?.timeout) {
        add('MISSING_HTTP_TIMEOUT', name, 'HTTP Request has no options.timeout configured.');
      }
    }

    if (NODE_CLASS.webhook.test(type)) {
      webhookNodes.push(n);
      const auth = String(params.authentication || 'none');
      const hasDownstreamAuth = (adj.get(name) || []).some((t) => {
        const tn = nodeByName.get(t);
        return tn && /(?:auth|secret|signature|hmac|token|verify|gate)/i.test(JSON.stringify(tn));
      });
      if ((auth === 'none' || !auth) && !hasDownstreamAuth) {
        add('UNAUTHENTICATED_WEBHOOK', name, 'Webhook has authentication="none" with no immediate downstream secret check.');
      }
    }

    if (isLlmNode(n)) {
      llmNodes.push(n);
      const hasResilience = Boolean(n.retryOnFail || n.continueOnFail || n.onError || hasErrorWorkflow);
      if (!hasResilience) {
        add('MISSING_ERROR_RESILIENCE', name, 'LLM node has no retryOnFail, onError, or workflow errorWorkflow.');
      }
      const directHits = findDirectUnguardedSideEffects(name, adj, nodeByName);
      for (const target of directHits) {
        add('UNGUARDED_LLM_SIDE_EFFECT', `${name} -> ${target}`, 'LLM output flows to external side effect without a deterministic Code/If/Switch guardrail.');
      }
    }

    if (isExternalSideEffect(n)) sideEffectNodes.push(n);
  }

  if (llmNodes.length > 0) {
    const hasSchemaGuard = SCHEMA_GUARD_RE.test(allText);
    if (!hasSchemaGuard) {
      add('UNVALIDATED_LLM_OUTPUT', llmNodes[0].name, 'No strict JSON schema / JSON.parse validation detected for LLM output.');
    }
    const hasBranch = nodes.some((n) => /(?:^|\.)(?:if|switch)$/i.test(String(n.type || '')));
    if (sideEffectNodes.length > 0 && !hasBranch) {
      add('NO_HUMAN_ESCALATION_PATH', llmNodes[0].name, 'Workflow executes side effects from LLM without any If/Switch escalation branch.');
    }
  }

  if (webhookNodes.length > 0 && sideEffectNodes.length > 0 && !IDEMPOTENCY_RE.test(allText)) {
    add('MISSING_IDEMPOTENCY', webhookNodes[0].name, 'Webhook + side-effect workflow has no idempotency or deduplication key.');
  }

  findings.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
  const seenRules = new Set();
  let penalty = 0;
  for (const f of findings) {
    if (!seenRules.has(f.rule)) {
      seenRules.add(f.rule);
      penalty += f.penalty;
    }
  }
  const score = Math.max(0, 100 - penalty);
  const grade = score >= 85 ? 'PASS' : score >= 60 ? 'WARN' : 'HIGH RISK';

  return {
    file: fileLabel,
    workflowName: String(workflow.name || path.basename(fileLabel)),
    nodeCount: nodes.length,
    llmNodes: llmNodes.map((n) => n.name),
    score,
    grade,
    findingCount: findings.length,
    findings,
  };
}

function collectJsonFiles(targetPath) {
  const stat = fs.statSync(targetPath);
  if (stat.isFile()) return [targetPath];
  const out = [];
  for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
    const full = path.join(targetPath, entry.name);
    if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules') {
      out.push(...collectJsonFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.json')) {
      out.push(full);
    }
  }
  return out;
}

function formatText(results) {
  const lines = [];
  for (const r of results) {
    lines.push(`\n=== ${r.workflowName} (${r.file}) ===`);
    lines.push(`Score: ${r.score}/100 [${r.grade}] | Nodes: ${r.nodeCount} | LLM nodes: ${r.llmNodes.length} | Findings: ${r.findingCount}`);
    if (r.findings.length === 0) {
      lines.push('  [OK] No deterministic guardrail issues detected.');
      continue;
    }
    for (const f of r.findings) {
      lines.push(`  [${f.severity}] ${f.rule} (-${f.penalty}) @ ${f.node}`);
      lines.push(`    Why: ${f.detail}`);
      lines.push(`    Fix: ${f.fix}`);
    }
  }
  lines.push('\nHardening templates & pre-deploy benchmarks: https://github.com/qiuaoyang2655-png/n8n-llm-guardrails');
  return lines.join('\n');
}

function formatMarkdown(results) {
  const lines = ['# n8n-guard Security & LLM Guardrail Audit', ''];
  for (const r of results) {
    lines.push(`## ${r.workflowName} — **${r.score}/100 (${r.grade})**`);
    lines.push(`- **File:** \`${r.file}\` | **Nodes:** ${r.nodeCount} | **LLM Nodes:** ${r.llmNodes.length}`);
    lines.push('');
    if (r.findings.length === 0) {
      lines.push('> All 10 deterministic guardrail checks passed.');
    } else {
      lines.push('| Severity | Rule | Node | Finding | Recommended Fix |');
      lines.push('|---|---|---|---|---|');
      for (const f of r.findings) {
        lines.push(`| **${f.severity}** | \`${f.rule}\` | \`${f.node}\` | ${f.detail} | ${f.fix} |`);
      }
    }
    lines.push('');
  }
  lines.push('---');
  lines.push('*Generated by [`n8n-guard`](https://github.com/qiuaoyang2655-png/n8n-llm-guardrails) — open-source deterministic guardrail auditor for n8n workflows.*');
  return lines.join('\n');
}

const HELP = `n8n-guard — Deterministic security & LLM guardrail auditor for n8n workflows

Usage:
  n8n-guard audit <workflow.json|dir> [--json | --md] [--fail-under <0-100>]
  n8n-guard --help

Examples:
  npx github:qiuaoyang2655-png/n8n-llm-guardrails audit ./workflow.json
  npx github:qiuaoyang2655-png/n8n-llm-guardrails audit ./workflows --md --fail-under 80`;

export function runCli(argv) {
  if (argv.length === 0 || argv.includes('--help') || argv.includes('-h')) {
    console.log(HELP);
    return 0;
  }
  const cmd = argv[0];
  if (cmd !== 'audit') {
    console.error(`Unknown command "${cmd}". Run "n8n-guard --help".`);
    return 2;
  }
  let target = null;
  let format = 'text';
  let failUnder = null;
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') format = 'json';
    else if (a === '--md') format = 'md';
    else if (a === '--fail-under') {
      const val = Number(argv[++i]);
      if (!Number.isFinite(val) || val < 0 || val > 100) {
        console.error('Invalid --fail-under value (expected 0-100).');
        return 2;
      }
      failUnder = val;
    } else if (!a.startsWith('-') && !target) {
      target = a;
    } else {
      console.error(`Unexpected argument "${a}".`);
      return 2;
    }
  }
  if (!target || !fs.existsSync(target)) {
    console.error(`Target path not found: ${target || '<missing>'}`);
    return 2;
  }

  const files = collectJsonFiles(target);
  if (files.length === 0) {
    console.error(`No .json files found under: ${target}`);
    return 2;
  }

  const results = [];
  for (const f of files) {
    let parsed;
    try {
      parsed = JSON.parse(fs.readFileSync(f, 'utf8'));
    } catch (err) {
      console.error(`Failed to parse JSON (${f}): ${err.message}`);
      return 2;
    }
    try {
      results.push(auditWorkflow(parsed, f));
    } catch (err) {
      console.error(err.message);
      return 2;
    }
  }

  if (format === 'json') console.log(JSON.stringify(results.length === 1 ? results[0] : results, null, 2));
  else if (format === 'md') console.log(formatMarkdown(results));
  else console.log(formatText(results));

  if (failUnder !== null && results.some((r) => r.score < failUnder)) return 1;
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  process.exit(runCli(process.argv.slice(2)));
}
