# IDEATION WORKSHEET
## Complete this BEFORE writing any code

> Time: 10:00am - 12:00pm
> Goal: Remove ALL ambiguity before building

---

## 1. PROJECT NAME & ONE-LINER

**Name:**

```
SEO Analyzer - Phase 2 (CT/BV Context + Site Crawling)
```

**One-liner** (what it does in 10 words or less):

```
Map website pages to purchase stages using user-defined CT/BV context.
```

---

## 2. THE PROBLEM (2 sentences max)

**Who has this problem?**

```
SEO managers who need to understand where their content sits in the purchase journey.
```

**What's painful about their current situation?**

```
Phase 1 uses generic CT/BV definitions. Each brand has unique category truths and brand values that should inform how pages are scored and mapped to purchase stages.
```

---

## 3. THE SOLUTION (1 sentence)

> When **[who]** wants to **[action]**,
> they can **[your solution]**
> instead of **[current painful way]**.

```
When an SEO manager wants to understand where their pages fall in the purchase process,

they can define their CT and BV in markdown files, enter website URLs, and see each page mapped to purchase stages based on their specific context

instead of using generic scoring that doesn't understand their category or brand.
```

---

## 4. ITERATION 0 (Your Magic Moment)

**What is the smallest working unit of your app?**

```
User defines CT.md and BV.md -> enters website URLs -> system crawls sites -> scores pages using user's CT/BV context -> maps each page to purchase stage (Trigger/Consider/Search-Choose/Buy).
```

---

## 5. TECH STACK

**Frontend:**
- [ ] Next.js
- [ ] React + Vite
- [x] Other: HTML + vanilla JavaScript (extending existing)

**Backend:**
- [ ] Supabase
- [ ] Firebase
- [ ] None (frontend only)
- [x] Other: Node.js (Express) + Claude API + Site Crawler

---

## 6. REALITY CHECK

**Can I explain this idea in 30 seconds?**
- [x] Yes
- [ ] No -> Simplify until you can

**Is there any part I'm unsure how to build?**
- [ ] No
- [x] Yes -> What? Site crawling depth limits, handling large sites

---

## LOCK

**Get mentor review, then check the box:**

- [ ] Mentor approved
- [ ] I understand: no major changes after 12pm
- [ ] I understand: feature freeze at 5pm

**Time locked:** _______________

---

## NEXT STEP

Start building at 1:00pm. **Not before.**

Focus on Iteration 0 first. Figure out the rest as you go.

---

## PHASE 2 DETAILED APPROACH

### Core Concept

The purpose of Phase 2 is to understand **where each page on a website (and its competitors) falls in the purchase process** using the user's own Category Truth and Brand Value definitions.

**The Purchase Process Mapping:**

| Stage | Consumer Question | CT/BV Balance |
|-------|-------------------|---------------|
| **Trigger** | "Is this for me?" | High CT, Low BV |
| **Consider** | "How do I choose?" | Medium CT, Medium BV |
| **Search/Choose** | "Which plan?" | BV begins to increase |
| **Buy** | "Why this brand?" | Low CT, High BV |

The CT.md and BV.md files provide the **context** for the AI to understand what "Category Truth" and "Brand Value" mean for THIS specific brand and industry.

---

### User-Provided Inputs

#### File: `Workflow/CT.md`
**Filled in by the user** with their Category Truth - the universal needs, problems, and educational topics within their industry that are NOT brand-specific.

Example content a user might write:
```
# Category Truth

Our category is cloud project management software.

Category-wide problems customers face:
- Teams struggle with remote collaboration
- Projects often run over budget and deadline
- Task visibility is poor across departments
- Too many tools cause context switching

Educational topics in this space:
- Agile vs Waterfall methodologies
- How to estimate project timelines
- Best practices for team standups
- Resource allocation strategies
```

#### File: `Workflow/BV.md`
**Filled in by the user** with their Brand Value - their specific brand strengths, product names, features, and transactional goals.

Example content a user might write:
```
# Brand Value

Our brand is "ProjectFlow" - AI-powered project management.

Our products:
- ProjectFlow Free
- ProjectFlow Pro ($15/user/month)
- ProjectFlow Enterprise

Key features we promote:
- AI task prioritization
- Real-time collaboration
- Gantt charts and timelines
- Slack/Teams integration

Our differentiators:
- Only tool with AI-powered scheduling
- 99.9% uptime guarantee
- SOC 2 certified
```

---

### How CT/BV Context is Used

1. **User fills in CT.md and BV.md** before running analysis
2. **System reads both files** when analysis starts
3. **Claude receives the context** as part of the scoring prompt:
   ```
   The user has defined their Category Truth as:
   ${contents of CT.md}

   The user has defined their Brand Value as:
   ${contents of BV.md}

   Based on these definitions, analyze the following page and determine:
   - CT Score (0-100): How much does this page address category-wide education?
   - BV Score (0-100): How much does this page promote the specific brand?
   - Purchase Stage: Where does this page fall in the journey?
   ```
