# SEO Analyzer - Phase 1

## One-Liner
Compare your pages against competitor URLs with side-by-side CT/BV scoring and gap analysis.

---

## Problem Statement

| Question | Answer |
|----------|--------|
| **Who has this problem?** | SEO managers who've identified their intent coverage but don't know how they compare to competitors |
| **What do they do today?** | Manually review competitor pages without structured intent analysis |
| **What's painful?** | No way to benchmark their content strategy against competitors at the intent level |
| **The "finally" moment** | Seeing: "Competitor X owns Stage 3, you have a gap - here's the opportunity" |

---

## Prerequisites

Phase 0 must be complete:
- [x] URL input and analysis working
- [x] CT/BV scoring via Gemini API
- [x] Purchase stage mapping
- [x] Results table display
- [x] Coverage summary

---

## Tech Stack (No Changes)

| Layer | Technology |
|-------|------------|
| Frontend | HTML + vanilla JavaScript |
| Backend | Node.js (Express) |
| LLM | Gemini API |

---

## User Flow

1. User enters their own URLs (3-5 pages) - **existing from Phase 0**
2. User enters competitor URLs (3-5 pages per competitor, up to 2 competitors)
3. Clicks "Analyze & Compare"
4. Sees results in two views:
   - **Side-by-Side Table**: Your pages vs competitor pages with CT/BV scores
   - **Stage Coverage Matrix**: Visual grid showing who owns which purchase stage
5. Sees competitive insights:
   - "Competitor A dominates Stage X"
   - "You have an opportunity in Stage Y (no one owns it)"
   - "Head-to-head: You're stronger in Trigger, weaker in Buy"

---

## New UI Components

### 1. Competitor Input Section
```
┌─────────────────────────────────────────────────────────────┐
│  YOUR PAGES                                                 │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ URL 1: [________________________] Label: [________] │   │
│  │ URL 2: [________________________] Label: [________] │   │
│  │ + Add more                                          │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  COMPETITOR A (optional)                                    │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ Competitor Name: [________________]                 │   │
│  │ URL 1: [________________________] Label: [________] │   │
│  │ URL 2: [________________________] Label: [________] │   │
│  │ + Add more                                          │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  [+ Add Competitor B]                                       │
│                                                             │
│  [Analyze & Compare]                                        │
└─────────────────────────────────────────────────────────────┘
```

### 2. Stage Coverage Matrix
```
┌─────────────────────────────────────────────────────────────┐
│  STAGE COVERAGE MATRIX                                      │
│                                                             │
│              │ Trigger │ Consider │ Search │ Buy │          │
│  ────────────┼─────────┼──────────┼────────┼─────┤          │
│  You         │   ●●●   │    ●●    │   ○    │  ○  │          │
│  Competitor A│    ●    │   ●●●    │  ●●●   │ ●●  │          │
│  Competitor B│   ●●    │    ●     │   ●●   │ ●●● │          │
│                                                             │
│  Legend: ●●● Strong | ●● Moderate | ● Weak | ○ Missing     │
└─────────────────────────────────────────────────────────────┘
```

### 3. Competitive Insights Panel
```
┌─────────────────────────────────────────────────────────────┐
│  COMPETITIVE INSIGHTS                                       │
│                                                             │
│  🎯 OPPORTUNITIES                                           │
│  • Search stage: No competitor has strong coverage          │
│  • Buy stage: You're missing content here                   │
│                                                             │
│  ⚠️ THREATS                                                 │
│  • Competitor A dominates Consider stage                    │
│  • Competitor B owns Buy stage with high BV content         │
│                                                             │
│  ✓ STRENGTHS                                                │
│  • You lead in Trigger stage (highest CT score: 85)         │
└─────────────────────────────────────────────────────────────┘
```

---

## CT/BV Scoring Reference (Unchanged)

| Score | Category Truth (CT) | Brand Value (BV) |
|-------|---------------------|------------------|
| **High (80-100)** | Purely educational; addresses category-wide problems with minimal brand mentions | Heavy brand mentions; focuses on specific products/SKUs and transactional CTAs |
| **Medium (40-60)** | Balanced education with some brand context | Brand present but not dominant; soft recommendations |
| **Low (0-20)** | Brand-focused, lacks general education | Generic and brand-agnostic; no promotional intent |

---

## Purchase Stage Mapping (Unchanged)

| Stage | Intent | Expected Scores |
|-------|--------|-----------------|
| **Trigger** | "Is this for me?" | High CT, Low BV |
| **Consider** | "How do I choose?" | Medium CT, Medium BV |
| **Search/Choose** | "Which plan?" | Medium CT, High BV |
| **Buy** | "Why this brand?" | Low CT, High BV |

---

## Scope: What's In

- Competitor URL input (up to 2 competitors, 3-5 URLs each)
- Side-by-side results table (your pages + competitor pages)
- Stage coverage matrix visualization
- Competitive insights generation (opportunities, threats, strengths)
- Stage-by-stage winner comparison
- Export comparison as JSON (for future use)

---

## Scope: What's Cut (Future Phases)

| Feature | Reason for Cutting |
|---------|-------------------|
| Automated competitor discovery | Requires crawling/APIs, too complex |
| Historical tracking | Needs database, out of scope |
| Content recommendations | Phase 2 feature |
| PDF export | Nice-to-have, not core value |
| More than 2 competitors | Keep comparison manageable |

