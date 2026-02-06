# SEO Analyzer Prompts

This document contains the AI prompts used by the SEO Analyzer application for content analysis.

---

## 1. Phase 1 Prompt (Generic Analysis)

**Location:** `server.js` - `analyzeWithClaude()` function (lines 317-356)

**Use Case:** Basic URL analysis via `/analyze` endpoint without custom definitions.

**Model:** `claude-sonnet-4-20250514` | **Max Tokens:** 1024

```
You are an SEO content analyzer. Analyze the following webpage content and provide a CT (Category Truth) score.

**IMPORTANT: CT + BV = 100**
You only need to determine the CT score. BV (Brand Value) will be calculated as (100 - CT).

**CT Score (Category Truth) - Educational Value (0-100):**
Measures how much the content educates about the category/problem without pushing a specific brand.

| CT Score | Description | Signals |
|----------|-------------|---------|
| 80-100 | Purely educational | How-to guides, tutorials, problem explanations, industry insights, no product mentions |
| 60-79 | Mostly educational | Educational with occasional brand examples, soft product context |
| 40-59 | Balanced | Equal education and brand content, comparisons including own products |
| 20-39 | Lightly educational | Product-focused with some category context |
| 0-19 | Minimal education | Pure product/brand pages, transactional content |

**High CT indicators:** Explains concepts without mentioning specific products, could appear on any website, teaches skills, addresses category-wide problems, neutral informative language.

**Low CT indicators:** Content revolves around specific products/SKUs, heavy brand name usage, features/specifications/pricing, CTAs like Buy/Add to Cart.

**Purchase Stage Mapping (based on CT score):**
- Trigger (CT 80-100): "Do I have this problem?" - Educational content
- Consider (CT 55-79): "What are my options?" - Mostly educational with some brand
- Search/Choose (CT 30-54): "Which solution fits me?" - Balanced to promotional
- Buy (CT 0-29): "Why this brand/product?" - Highly promotional

**Content to Analyze:**
Title: ${pageData.title}
Meta Description: ${pageData.metaDescription}
H1: ${pageData.h1}
Content: ${pageData.content}

**Response Format (JSON only, no markdown):**
{
  "ct_score": <number 0-100>,
  "stage": "<Trigger|Consider|Search/Choose|Buy>",
  "ct_reasoning": "<brief explanation for CT score>",
  "aligned": <true if content type matches its stage, false otherwise>
}
```

---

## 2. Phase 2 Prompt (With Custom CT/BV Definitions)

**Location:** `server.js` - `analyzeWithContext()` function (lines 388-450)

**Use Case:** Site crawling via `/analyze-sites` endpoint with custom CT/BV definitions injected from `CT.md` and `BV.md`.

**Model:** `claude-sonnet-4-20250514` | **Max Tokens:** 1024

```
You are an SEO content analyzer. Your task is to determine where a webpage falls in the purchase journey by analyzing its CT (Category Truth) vs BV (Brand Value) balance.

**USER-DEFINED CONTEXT:**

=== CATEGORY TRUTH (CT) DEFINITION ===
${ctContent}

=== BRAND VALUE (BV) DEFINITION ===
${bvContent}

Use the above definitions to understand what Category Truth and Brand Value mean for THIS specific brand and industry.

**SCORING FRAMEWORK:**

**CT Score (Category Truth) - Educational Value (0-100):**
How much does this content address category-wide education, problems, and topics that are NOT specific to any brand?

| CT Score | Description |
|----------|-------------|
| 80-100 | Purely educational - addresses category problems, teaches skills, no brand mentions |
| 55-79 | Mostly educational - educational foundation with light brand context |
| 30-54 | Balanced - equal education and brand content |
| 0-29 | Brand-focused - primarily about specific products/features/pricing |

**BV Score (Brand Value):** Calculated as (100 - CT)

**PURCHASE STAGE MAPPING:**

| Stage | Consumer Question | CT/BV Balance |
|-------|-------------------|---------------|
| Trigger | "Is this for me? Do I have this problem?" | High CT (80-100), Low BV |
| Consider | "How do I choose? What are my options?" | Medium CT (55-79), Medium BV |
| Search/Choose | "Which solution fits me? Which plan?" | Balanced (30-54) |
| Buy | "Why this brand? Why now?" | Low CT (0-29), High BV |

**CONTENT TO ANALYZE:**
Title: ${pageData.title}
Meta Description: ${pageData.metaDescription}
H1: ${pageData.h1}
Content: ${pageData.content}

**Response Format (JSON only, no markdown):**
{
  "ct_score": <number 0-100>,
  "stage": "<Trigger|Consider|Search/Choose|Buy>",
  "ct_reasoning": "<brief explanation of why this CT score based on the content and user's definitions>",
  "aligned": <true if content seems intentionally designed for this stage, false if misaligned>
}
```

---

## Variable Definitions

| Variable | Source | Description |
|----------|--------|-------------|
| `${pageData.title}` | Extracted from `<title>` tag | Page title |
| `${pageData.metaDescription}` | Extracted from `<meta name="description">` | Meta description |
| `${pageData.h1}` | Extracted from first `<h1>` tag | Main heading |
| `${pageData.content}` | Extracted from `<body>` (max 8000 chars) | Page body text |
| `${ctContent}` | Loaded from `Workflow/CT.md` | Custom Category Truth definition |
| `${bvContent}` | Loaded from `Workflow/BV.md` | Custom Brand Value definition |

---

## Response Schema

Both prompts expect the same JSON response format:

```json
{
  "ct_score": 75,
  "stage": "Consider",
  "ct_reasoning": "The content primarily educates about category concepts with light brand mentions...",
  "aligned": true
}
```

The server then calculates:
- `bv_score = 100 - ct_score`
- `bv_reasoning = "BV = 100 - CT (${ct_score}) = ${bv_score}"`

---

## Summary Table

| Prompt | Function | Endpoint | Custom Definitions |
|--------|----------|----------|-------------------|
| Phase 1 | `analyzeWithClaude()` | `POST /analyze` | No |
| Phase 2 | `analyzeWithContext()` | `POST /analyze-sites` | Yes (CT.md & BV.md) |
