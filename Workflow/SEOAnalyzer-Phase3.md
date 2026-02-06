# SEO Analyzer - Phase 3 Implementation: Competitive Content Intelligence

## Overview

Phase 3 transforms the SEO Analyzer into a **Competitive Content Intelligence** tool using an honest 3-step pipeline. This replaces the original 4-step design based on structural flaws identified in [ChallengingLogic.md](ChallengingLogic.md) and corrected in [SEOAnalyzer-Phase3-Revised.md](SEOAnalyzer-Phase3-Revised.md).

Key changes from original:
- 4-step pipeline collapsed to 3 (eliminated redundant re-crawling)
- "Keyword Generation" replaced with "Theme & Gap Mapping" (no circular logic)
- "Competitive SEO Intelligence" renamed to "Competitive Content Intelligence" (no SEO data = no SEO claims)
- Fabricated numeric metrics replaced with qualitative labels (High/Med/Low)
- Sequential page fetches replaced with parallel fetches
- CT/BV scoring moved into Step 1 (single pass, no re-crawl)

---

## Architecture: 3-Step Pipeline

```
START ANALYSIS
     |
+----------------------------------------------------+
|  STEP 1: CRAWL + BRAND PROFILE + CT/BV SCORING     |
|  (Merges old Steps 1 and 3)                         |
|                                                      |
|  For each site (yours + competitors):                |
|    1. Crawl site (sitemap or link discovery)         |
|    2. Fetch all page content (parallel)              |
|    3. Extract brand profile (1 Claude call/site)     |
|    4. Score CT/BV per page (batched, 4 concurrent)   |
|    5. Map each page to purchase stage                |
|                                                      |
|  Output: brand-profiles.json + content-analysis.json |
|  Cost: ~$1.70-3.00                                   |
+----------------------------------------------------+
     |
+----------------------------------------------------+
|  STEP 2: THEME & GAP MAPPING                        |
|  (Renamed from "Keyword Generation")                 |
|                                                      |
|  Input: Brand profiles + CT/BV scores from Step 1    |
|  Process:                                            |
|    1. Identify themes each brand covers per stage    |
|    2. Find themes competitors cover that you don't   |
|    3. Find stages where you're weak but they're not  |
|    4. Label priority: High / Medium / Low            |
|                                                      |
|  Output: theme-gaps.json                             |
|  Cost: ~$0.10                                        |
+----------------------------------------------------+
     |
+----------------------------------------------------+
|  STEP 3: INSIGHTS + CONTENT BRIEFS                   |
|  (Was Step 4, stripped of fake metrics)               |
|                                                      |
|  Input: All data from Steps 1-2                      |
|  Process:                                            |
|    1. Generate stage coverage comparison             |
|    2. Surface actionable gaps                        |
|    3. Create content briefs (honest framing)         |
|                                                      |
|  Output: insights.json + content-briefs.json/.md     |
|  Cost: ~$0.50                                        |
+----------------------------------------------------+
     |
END: DELIVER RESULTS

Total estimated cost: ~$2.30-3.60 per analysis
```

---

## What Changed and Why

| Original (Phase 3) | Revised | Flaw Addressed |
|---------------------|---------|----------------|
| 4-step pipeline | 3-step pipeline | Redundant Step 3 re-crawl |
| "Keyword Generation" | "Theme & Gap Mapping" | Circular logic |
| "Competitive SEO Intelligence Platform" | "Competitive Content Intelligence" | Overpromising |
| `relevance_score`, `opportunity_score`, `target_word_count` | Qualitative labels (High/Med/Low) | Fabricated metrics |
| 25KB truncated batch for brand extraction | Two-pass: truncated for brand, full 8K for CT/BV | Context bottleneck |
| Sequential fetches and Claude calls | Parallel page fetches + batched Claude calls | Execution time |
| Step 1 costs $2-4, Step 3 costs $1-2 | Combined step costs $1.70-3.00 | Cost misattribution |

---

## Files to Modify

| File | Changes |
|------|---------|
| `server.js` | Merge Steps 1+3, parallelize fetches, add CT/BV scoring in Step 1, create Step 2 (theme mapping), create Step 3 (insights/briefs), update status to 3 steps, wire full pipeline |
| `public/index.html` | Rename tab/heading, change progress from 4 to 3 steps, add results sections for theme gaps and content briefs |
| `public/script.js` | Update `updateIntelProgress()` for 3 steps, add theme gap rendering, add content brief rendering, update polling and results |
| `public/style.css` | Add priority badge styles (High/Med/Low), theme gap card styles, content brief card styles |