---

## Technical Architecture

```
┌─────────────────┐         ┌─────────────────┐         ┌─────────────────┐
│                 │         │                 │         │                 │
│   HTML/JS       │────────▶│   Node.js       │────────▶│   Gemini API    │
│   Frontend      │         │   Backend       │         │                 │
│                 │◀────────│                 │◀────────│                 │
└─────────────────┘         └─────────────────┘         └─────────────────┘
        │                           │
        │                           │ fetches
        ▼                           ▼
┌─────────────────┐         ┌─────────────────┐
│  Stage Matrix   │         │   Your URLs +   │
│  Visualization  │         │  Competitor URLs│
└─────────────────┘         └─────────────────┘
```

---

## API Endpoint Design

### POST /analyze (Updated)

**Request:**
```json
{
  "your_pages": [
    { "url": "https://yoursite.com/page1", "label": "Homepage" },
    { "url": "https://yoursite.com/page2", "label": "Product Page" }
  ],
  "competitors": [
    {
      "name": "Competitor A",
      "pages": [
        { "url": "https://competitor-a.com/page1", "label": "Their Homepage" },
        { "url": "https://competitor-a.com/page2", "label": "Their Product" }
      ]
    },
    {
      "name": "Competitor B",
      "pages": [
        { "url": "https://competitor-b.com/page1", "label": "Landing Page" }
      ]
    }
  ]
}
```

**Response:**
```json
{
  "your_results": [
    {
      "url": "https://yoursite.com/page1",
      "label": "Homepage",
      "ct_score": 85,
      "bv_score": 20,
      "stage": "Trigger",
      "aligned": true
    }
  ],
  "competitor_results": [
    {
      "competitor_name": "Competitor A",
      "pages": [
        {
          "url": "https://competitor-a.com/page1",
          "label": "Their Homepage",
          "ct_score": 60,
          "bv_score": 55,
          "stage": "Consider",
          "aligned": true
        }
      ]
    }
  ],
  "coverage_matrix": {
    "you": {
      "Trigger": { "strength": "strong", "score": 85 },
      "Consider": { "strength": "moderate", "score": 55 },
      "Search/Choose": { "strength": "missing", "score": 0 },
      "Buy": { "strength": "missing", "score": 0 }
    },
    "Competitor A": {
      "Trigger": { "strength": "weak", "score": 30 },
      "Consider": { "strength": "strong", "score": 80 },
      "Search/Choose": { "strength": "strong", "score": 75 },
      "Buy": { "strength": "moderate", "score": 60 }
    }
  },
  "insights": {
    "opportunities": [
      "Search/Choose stage: No competitor has strong coverage - opportunity to dominate",
      "Your Trigger content is strongest in market"
    ],
    "threats": [
      "Competitor A dominates Consider stage (score: 80)",
      "You're missing Buy stage content entirely"
    ],
    "strengths": [
      "You lead in Trigger stage with highest CT score (85)"
    ]
  },
  "summary": {
    "your_covered_stages": ["Trigger", "Consider"],
    "your_missing_stages": ["Search/Choose", "Buy"],
    "stage_leaders": {
      "Trigger": "You",
      "Consider": "Competitor A",
      "Search/Choose": "Competitor A",
      "Buy": "Competitor A"
    }
  }
}
```

---

## Insights Generation Logic

### Strength Classification
| Average Score for Stage | Strength Level |
|------------------------|----------------|
| 70-100 | Strong (●●●) |
| 40-69 | Moderate (●●) |
| 1-39 | Weak (●) |
| 0 | Missing (○) |

### Insight Rules

**Opportunities:**
- Stage where you have coverage but competitors are weak/missing
- Stage where no one has strong coverage (market gap)

**Threats:**
- Stage where competitor is strong and you are weak/missing
- Stage where competitor score is 20+ points higher than yours

**Strengths:**
- Stage where you have highest score among all analyzed
- Stage where you are strong and competitors are moderate/weak

---

## Success Criteria

Phase 1 is complete when:
- [ ] User can input competitor URLs alongside their own
- [ ] All URLs (yours + competitors) are analyzed with CT/BV scores
- [ ] Side-by-side comparison table displays correctly
- [ ] Stage coverage matrix visualizes who owns each stage
- [ ] Insights panel shows opportunities, threats, and strengths
- [ ] Export to JSON works for comparison data
- [ ] UI gracefully handles 0, 1, or 2 competitors

---

## Migration Notes

### Backward Compatibility
- Phase 0 functionality must remain intact
- Users can still analyze only their own URLs (no competitors required)
- API should accept both old format (Phase 0) and new format (Phase 1)

### UI Changes
- Add "Add Competitor" section below existing URL input
- Add toggle between "Simple View" (Phase 0) and "Comparison View" (Phase 1)
- Existing results table becomes part of larger comparison view

---

## Next Phases (Out of Scope for Phase 1)

| Phase | Features |
|-------|----------|
| **Phase 2** | Content brief generator for gap stages |
| **Phase 3** | SEO API integration for verbatim/keyword analysis |
| **Phase 4** | Dashboard with visualizations |

---

*Document created for Phase 1 development. Approved for development: [ ]*