4. **Each page is mapped** to a purchase stage based on its CT/BV balance

---

### What Phase 1 Delivered
- Manual page URL input (up to 5 URLs per entity)
- Generic/hardcoded CT/BV scoring criteria
- Coverage matrix showing strength per stage
- Competitive insights: opportunities, threats, strengths

### What Phase 2 Changes

#### Change 1: User-Defined CT/BV Context

**Before (Phase 1):**
- CT/BV definitions hardcoded in server.js
- Same scoring logic for all users/industries

**After (Phase 2):**
- User writes their CT in `Workflow/CT.md`
- User writes their BV in `Workflow/BV.md`
- System reads these files and uses them for contextual scoring
- Scoring becomes specific to user's category and brand

---

#### Change 2: Website-Level Input (Site Crawling)

**Before (Phase 1):**
```
User enters: URL1, URL2, URL3, URL4, URL5
```

**After (Phase 2):**
```
User enters: https://mycompany.com
User enters: https://competitor.com
System crawls and discovers pages automatically
```

**Crawling Strategy:**
1. Try to fetch sitemap.xml first (fastest)
2. Fall back to homepage link extraction
3. Crawl up to N pages (configurable, default: 15)
4. Skip utility pages (/login, /cart, /terms, etc.)
5. Focus on content pages (/blog/, /resources/, /products/, etc.)

**Page Discovery Rules:**
- Same domain only
- Skip: `/login`, `/signup`, `/cart`, `/checkout`, `/terms`, `/privacy`, `/contact`, `/404`
- Prioritize: `/blog/`, `/resources/`, `/products/`, `/guides/`, `/learn/`, `/solutions/`
- Max depth: 2-3 levels
- Max pages per site: 20

---

### New API Design

#### Endpoint: POST /analyze-sites

**Request:**
```json
{
  "your_site": "https://mycompany.com",
  "competitor_sites": [
    { "name": "Competitor A", "url": "https://competitor-a.com" }
  ],
  "crawl_options": {
    "max_pages": 15
  }
}
```

**Response:**
```json
{
  "your_results": {
    "site_url": "https://mycompany.com",
    "pages_analyzed": 12,
    "pages": [
      {
        "url": "https://mycompany.com/blog/guide",
        "title": "Complete Guide to...",
        "ct_score": 78,
        "bv_score": 22,
        "stage": "Trigger",
        "reasoning": "High educational content about category problems..."
      }
    ]
  },
  "competitor_results": [...],
  "coverage_matrix": {...},
  "insights": {...}
}
```

#### Endpoint: GET /definitions

Returns current CT.md and BV.md contents so UI can show what context is being used.

---

### UI Changes

#### New Input Form
```
+--------------------------------------------------+
|  Your Website URL                                |
|  [https://mycompany.com                      ]   |
+--------------------------------------------------+
|  Competitor                                      |
|  Name: [Competitor A    ]                        |
|  URL:  [https://competitor-a.com             ]   |
|  [+ Add Competitor]                              |
+--------------------------------------------------+
|  [Analyze Sites]                                 |
+--------------------------------------------------+

CT/BV Context:
[Shows preview of CT.md and BV.md contents]
```

#### Results Display
- Coverage matrix showing each page's purchase stage
- Visual map of Trigger -> Consider -> Search/Choose -> Buy
- Gaps identified where stages have no coverage

---

### File Structure

```
SEO Analyzer/
├── Workflow/
│   ├── CT.md              <- USER FILLS THIS: Category Truth
│   ├── BV.md              <- USER FILLS THIS: Brand Value
│   ├── SEOAnalyzer-Phase2.md
│   └── ...
├── server.js              <- Add crawling + dynamic prompts
├── public/
│   ├── index.html         <- New site-level input form
│   ├── script.js          <- Crawl progress UI
│   └── style.css
└── ...
```

---

### Implementation Order

1. **Backend: File reading** - Load CT.md and BV.md contents
2. **Backend: Dynamic prompt** - Inject CT/BV context into Claude prompt
3. **Backend: Site crawler** - Sitemap parsing + link extraction
4. **Backend: `/analyze-sites` endpoint** - New endpoint for site-level analysis
5. **Frontend: New input form** - Website URL inputs
6. **Frontend: Show CT/BV context** - Display what definitions are being used
7. **Frontend: Crawl progress** - Show pages discovered and analyzed

---

### Success Criteria

- [ ] System reads CT.md and BV.md before analysis
- [ ] Claude prompt includes user's CT/BV context
- [ ] User enters website URLs (not individual pages)
- [ ] System crawls and discovers pages automatically
- [ ] Each page is mapped to a purchase stage
- [ ] Comparison matrix shows coverage across stages
- [ ] Gaps in purchase journey are identified

---

### Phase 3 Preview

Phase 3 will add:
- Content Brief Generator for missing stages
- Briefs based on user's CT/BV context
- Actionable recommendations to fill gaps
