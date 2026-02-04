# SEO Analyzer - Phase 0 (Iteration 0)

## One-Liner
User enters 3-5 URLs → sees CT/BV scores and purchase stage coverage for each page.

---

## Problem Statement

| Question | Answer |
|----------|--------|
| **Who has this problem?** | SEO managers who rely on keywords but need intent-focused analysis |
| **What do they do today?** | Keyword stuffing - no intent-based solution exists |
| **What's painful?** | No tool shows intent coverage data across the purchase journey |
| **The "finally" moment** | Seeing: "You're strong in stages 1-2, weak in stages 3-4" |

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | HTML + vanilla JavaScript |
| Backend | Node.js (Express) |
| LLM | Gemini API |

---

## User Flow

1. User enters 3-5 page URLs (with optional labels)
2. Clicks "Analyze"
3. Sees a results table with:
   - Page name/URL
   - CT score (0-100)
   - BV score (0-100)
   - Mapped purchase stage (Trigger / Consider / Search / Buy)
   - Status indicator (aligned vs misaligned)
4. Sees a coverage summary: "You're covered in X stages, missing Y stages"

---

## CT/BV Scoring Reference

| Score | Category Truth (CT) | Brand Value (BV) |
|-------|---------------------|------------------|
| **High (80-100)** | Purely educational; addresses category-wide problems with minimal brand mentions | Heavy brand mentions; focuses on specific products/SKUs and transactional CTAs |
| **Medium (40-60)** | Balanced education with some brand context | Brand present but not dominant; soft recommendations |
| **Low (0-20)** | Brand-focused, lacks general education | Generic and brand-agnostic; no promotional intent |

---

## Purchase Stage Mapping

| Stage | Intent | Expected Scores |
|-------|--------|-----------------|
| **Trigger** | "Is this for me?" | High CT, Low BV |
| **Consider** | "How do I choose?" | Medium CT, Medium BV |
| **Search/Choose** | "Which plan?" | Medium CT, High BV |
| **Buy** | "Why this brand?" | Low CT, High BV |

---

## Scope: What's In

- URL input form (3-5 URLs)
- Node.js backend to fetch page content
- Text extraction from HTML
- Gemini API call for CT/BV scoring
- Purchase stage mapping logic
- Simple results table
- Coverage summary view

---

## Scope: What's Cut (Future Phases)

| Feature | Reason for Cutting |
|---------|-------------------|
| Competitor analysis | Adds complexity, not needed to prove core value |
| Site-wide crawling | Manual URL input is sufficient for Phase 0 |
| SEO APIs integration | External dependency, can add later |
| Content brief generator | Phase 2 feature |
| Dashboard/charts | Simple table proves the concept |
| User authentication | Not needed for MVP |

---

## Technical Architecture

```
┌─────────────────┐         ┌─────────────────┐         ┌─────────────────┐
│                 │         │                 │         │                 │
│   HTML/JS       │────────▶│   Node.js       │────────▶│   Gemini API    │
│   Frontend      │         │   Backend       │         │                 │
│                 │◀────────│                 │◀────────│                 │
└─────────────────┘         └─────────────────┘         └─────────────────┘
                                    │
                                    │ fetches
                                    ▼
                            ┌─────────────────┐
                            │   Target URLs   │
                            │   (3-5 pages)   │
                            └─────────────────┘
```

---

## API Endpoint Design

### POST /analyze

**Request:**
```json
{
  "pages": [
    { "url": "https://example.com/page1", "label": "Homepage" },
    { "url": "https://example.com/page2", "label": "Product Page" }
  ]
}
```

**Response:**
```json
{
  "results": [
    {
      "url": "https://example.com/page1",
      "label": "Homepage",
      "ct_score": 75,
      "bv_score": 25,
      "stage": "Trigger",
      "aligned": true
    }
  ],
  "summary": {
    "covered_stages": ["Trigger", "Consider"],
    "missing_stages": ["Search/Choose", "Buy"]
  }
}
```

---

## Success Criteria

Phase 0 is complete when:
- [ ] User can input 3-5 URLs via a web form
- [ ] Backend successfully fetches and extracts text from URLs
- [ ] Gemini API returns CT/BV scores for each page
- [ ] Scores are mapped to purchase stages
- [ ] Results display in a clear table format
- [ ] Coverage summary shows which stages are present/missing

---

## Next Phases (Out of Scope for Phase 0)

| Phase | Features |
|-------|----------|
| **Phase 1** | Competitor URL comparison, side-by-side scoring |
| **Phase 2** | Content brief generator for gap stages |
| **Phase 3** | SEO API integration for verbatim/keyword analysis |
| **Phase 4** | Dashboard with visualizations |

---

*Document created during Ideation phase. Approved for development: [ ]*