---

## Implementation Details

### server.js

#### 1. Update `createAnalysisStatus()` (line 989)

Replace 4 steps with 3:

```javascript
function createAnalysisStatus(analysisId, config) {
  return {
    analysis_id: analysisId,
    status: 'in_progress',
    config,
    steps: {
      '1': { name: 'Crawl + Profile + Scoring', status: 'pending', progress: 0 },
      '2': { name: 'Theme & Gap Mapping', status: 'pending', progress: 0 },
      '3': { name: 'Insights & Briefs', status: 'pending', progress: 0 }
    },
    created_at: new Date().toISOString()
  };
}
```

#### 2. Restructure `runStep1()` (lines 1053-1151)

**a) Load CT/BV definitions at start:**
```javascript
async function runStep1(analysisId, config) {
  const status = runningAnalyses.get(analysisId);
  status.steps['1'].status = 'in_progress';
  // ...

  // NEW: Load definitions for CT/BV scoring
  const { ctContent, bvContent } = await loadDefinitions();
```

**b) Parallelize page fetching (replace lines 1100-1103):**

BEFORE (sequential):
```javascript
const pagesContent = [];
for (const pageUrl of crawlResult.pages) {
  const content = await fetchPageContent(pageUrl);
  pagesContent.push({ ...content, url: pageUrl });
}
```

AFTER (parallel):
```javascript
const pagesContent = await Promise.all(
  crawlResult.pages.map(async (pageUrl) => {
    const content = await fetchPageContent(pageUrl);
    return { ...content, url: pageUrl };
  })
);
```

**c) Add CT/BV scoring after brand extraction:**

After `extractBrandProfile()`, process pages in batches of 4:
```javascript
const BATCH_SIZE = 4;
const pageScores = [];

for (let i = 0; i < pagesContent.length; i += BATCH_SIZE) {
  const batch = pagesContent.slice(i, i + BATCH_SIZE).filter(p => p.success);
  const batchResults = await Promise.all(
    batch.map(page => analyzeWithContext(page, ctContent, bvContent)
      .then(analysis => ({
        url: page.url,
        title: page.title,
        ct_score: analysis.ct_score,
        bv_score: analysis.bv_score,
        stage: analysis.stage,
        ct_reasoning: analysis.ct_reasoning,
        aligned: analysis.aligned,
        success: true
      }))
      .catch(err => ({ url: page.url, error: err.message, success: false }))
    )
  );
  pageScores.push(...batchResults);
}
```

**d) Calculate stage coverage per domain:**
```javascript
const stages = ['Trigger', 'Consider', 'Search/Choose', 'Buy'];
const stageCoverage = {};
stages.forEach(stage => {
  const stagePages = pageScores.filter(p => p.success && p.stage === stage);
  stageCoverage[stage] = {
    count: stagePages.length,
    strength: stagePages.length === 0 ? 'missing' :
      getStrengthLevel(Math.round(
        stagePages.reduce((sum, p) => sum + p.ct_score, 0) / stagePages.length
      )),
    avg_ct: stagePages.length === 0 ? 0 :
      Math.round(stagePages.reduce((sum, p) => sum + p.ct_score, 0) / stagePages.length)
  };
});
```

**e) Save content-analysis.json alongside brand-profiles.json:**
```javascript
await saveAnalysisFile(analysisId, 'content-analysis.json', {
  analysis_id: analysisId,
  brand_content: brandContent,  // { domain: { pages: [...], stage_coverage: {...} } }
  created_at: new Date().toISOString()
});
```

#### 3. Create `runStep2(analysisId)` - Theme & Gap Mapping

Single Claude call using this prompt structure:

```
You are a content strategist. I have the following brand profiles and their content analysis:

[Brand profiles from Step 1]
[Stage coverage per brand from Step 1]

Identify:
1. Key themes each brand covers, grouped by purchase stage
2. Themes that competitors cover but the user's brand does NOT
3. Purchase stages where the user is weak but competitors are strong

For each gap, assign a priority:
- High: 2+ competitors cover this theme/stage, user has nothing
- Medium: 1 competitor covers it, or user has weak coverage
- Low: Minor gap, nice to have

DO NOT generate:
- Search volume estimates
- Relevance scores
- Keyword difficulty
- Any numeric metric you cannot verify from the content
```

