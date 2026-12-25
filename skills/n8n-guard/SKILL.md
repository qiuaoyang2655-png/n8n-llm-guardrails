---
name: n8n-guard
description: Pre-deploy security and deterministic LLM guardrail audit for n8n workflow.json files. Use after generating or editing n8n workflows (including with n8n-mcp) to block hardcoded secrets, SSRF, unguarded LLM side effects, and missing human escalation paths.
---

# n8n-guard Skill

Run deterministic safety checks on any n8n `workflow.json` **before** activating it or handing it to a client.

## When to Use
- Immediately after creating or modifying an n8n workflow with `n8n-mcp` or manual JSON edits.
- Before importing community n8n templates into production.
- During agency QA or client handover audits.

## Quick Command
```bash
npx github:qiuaoyang2655-png/n8n-llm-guardrails audit ./workflow.json --fail-under 85
```
For a client-ready Markdown audit table:
```bash
npx github:qiuaoyang2655-png/n8n-llm-guardrails audit ./workflow.json --md
```

## Mandatory Pre-Deploy Rules
1. **Zero literal secrets**: Never hardcode `sk-*`, `AIza*`, `Bearer *`, or tokens inside node parameters; use n8n Credentials or `{{ $env.* }}`.
2. **Never wire an LLM directly to side effects**: Always insert a deterministic `Code` + `If`/`Switch` guardrail between any LLM/Agent node and Email, Stripe, Calendar, Slack, DB write, or HTTP POST/DELETE nodes.
3. **Strict JSON + human escalation**: Enforce strict JSON schema output, validate with `JSON.parse` in a `Code` node, and route high-risk, low-confidence, or prompt-injection attempts to a human review queue (`active: false` on export).
4. **Harden HTTP & Webhooks**: Authenticate webhook triggers, add idempotency keys before external writes, set explicit `options.timeout`, and block private/metadata IPs or raw `$json` URLs.
