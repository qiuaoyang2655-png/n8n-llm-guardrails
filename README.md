# n8n LLM Guardrails — 6 Production Workflows & Reproducible Benchmarks

Production-minded **n8n workflow templates** and **code-verified LLM guardrail benchmarks** by **Owen Mercer ([@owenmercerops](https://x.com/owenmercerops))**.

No cherry-picked demos. No fake client screenshots. Every workflow ships with `"active": false`, `$env`-only credentials, official canvas Sticky Notes, and an automated Node.js guardrail verification suite — **including honest failure disclosures**.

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

- **n8n Workflow Guardrail Hardening — `$150` (48 hours):** Send 1 exported `workflow.json` + 5 anonymized test payloads → receive a hardened `workflow.json` with a deterministic JS Code guardrail node, tightened JSON prompt, and 10-run before/after replay report. No live access required.
- **Single-Flow n8n Build — `$400` (5 business days):** 1 trigger, 1 constrained LLM step, 1 deterministic Code guardrail node, 1 human review queue (no auto-send), and setup notes. Upgrading the same flow within 7 business days credits the `$150` toward the `$400` (balance `$250`).

*Scope note: Async written handoff by Aoyang Qiu (Owen Mercer · `@owenmercerops`); payment via PayPal Invoice (USD) before kickoff once test cases are agreed. No crypto, trading bots, or gambling projects.*

- **DM `"BUILD"` on X:** [@owenmercerops](https://x.com/owenmercerops)
- **Email:** `qiuaoyang2655@gmail.com`