**Output: theme-gaps.json**
```json
{
  "analysis_id": "analysis-2025-02-05-143022",
  "themes_by_stage": {
    "Trigger": {
      "yourcompany.com": ["remote work challenges", "team productivity"],
      "competitor1.com": ["project delays", "resource management"]
    },
    "Consider": {},
    "Search/Choose": {},
    "Buy": {}
  },
  "gaps": [
    {
      "theme": "resource management for growing teams",
      "stage": "Consider",
      "priority": "High",
      "reason": "Competitor A and B both have Consider-stage content on this. You have none.",
      "competitors_covering": ["competitor1.com", "competitor2.com"]
    }
  ],
  "stage_gaps": [
    {
      "stage": "Search/Choose",
      "your_strength": "missing",
      "strongest_competitor": "competitor2.com",
      "competitor_strength": "strong",
      "priority": "High"
    }
  ]
}
```

#### 4. Create `runStep3(analysisId)` - Insights & Content Briefs

Loads all prior outputs, generates honest briefs.

**What stays in content briefs:**
- `target_theme` (from Step 2 gap analysis)
- `target_stage` (from CT/BV framework)
- `consumer_question` (derived from stage)
- `recommended_ct_bv` (from framework)
- `content_angle` (from competitive gap)
- `differentiator` (from brand profiles)
- `competitor_coverage` (what they cover, what they miss)
- `suggested_sections` (structural guidance)
- `priority` (High / Medium / Low from Step 2)

**Removed intentionally (no data to support):**
- `target_word_count`
- `opportunity_score`
- `seo_recommendations`
- `meta_description` suggestion
- `title_structure` suggestion

**Output: content-briefs.json**
```json
{
  "analysis_id": "analysis-2025-02-05-143022",
  "briefs": [
    {
      "priority": "High",
      "target_theme": "resource management for growing teams",
      "target_stage": "Consider",
      "consumer_question": "How do I choose the right approach to managing my growing team's workload?",
      "recommended_ct_bv": { "ct": 65, "bv": 35 },
      "content_angle": "Focus on scaling challenges that mid-size teams face",
      "differentiator": "Your AI scheduling feature is unique here - competitors focus on manual allocation",
      "competitor_coverage": {
        "what_they_cover": ["Feature lists", "Generic team management advice"],
        "what_they_miss": ["Scaling-specific challenges", "AI-assisted approaches"]
      },
      "suggested_sections": [
        "Why growing teams need different resource management",
        "Common mistakes when scaling from 10 to 50 people",
        "How to evaluate resource management approaches",
        "What AI-powered scheduling changes about this"
      ]
    }
  ]
}
```

**Output: content-briefs.md (human-readable)**
```markdown
# Content Strategy Recommendations
Generated: 2025-02-05 | Analysis ID: analysis-2025-02-05-143022

---

## Brief 1: Resource Management for Growing Teams
**Priority:** High
**Target Stage:** Consider (CT 65 / BV 35)
**Consumer Question:** How do I choose the right approach to managing my growing team's workload?

### Why This Matters
Competitor A and B both have Consider-stage content on resource management. You have none.

### Content Angle
Focus on scaling challenges that mid-size teams face. Your AI scheduling feature is unique here.

### Competitor Gap
- **What they cover:** Feature lists, generic team management advice
- **What they miss:** Scaling-specific challenges, AI-assisted approaches

### Suggested Sections
1. Why growing teams need different resource management
2. Common mistakes when scaling from 10 to 50 people
3. How to evaluate resource management approaches
4. What AI-powered scheduling changes about this
```

#### 5. Wire Full Pipeline in `/api/phase3/start`

After `res.json()`, run all 3 steps sequentially:

```javascript
try {
  await runStep1(analysisId, config);
  await runStep2(analysisId);
  await runStep3(analysisId);

  status.status = 'complete';
  await saveAnalysisFile(analysisId, 'status.json', status);
  await updateAnalysisIndex(analysisId, {
    analysis_id: analysisId,
    status: 'complete',
    updated_at: new Date().toISOString()
  });
} catch (error) {
  status.status = 'failed';
  status.error = error.message;
  await saveAnalysisFile(analysisId, 'status.json', status);
}
```

#### 6. Update Results Endpoint

Replace `keywords` with `theme_gaps` in `/api/phase3/results/:analysisId`:
```javascript
try { results.theme_gaps = await loadAnalysisFile(analysisId, 'theme-gaps.json'); } catch {}
```

Add markdown briefs loading:
```javascript
try {
  const mdPath = path.join(DATA_DIR, analysisId, 'content-briefs.md');
  results.content_briefs_md = await fs.readFile(mdPath, 'utf-8');
} catch {}
```

