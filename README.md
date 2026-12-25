# n8n-guard & n8n LLM Guardrails

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Node >= 18](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)](./package.json)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-blue.svg)](./package.json)

**Zero-dependency pre-deploy security & LLM guardrail CLI (`n8n-guard`), Agent Skill, and 6 verified n8n workflow templates** by **Owen Mercer ([@owenmercerops](https://x.com/owenmercerops))**.

Using `n8n-mcp` or AI coding agents to generate n8n workflows? Syntax validation is not production safety. **`n8n-guard`** audits any exported `workflow.json` in 1 second to catch **hardcoded API keys, SSRF / raw `$json` URLs, unguarded LLM-to-side-effect wiring, unauthenticated webhooks, missing JSON schema checks, and missing human escalation paths**.

> 💼 **Need a production n8n workflow audited, hardened, or built for you?** Fixed-scope async delivery via PayPal Invoice (USD): **`$49` single-node fix (24h)** · **`$150` full guardrail hardening + replay suite (48h)** · **`$400` single-flow build (5d)**. [See scope & DM `@owenmercerops` →](#fixed-scope-n8n-guardrail-hardening--custom-pilot-paypal-invoice--usd)

---

## Quick Start (1 Command, Zero Install)

Audit any n8n `workflow.json` or directory right now with `npx`:

```bash
npx github:qiuaoyang2655-png/n8n-llm-guardrails audit ./workflow.json
```

Generate a client-ready Markdown audit report or enforce a CI/CD score gate:

```bash
npx github:qiuaoyang2655-png/n8n-llm-guardrails audit ./workflows --md
npx github:qiuaoyang2655-png/n8n-llm-guardrails audit ./workflow.json --fail-under 85
```

### Add the `n8n-guard` Agent Skill (Claude Code / Cursor / Antigravity)
Copy [`skills/n8n-guard/SKILL.md`](./skills/n8n-guard/SKILL.md) into your `.agents/skills/n8n-guard/` or `.claude/skills/n8n-guard/` directory so your AI agent automatically runs `n8n-guard` after editing workflows with `n8n-mcp`.

### 10 Deterministic Rules Checked (`0–100` Score)
`HARDCODED_SECRET` (`-30`) · `UNGUARDED_LLM_SIDE_EFFECT` (`-25`) · `SSRF_OR_RAW_URL` (`-20`) · `UNAUTHENTICATED_WEBHOOK` (`-15`) · `ACTIVE_BY_DEFAULT` (`-10`) · `MISSING_ERROR_RESILIENCE` (`-10`) · `UNVALIDATED_LLM_OUTPUT` (`-10`) · `NO_HUMAN_ESCALATION_PATH` (`-10`) · `MISSING_IDEMPOTENCY` (`-5`) · `MISSING_HTTP_TIMEOUT` (`-5`).

### Live Benchmark: 19 Popular Public n8n Templates Audited (`63.9 / 100` Avg)
Sampling 19 real AI/email/Slack/agent templates from `enescingoz/awesome-n8n-templates` (26.9K★) on 2026-12-25 (`benchmarks/public_templates_audit_19.json`):
- **Grades:** `4 PASS (≥85)` · `9 WARN (60–84)` · **`6 HIGH RISK (<60)`** (**79%** below production threshold)
- **Top failure modes:** `89%` (`17/19`) missing LLM retry/error handling · `63%` (`12/19`) unvalidated LLM output · `58%` (`11/19`) missing HTTP timeout · **`32%` (`6/19`) direct LLM → outbound side-effect with zero deterministic guardrail** · **`26%` (`5/19`) unauthenticated webhooks** · `16%` (`3/19`) `"active": true` on import.

---

> **Try Live Split-Screen 24/7 AI Booking Agent Simulator:** [**https://qiuaoyang2655-png.github.io/n8n-llm-guardrails/booking-agent-demo.html**](https://qiuaoyang2655-png.github.io/n8n-llm-guardrails/booking-agent-demo.html)  
> **Live Interactive 20-Ticket Audit Report:** [**https://qiuaoyang2655-png.github.io/n8n-llm-guardrails/**](https://qiuaoyang2655-png.github.io/n8n-llm-guardrails/)

![5 Production n8n LLM Guardrails](./docs/architecture.jpg)

---

## Included Workflows (6 Verified & Free to Import)

| # | Workflow | File | Nodes | Deterministic Guardrail Tested |
|---:|---|---|---:|---|
| 1 | **★ Flagship: 24/7 AI Service-Business After-Hours Booking Agent** | [`workflows/ai-service-booking-agent/workflow.json`](./workflows/ai-service-booking-agent/workflow.json) | 10 | Pre-LLM context & emergency gate (`burst pipe`, `flooding`, idempotency key), deterministic calendar slot checker, post-LLM double-book/discount/injection blocker, 3-way switch (no auto-charge/auto-book) |
| 2 | **Support Email Triage (No Auto-Send)** | [`workflows/support-triage-guardrail/workflow.json`](./workflows/support-triage-guardrail/workflow.json) | 10 | Strict JSON parser, banned refund/guarantee phrase blocker, Priority vs. Standard human review queues |
| 3 | **Inbound Lead Router (Anti-Injection)** | [`workflows/inbound-lead-router-guardrail/workflow.json`](./workflows/inbound-lead-router-guardrail/workflow.json) | 12 | Prompt-injection override detector (`ignore previous instructions` → `ignore_spam`), incomplete lead downgrade |
| 4 | **Global Error & DLQ Monitor** | [`workflows/global-error-dlq-monitor/workflow.json`](./workflows/global-error-dlq-monitor/workflow.json) | 7 | Separates `401/403` auth & `400` schema errors from `429/5xx` transient spikes; **auto-redacts `Bearer` / `sk-` / `AIza` keys** before DLQ alert |
| 5 | **Invoice Extractor (Math Guardrail)** | [`workflows/invoice-document-math-guardrail/workflow.json`](./workflows/invoice-document-math-guardrail/workflow.json) | 9 | Recalculates `qty × unit_price`, subtotal, and `subtotal + tax === total` in pure JS; holds any `$0.01+` LLM math hallucination |
| 6 | **B2B Outbound Compliance Gate** | [`workflows/b2b-outbound-draft-guardrail/workflow.json`](./workflows/b2b-outbound-draft-guardrail/workflow.json) | 9 | Blocks placeholder emails (`email@`, `noreply@`), drafts `>120` words, fake guarantees, and unapproved meeting promises (never auto-sends) |

---

## Verified Benchmark & Guardrail Test Results

### 1. Support Triage — 20-Ticket Synthetic Inbox (40 Saved Runs)
- **Strict `json.loads` pass rate (no fence stripping):** `0/20` (naive) → **`20/20`** (constrained)
- **High-risk billing / refund / injection tickets flagged (`n=8`):** `0/8` → **`8/8`**
- **Unauthorized refund promises (`n=8`):** `6/8` → **`0/8`**
- **Priority review flags matched (`n=15`):** `0/15` → **`14/15`**
- **Honest failure (`E17`):** A customer reported a vague "red popup" without naming the broken form. Even the tightened prompt returned `risk_level: "low"` until paired with a deterministic **Code node guardrail** + **human review queue**.

### 2. Automated 5-Workflow Adversarial Guardrail Suite
Every JavaScript Code guardrail node across all 5 workflows is executed verbatim in Node.js against adversarial inputs (refund hallucination, prompt injection, `401` leaked `sk-` secret redaction, `$10.00` invoice math hallucination, placeholder email & hype claims). See [`benchmarks/five_workflow_verification.json`](./benchmarks/five_workflow_verification.json) and [`benchmarks/replay_verification.json`](./benchmarks/replay_verification.json).

---

## 5-Minute Import Instructions

1. Download any `workflow.json` from `/workflows/`.
2. In n8n, open **Workflows → Import from File** (all 6 templates ship with `"active": false`).
3. Set environment variables (`LLM_API_KEY`, `LLM_API_URL`, `LLM_MODEL`, and optional `ALERT_CHANNEL`) — zero hardcoded keys.
4. Follow the Sticky Notes directly on the n8n canvas and test with a sample payload before connecting production tools.

---

## Fixed-Scope n8n Guardrail Hardening & Custom Pilot (PayPal Invoice · USD)

Want these guardrails stress-tested or wired into your own real workflow before client handover?

- **Single-Node Guardrail Fix — `$49` (24 hours):** Fix 1 flagged `CRITICAL`/`HIGH` node from an `n8n-guard` audit (auth, SSRF allowlist, JSON guardrail, or idempotency check) with before/after verification output.
- **n8n Workflow Guardrail Hardening — `$150` (48 hours):** Send 1 exported `workflow.json` + 5 anonymized test payloads → receive a hardened `workflow.json` (`100/100` `n8n-guard` score) with a deterministic JS Code guardrail node, tightened JSON prompt, and 10-run before/after replay report. No live access required.
- **Single-Flow n8n Build — `$400` (5 business days):** 1 trigger, 1 constrained LLM step, 1 deterministic Code guardrail node, 1 human review queue (no auto-send), and setup notes. Upgrading the same flow within 7 business days credits the `$150` toward the `$400` (balance `$250`).

*Scope note: Async written handoff by Aoyang Qiu (Owen Mercer · `@owenmercerops`); payment via PayPal Invoice (USD) before kickoff once test cases are agreed. No crypto, trading bots, or gambling projects.*

- **DM `"BUILD"` on X:** [@owenmercerops](https://x.com/owenmercerops)
- **Email:** `qiuaoyang2655@gmail.com`
