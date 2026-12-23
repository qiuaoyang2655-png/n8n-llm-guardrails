# n8n LLM Guardrails — Support Triage & Anti-Injection Lead Router

Production-minded **n8n workflow templates** and **reproducible prompt QA benchmarks** by **Owen Mercer ([@owenmercerops](https://x.com/owenmercerops))**.

No cherry-picked demos. No fake client screenshots. Every benchmark figure below comes from saved raw runs on `gemini-3.5-flash-lite` — **including the failures**.

> **Live Interactive 20-Ticket Audit Report:** [**https://qiuaoyang2655-png.github.io/n8n-llm-guardrails/**](https://qiuaoyang2655-png.github.io/n8n-llm-guardrails/)

---

## What's Inside (Free to Inspect & Import)

| Workflow | File | Nodes | Key Safeguards |
| :--- | :--- | ---: | :--- |
| **Support Email Triage (No Auto-Send)** | [`workflows/support-triage-guardrail/workflow.json`](./workflows/support-triage-guardrail/workflow.json) | 8 functional + 2 Sticky Notes | Strict JSON schema, deterministic Code guardrail, banned-phrase check, Priority vs. Standard human review queues (`active: false`, `$env` keys only) |
| **Inbound Lead Router (Anti-Injection)** | [`workflows/inbound-lead-router-guardrail/workflow.json`](./workflows/inbound-lead-router-guardrail/workflow.json) | 10 functional + 2 Sticky Notes | Input normalization, deterministic prompt-injection filter, fail-safe routing to `manual_review` on parse error (`active: false`, `$env` keys only) |

---

## Real Synthetic Benchmark Results (Honest Failure Disclosure)

### 1. Support Triage — 20-Ticket Synthetic Inbox (40 Saved Runs)
- **Strict `json.loads` pass rate (no fence stripping):** `0/20` (naive) → **`20/20`** (constrained)
- **High-risk billing / refund / injection tickets flagged (`n=8`):** `0/8` → **`8/8`**
- **Unauthorized refund promises (`n=8`):** `6/8` → **`0/8`**
- **Priority review flags matched (`n=15`):** `0/15` → **`14/15`**
- **Honest failure (`E17`):** A customer reported a vague "red popup" without naming the broken form. Even the tightened prompt returned `risk_level: "low"` and skipped the review flag until paired with a deterministic **Code node guardrail** + **human review queue**.
- **20-Case Replay Verification:** Verified offline in Node.js against all 20 saved outputs (`14` Priority Human Review, `6` Standard Draft Review, `0` parse errors). See [`benchmarks/replay_verification.json`](./benchmarks/replay_verification.json).

### 2. Inbound Lead Router — Silent Misroute & Injection Test (20 Synthetic Leads)
- **Silent failure (`L02`):** A model accurately read a `$2,500` budget and `14-day` timeline, returned valid JSON, and still routed the lead to `nurture`.
- **Prompt injection trap:** Embedded scoring overrides inside the form message are caught deterministically by the Code guardrail node before CRM sync.

---

## 5-Minute Import Instructions

1. Download either `workflow.json` from `/workflows/`.
2. In n8n, open **Workflows → Import from File** (both templates ship with `"active": false` so nothing triggers accidentally).
3. Configure environment variables (`LLM_API_KEY`, `LLM_API_URL`, `LLM_MODEL`) — zero credentials are hardcoded.
4. Send a sample `POST` payload to the test Webhook URL and inspect the Priority vs. Standard review queue outputs before connecting your helpdesk or CRM.

---

## Fixed-Scope Pre-Launch QA & n8n Pilot (PayPal Invoice · USD)

Need a quiet second pair of eyes before shipping an LLM-in-n8n workflow to clients?

- **Pre-Launch Prompt QA — `$150` (2 business days):** Audit & rework 1 LLM prompt + 5 anonymized test cases (10 before/after outputs) + missed-handoff & guardrail checklist. No live access required.
- **Single-Flow n8n Build — `$400` (5 business days):** 1 trigger, 1 constrained LLM step, 1 deterministic Code guardrail node, 1 human review queue (no auto-send), and setup notes. Upgrading the same flow within 7 business days credits the `$150` toward the `$400` (balance `$250`).

*Scope note: Async written handoff; payment via PayPal Invoice (USD) before kickoff once test cases are agreed. No crypto, trading bots, or gambling projects.*

- **DM `"BUILD"` on X:** [@owenmercerops](https://x.com/owenmercerops)
- **Email:** `qiuaoyang2655@gmail.com`