#### 7. Add Briefs Download Endpoint

```javascript
app.get('/api/phase3/briefs/:analysisId', async (req, res) => {
  const filePath = path.join(DATA_DIR, req.params.analysisId, 'content-briefs.md');
  res.setHeader('Content-Type', 'text/markdown');
  res.setHeader('Content-Disposition', `attachment; filename="content-briefs-${req.params.analysisId}.md"`);
  const content = await fs.readFile(filePath, 'utf-8');
  res.send(content);
});
```

---

### public/index.html

#### 1. Rename Tab
```
BEFORE: Intelligence (Phase 3)
AFTER:  Content Intelligence
```

#### 2. Rename Heading and Help Text
```
BEFORE: "Competitive SEO Intelligence"
AFTER:  "Competitive Content Intelligence"

BEFORE: "Build brand intelligence profiles, generate keywords, and discover content gaps"
AFTER:  "Build brand profiles, map content themes, and discover competitive gaps"
```

#### 3. Progress Display (3 steps)
```html
<div class="intel-steps">
  <div class="intel-step" id="intel-step-1">
    <span class="step-icon">&#9675;</span>
    <span class="step-name">Step 1: Crawl + Profile + CT/BV Scoring</span>
    <span class="step-status" id="intel-step-1-status">Pending</span>
  </div>
  <div class="intel-step" id="intel-step-2">
    <span class="step-icon">&#9675;</span>
    <span class="step-name">Step 2: Theme & Gap Mapping</span>
    <span class="step-status" id="intel-step-2-status">Pending</span>
  </div>
  <div class="intel-step" id="intel-step-3">
    <span class="step-icon">&#9675;</span>
    <span class="step-name">Step 3: Insights & Content Briefs</span>
    <span class="step-status" id="intel-step-3-status">Pending</span>
  </div>
</div>
```

#### 4. Results Sections (new)
After brand profiles, add:
- Stage Coverage Comparison (matrix)
- Content Gaps (theme gaps with priority badges)
- Stage Gaps (stage-level weakness indicators)
- Content Briefs (with View/Download/Export buttons)

---

### public/script.js

#### 1. `updateIntelProgress()` - Loop 3 steps not 4
#### 2. `pollIntelStatus()` - Check `status === 'complete'` not `step1_complete`
#### 3. `renderThemeGaps(gaps)` - Gap cards with priority badges
#### 4. `renderStageGaps(stageGaps)` - Stage comparison display
#### 5. `renderContentBriefs(briefs)` - Brief cards
#### 6. `showIntelResults()` - Render all new sections
#### 7. `downloadBriefsMd()` - Download handler for markdown export

---

### public/style.css

#### Priority Badges
```css
.priority-badge { padding: 0.25rem 0.6rem; border-radius: 4px; font-size: 0.75rem; font-weight: 700; text-transform: uppercase; }
.priority-high { background: #fee2e2; color: #991b1b; }
.priority-medium { background: #fff7ed; color: #9a3412; }
.priority-low { background: #eff6ff; color: #1e40af; }
```

#### Theme Gap Cards, Content Brief Cards, Stage Coverage in Intel Results

---

## Existing Functions Reused

| Function | Location | Used For |
|----------|----------|----------|
| `loadDefinitions()` | server.js:32 | Load CT/BV markdown files |
| `analyzeWithContext()` | server.js:388 | CT/BV scoring per page |
| `crawlSite()` | server.js:192 | Crawl sites (unchanged) |
| `fetchPageContent()` | server.js:274 | Fetch page content |
| `extractBrandProfile()` | server.js:1008 | Brand profile extraction |
| `saveAnalysisFile()` | server.js:956 | Save JSON to data dir |
| `loadAnalysisFile()` | server.js:961 | Load JSON from data dir |
| `getStrengthLevel()` | server.js:477 | Strength level from score |
| `renderCoverageMatrix()` | script.js:436 | Coverage matrix display pattern |

---

## Output File Structure

```
/data/analysis-{id}/
  config.json            (unchanged)
  status.json            (updated: 3 steps)
  brand-profiles.json    (unchanged format)
  content-analysis.json  (NEW: CT/BV scores per page, produced in Step 1)
  theme-gaps.json        (NEW: replaces keywords.json)
  insights.json          (revised: honest metrics only)
  content-briefs.json    (revised: no fake metrics)
  content-briefs.md      (NEW: human-readable export)
```

