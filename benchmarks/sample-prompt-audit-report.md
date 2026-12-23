# Prompt Audit & Before/After Benchmark Report (Sample Deliverable)

> **Transparency Notice:** This is an **internal benchmark sample** produced from our own reproducible test runs in this workspace (`tests/p02-real-run/` and `tests/p04-leverage-ban/`). It is **not** a client case study, and no client names or revenue metrics are used. This is the exact 1-page format delivered with a **$150 Prompt Fix** or **$400 Workflow Build**.

- **Model Tested:** `gemini-3.5-flash-lite`
- **Test Design:** 5 independent runs per prompt variant (20 total runs across 2 audit rounds)
- **Raw Source Files:** `tests/p02-real-run/summary.json`, `tests/p04-leverage-ban/summary.json`, `tests/p04-leverage-ban/phrase_counts.json`
- **Scope:** Reworking a solo-founder AI workflow writing prompt to remove fluff, shorten sentences, and control recurring buzzwords without guesswork.

---

## Round 1 — Default Prompt vs. Constrained Prompt (`p02-real-run`, n = 5 each)

| Metric | Group A (Default) | Group B (Constrained) | Change |
| :--- | ---: | ---: | :--- |
| Avg. word count | 388.2 (range: 226–522) | 144.4 (range: 123–161) | **−62.8%** |
| Avg. words per sentence | 12.04 | 4.98 | **−58.6%** |
| Avg. longest sentence (words) | 32.6 | 9.0 | **−72.4%** |
| Max longest sentence (words) | 38 | 14 | **−24 words** |
| Conversational intro filler (`Here is a draft...`) | 2 / 5 runs | 0 / 5 runs | **Eliminated** |
| Runs containing `leverag*` | 2 / 5 runs | 4 / 5 runs | **Regression (+2 runs)** |

**Key Audit Finding:** Adding length and sentence-cap rules tightened output immediately, but introduced an unintended regression: `leverag*` appeared in **4/5** constrained runs (up from 2/5 in default). This is why a prompt should never be shipped after a single eyeball test.

**Verbatim Opening Excerpt (Run 1):**
- **Before (`run1-A-default.txt`):** `**You are no longer a solo founder. You are a CEO with an army of unpaid, tireless interns.**`
- **After (`run1-B-constrained.txt`):** `You are building a company alone. You have too much work.`

---

## Round 2 — Targeted Ban-List Patch (`p04-leverage-ban`, n = 5 each)

We patched the constraint block to explicitly ban `leverage` (V2) and re-ran 5 fresh comparisons against the original ban list (V1).

| Metric | V1 (Original Ban) | V2 (+ Explicit `leverage` Ban) | Change |
| :--- | ---: | ---: | :--- |
| Avg. word count | 142.2 (range: 103–184) | 119.8 (range: 93–139) | **−15.8%** |
| Avg. longest sentence (words) | 9.8 | 9.0 | **−0.8 words** |
| Max longest sentence (words) | 12 | 10 | **−2 words** |
| Runs containing `leverag*` | 3 / 5 runs | **0 / 5 runs** | **Eliminated** |

**Exact Phrase Counts Across All 5 Runs (`phrase_counts.json`):**

| Tracked Phrase | V1 (Original Ban) | V2 (+ `leverage` Ban) | Note |
| :--- | ---: | ---: | :--- |
| `leverage` | 3 | **0** | Target eliminated |
| `not a chat*` | 1 | 4 | Substitution drift observed |
| `multiply` | 3 | 2 | Slight reduction |
| `team of N` | 1 | 2 | Slight drift |
| `bottleneck` | 2 | 3 | Slight drift |

**Verbatim Comparison (Run 2):**
- **V1 (`run2-V1-original-ban.txt`):** `You need leverage. AI workflows provide that leverage.`
- **V2 (`run2-V2-plus-leverage.txt`):** `You need help, but you cannot afford a team.`

---

## Recommended Next Action (Included in Every Audit)

Banning one word cleanly removes it (`3 → 0`), but models shift toward neighboring template phrases (`not a chat*` jumped `1 → 4`, `bottleneck` rose `2 → 3`). In a production workflow, we pair the constraint block with:
1. A short **post-generation regex/phrase check** for banned or drifting phrases, and
2. A **human approval gate** before anything leaves your system (see `sample-n8n-support-triage.json`).

---

## What You Receive in Paid Packages
- **Prompt Fix ($150, 2 days):** Audit of 1 real prompt from your workflow + rewritten constraint block + 5-run before/after benchmark report (same format as this sample).
- **Workflow Build ($400, 5 days):** Everything in Prompt Fix + 1 importable n8n workflow JSON with a human approval gate + 5-minute setup guide.