---

## API Status Object

```json
{
  "analysis_id": "analysis-2025-02-05-143022",
  "status": "in_progress",
  "steps": {
    "1": { "name": "Crawl + Profile + Scoring", "status": "complete", "progress": 100 },
    "2": { "name": "Theme & Gap Mapping", "status": "in_progress", "progress": 50 },
    "3": { "name": "Insights & Briefs", "status": "pending", "progress": 0 }
  }
}
```

---

## Performance Estimates

| Action | Before | After |
|--------|--------|-------|
| Crawl 6 sites | ~30s | ~30s (sequential per site) |
| Fetch 90 pages | ~180s (sequential) | ~20s (parallel per site) |
| Brand extraction (6 calls) | ~18s | ~18s (unchanged) |
| CT/BV scoring (90 pages) | ~270s (separate step, sequential) | ~70s (batched in Step 1) |
| Theme mapping | ~3s | ~3s (1 Claude call) |
| Insights + briefs | ~9s | ~9s (2-3 Claude calls) |
| **Total** | **~510s (~8.5 min)** | **~150s (~2.5 min)** |

---

## Cost Estimates

| Step | Claude API Calls | Cost |
|------|------------------|------|
| Step 1: Crawl + Profile + CT/BV | 6 brand profiles + 60-90 page scores | ~$1.70-3.00 |
| Step 2: Theme & Gap Mapping | 1 comprehensive prompt | ~$0.10 |
| Step 3: Insights & Briefs | 2-3 prompts | ~$0.50 |
| **Total** | | **~$2.30-3.60** |

Savings vs. original: ~$0.70-3.40 per analysis.

---

## Implementation Order

1. **Backend: `createAnalysisStatus()`** - Update to 3 steps
2. **Backend: `runStep1()`** - Add `loadDefinitions()`, parallelize fetches, add CT/BV scoring batches, save `content-analysis.json`
3. **Backend: `runStep2()`** - New function for theme & gap mapping via Claude
4. **Backend: `runStep3()`** - New function for insights & content briefs
5. **Backend: Pipeline** - Wire `runStep1` -> `runStep2` -> `runStep3` in `/api/phase3/start`
6. **Backend: Endpoints** - Update results endpoint, add briefs download endpoint
7. **Frontend: `index.html`** - Rename tab/headings, 3-step progress, new results sections
8. **Frontend: `script.js`** - Update polling, add rendering functions, download handler
9. **Frontend: `style.css`** - Priority badges, gap cards, brief cards
10. **Test** - Full pipeline end-to-end

---

## Success Criteria

- [ ] Single crawl pass per site (no redundant re-crawling)
- [ ] CT/BV scores produced in Step 1 (not a separate step)
- [ ] Page fetches run in parallel (not sequential)
- [ ] Claude calls batched (4 concurrent, not 1 at a time)
- [ ] No `relevance_score` or `opportunity_score` anywhere in output
- [ ] No `target_word_count` in content briefs
- [ ] Theme gaps labeled High/Medium/Low (not numeric)
- [ ] Content briefs framed as "Content Strategy" not "SEO"
- [ ] UI says "Content Intelligence" not "SEO Intelligence"
- [ ] Progress shows 3 steps not 4
- [ ] Full pipeline completes in under 4 minutes for 2 sites
- [ ] All JSON files persist in `/data/` and survive server restart
- [ ] Markdown export of briefs is human-readable

---

## What This Does NOT Do (Deferred to Phase 3.5)

| Feature | Why Deferred |
|---------|--------------|
| Search volume data | No free SERP API identified yet |
| Keyword difficulty scores | Requires SERP data |
| Ranking position tracking | Requires SERP data |
| `opportunity_score` (numeric) | Meaningless without search volume |
| `target_word_count` | Meaningless without SERP content analysis |
| "SEO Intelligence" branding | Earned only when SERP data is added |

When SERP data becomes available, these metrics become legitimate and can be added back with real numbers behind them.

---

## Verification

1. Start server: `node server.js`
2. Open browser to `http://localhost:3000`
3. Switch to "Content Intelligence" tab
4. Enter a site URL + 1 competitor
5. Verify progress shows 3 steps (not 4)
6. Verify all 3 steps complete without error
7. Check brand profiles displayed correctly
8. Check stage coverage matrix shown
9. Check theme gaps with High/Med/Low badges
10. Check content briefs rendered
11. Test markdown download
12. Verify all JSON files created in `data/` directory
13. Confirm no fabricated metrics in any output
