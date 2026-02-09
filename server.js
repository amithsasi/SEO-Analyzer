import express from 'express';
import cors from 'cors';
import * as cheerio from 'cheerio';
import Anthropic from '@anthropic-ai/sdk';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs/promises';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Initialize Claude
const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

// ============================================
// PHASE 2: CT/BV Definition Loading
// ============================================

// Load CT and BV definitions from markdown files
async function loadDefinitions() {
  const ctPath = path.join(__dirname, 'Workflow', 'CT.md');
  const bvPath = path.join(__dirname, 'Workflow', 'BV.md');

  let ctContent = '';
  let bvContent = '';

  try {
    ctContent = await fs.readFile(ctPath, 'utf-8');
  } catch (error) {
    console.warn('CT.md not found or empty, using default definitions');
  }

  try {
    bvContent = await fs.readFile(bvPath, 'utf-8');
  } catch (error) {
    console.warn('BV.md not found or empty, using default definitions');
  }

  return { ctContent, bvContent };
}

// ============================================
// PHASE 2: Site Crawler
// ============================================

// Paths to skip during crawling
const SKIP_PATTERNS = [
  '/login', '/signin', '/signup', '/register',
  '/cart', '/checkout', '/account', '/my-account',
  '/terms', '/privacy', '/cookie', '/legal',
  '/contact', '/support', '/help',
  '/404', '/500', '/error',
  '/search', '/tag/', '/author/',
  '/wp-admin', '/admin',
  '.pdf', '.jpg', '.png', '.gif', '.svg', '.css', '.js'
];

// Paths to prioritize during crawling
const PRIORITY_PATTERNS = [
  '/blog/', '/resources/', '/learn/',
  '/products/', '/solutions/', '/services/',
  '/guides/', '/articles/', '/insights/',
  '/features/', '/pricing/', '/about/'
];

// Check if URL should be skipped
function shouldSkipUrl(url) {
  const urlLower = url.toLowerCase();
  return SKIP_PATTERNS.some(pattern => urlLower.includes(pattern));
}

// Check if URL is a priority content page
function isPriorityUrl(url) {
  const urlLower = url.toLowerCase();
  return PRIORITY_PATTERNS.some(pattern => urlLower.includes(pattern));
}

// Extract base domain from URL
function getBaseDomain(url) {
  try {
    const parsed = new URL(url);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return null;
  }
}

// Normalize URL (remove trailing slash, fragments, etc.)
function normalizeUrl(url) {
  try {
    const parsed = new URL(url);
    // Remove fragment and trailing slash
    let normalized = `${parsed.protocol}//${parsed.host}${parsed.pathname}`;
    if (normalized.endsWith('/') && normalized.length > 1) {
      normalized = normalized.slice(0, -1);
    }
    return normalized;
  } catch {
    return url;
  }
}

// Try to fetch and parse sitemap.xml
async function fetchSitemap(baseUrl) {
  const sitemapUrls = [
    `${baseUrl}/sitemap.xml`,
    `${baseUrl}/sitemap_index.xml`,
    `${baseUrl}/sitemap-index.xml`
  ];

  for (const sitemapUrl of sitemapUrls) {
    try {
      const response = await fetch(sitemapUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });

      if (!response.ok) continue;

      const xml = await response.text();
      const $ = cheerio.load(xml, { xmlMode: true });

      // Extract URLs from sitemap
      const urls = [];
      $('url loc').each((_, el) => {
        urls.push($(el).text());
      });

      // Also check for nested sitemaps
      $('sitemap loc').each((_, el) => {
        // Could recursively fetch nested sitemaps, but keep simple for now
      });

      if (urls.length > 0) {
        console.log(`Found ${urls.length} URLs in sitemap for ${baseUrl}`);
        return urls;
      }
    } catch (error) {
      // Continue to next sitemap URL
    }
  }

  return null;
}

// Extract internal links from a page
function extractInternalLinks(html, baseUrl) {
  const $ = cheerio.load(html);
  const baseDomain = getBaseDomain(baseUrl);
  const links = new Set();

  $('a[href]').each((_, el) => {
    let href = $(el).attr('href');
    if (!href) return;

    // Skip javascript, mailto, tel links
    if (href.startsWith('javascript:') || href.startsWith('mailto:') || href.startsWith('tel:')) {
      return;
    }

    // Convert relative URLs to absolute
    try {
      const absoluteUrl = new URL(href, baseUrl).href;
      const normalizedUrl = normalizeUrl(absoluteUrl);

      // Only include same-domain URLs
      if (normalizedUrl.startsWith(baseDomain) && !shouldSkipUrl(normalizedUrl)) {
        links.add(normalizedUrl);
      }
    } catch {
      // Invalid URL, skip
    }
  });

  return Array.from(links);
}

// Crawl a website and discover pages
async function crawlSite(baseUrl, maxPages = 15) {
  const baseDomain = getBaseDomain(baseUrl);
  if (!baseDomain) {
    return { error: 'Invalid URL', pages: [] };
  }

  console.log(`Crawling ${baseUrl} (max ${maxPages} pages)...`);

  // First try sitemap
  const sitemapUrls = await fetchSitemap(baseDomain);

  if (sitemapUrls && sitemapUrls.length > 0) {
    // Filter and prioritize sitemap URLs
    const filtered = sitemapUrls
      .map(normalizeUrl)
      .filter(url => !shouldSkipUrl(url));

    // Sort by priority
    const prioritized = filtered.sort((a, b) => {
      const aPriority = isPriorityUrl(a) ? 0 : 1;
      const bPriority = isPriorityUrl(b) ? 0 : 1;
      return aPriority - bPriority;
    });

    const pages = prioritized.slice(0, maxPages);
    console.log(`Selected ${pages.length} pages from sitemap`);
    return { pages, source: 'sitemap' };
  }

  // Fall back to crawling
  console.log('No sitemap found, crawling links...');
  const visited = new Set();
  const queue = [normalizeUrl(baseUrl)];
  const discoveredPages = [];

  while (queue.length > 0 && discoveredPages.length < maxPages) {
    const url = queue.shift();
    if (visited.has(url)) continue;
    visited.add(url);

    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });

      if (!response.ok) continue;

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('text/html')) continue;

      const html = await response.text();

      // Add this page to discovered
      discoveredPages.push(url);

      // Extract links for further crawling
      const links = extractInternalLinks(html, url);

      // Prioritize content pages
      const sortedLinks = links.sort((a, b) => {
        const aPriority = isPriorityUrl(a) ? 0 : 1;
        const bPriority = isPriorityUrl(b) ? 0 : 1;
        return aPriority - bPriority;
      });

      for (const link of sortedLinks) {
        if (!visited.has(link) && !queue.includes(link)) {
          queue.push(link);
        }
      }
    } catch (error) {
      console.log(`Failed to crawl ${url}: ${error.message}`);
    }
  }

  console.log(`Discovered ${discoveredPages.length} pages via crawling`);
  return { pages: discoveredPages, source: 'crawl' };
}

// Fetch and extract text from a URL
async function fetchPageContent(url) {
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
      }
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    // Remove unwanted elements
    $('script, style, nav, header, footer, aside, iframe, noscript').remove();

    // Extract main content
    const title = $('title').text().trim();
    const metaDescription = $('meta[name="description"]').attr('content') || '';
    const h1 = $('h1').first().text().trim();
    const bodyText = $('body').text().replace(/\s+/g, ' ').trim();

    // Limit content length for API
    const content = bodyText.substring(0, 8000);

    return {
      success: true,
      title,
      metaDescription,
      h1,
      content
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

// Analyze content with Claude for CT/BV scoring (Phase 1 - generic definitions)
async function analyzeWithClaude(pageData) {
  const prompt = `You are an SEO content analyzer. Analyze the following webpage content and provide a CT (Category Truth) score.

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
}`;

  try {
    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1024,
      messages: [
        { role: 'user', content: prompt }
      ]
    });

    const response = message.content[0].text;

    // Extract JSON from response
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const result = JSON.parse(jsonMatch[0]);
      // Calculate BV as complement of CT (CT + BV = 100)
      result.bv_score = 100 - result.ct_score;
      result.bv_reasoning = `BV = 100 - CT (${result.ct_score}) = ${result.bv_score}`;
      return result;
    }
    throw new Error('Invalid response format from Claude');
  } catch (error) {
    throw new Error(`Claude analysis failed: ${error.message}`);
  }
}

// ============================================
// PHASE 2: Analyze with custom CT/BV context
// ============================================

async function analyzeWithContext(pageData, ctContent, bvContent) {
  // Build dynamic prompt with user's CT/BV definitions
  const hasCustomCT = ctContent && ctContent.trim().length > 50;
  const hasCustomBV = bvContent && bvContent.trim().length > 50;

  let contextSection = '';

  if (hasCustomCT || hasCustomBV) {
    contextSection = `
**USER-DEFINED CONTEXT:**

${hasCustomCT ? `=== CATEGORY TRUTH (CT) DEFINITION ===
${ctContent}
` : ''}

${hasCustomBV ? `=== BRAND VALUE (BV) DEFINITION ===
${bvContent}
` : ''}

Use the above definitions to understand what Category Truth and Brand Value mean for THIS specific brand and industry.
`;
  }

  const prompt = `You are an SEO content analyzer. Your task is to determine where a webpage falls in the purchase journey by analyzing its CT (Category Truth) vs BV (Brand Value) balance.

${contextSection}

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
}`;

  try {
    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1024,
      messages: [
        { role: 'user', content: prompt }
      ]
    });

    const response = message.content[0].text;

    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const result = JSON.parse(jsonMatch[0]);
      result.bv_score = 100 - result.ct_score;
      result.bv_reasoning = `BV = 100 - CT (${result.ct_score}) = ${result.bv_score}`;
      return result;
    }
    throw new Error('Invalid response format from Claude');
  } catch (error) {
    throw new Error(`Claude analysis failed: ${error.message}`);
  }
}

// Helper function: Get strength level from score
function getStrengthLevel(score) {
  if (score >= 70) return 'strong';
  if (score >= 40) return 'moderate';
  if (score >= 1) return 'weak';
  return 'missing';
}

// Helper function: Calculate stage strength from results
function calculateStageStrength(results, stage) {
  const stagePages = results.filter(r => r.stage === stage && !r.error);
  if (stagePages.length === 0) return { strength: 'missing', score: 0 };
  const avgScore = Math.round(stagePages.reduce((sum, p) => sum + p.ct_score, 0) / stagePages.length);
  return { strength: getStrengthLevel(avgScore), score: avgScore };
}

// Helper function: Build coverage matrix for all entities
function buildCoverageMatrix(yourResults, competitorResults) {
  const stages = ['Trigger', 'Consider', 'Search/Choose', 'Buy'];
  const matrix = { you: {} };

  stages.forEach(stage => {
    matrix.you[stage] = calculateStageStrength(yourResults, stage);
  });

  competitorResults.forEach(competitor => {
    matrix[competitor.competitor_name] = {};
    stages.forEach(stage => {
      matrix[competitor.competitor_name][stage] = calculateStageStrength(competitor.pages, stage);
    });
  });

  return matrix;
}

// Helper function: Generate competitive insights
function generateInsights(matrix) {
  const stages = ['Trigger', 'Consider', 'Search/Choose', 'Buy'];
  const insights = { opportunities: [], threats: [], strengths: [] };

  stages.forEach(stage => {
    const yourData = matrix.you[stage];
    const competitors = Object.entries(matrix)
      .filter(([name]) => name !== 'you')
      .map(([name, stageData]) => ({ name, ...stageData[stage] }));

    // Skip if no competitors
    if (competitors.length === 0) return;

    // Opportunities: You have coverage but competitors are weak/missing
    if (yourData.strength !== 'missing' && competitors.every(c => c.strength === 'weak' || c.strength === 'missing')) {
      insights.opportunities.push(`${stage}: Competitors weak/missing - opportunity to dominate`);
    }

    // Opportunities: No one has strong coverage (market gap)
    const noOneStrong = yourData.strength !== 'strong' && competitors.every(c => c.strength !== 'strong');
    if (noOneStrong && yourData.strength !== 'missing') {
      insights.opportunities.push(`${stage}: No one has strong coverage - market gap`);
    }

    // Threats: Competitor strong and you weak/missing
    competitors.forEach(c => {
      if (c.strength === 'strong' && (yourData.strength === 'weak' || yourData.strength === 'missing')) {
        insights.threats.push(`${c.name} dominates ${stage} (score: ${c.score})`);
      }
      // Threat: Competitor 20+ points higher
      if (c.score - yourData.score >= 20) {
        insights.threats.push(`${c.name} is ${c.score - yourData.score} points ahead in ${stage}`);
      }
    });

    // Strengths: You have highest score
    const allScores = [yourData.score, ...competitors.map(c => c.score)];
    if (yourData.score > 0 && yourData.score >= Math.max(...allScores)) {
      insights.strengths.push(`You lead in ${stage} (score: ${yourData.score})`);
    }

    // Strengths: You strong, competitors moderate/weak
    if (yourData.strength === 'strong' && competitors.every(c => c.strength !== 'strong')) {
      insights.strengths.push(`You have strong coverage in ${stage} where competitors are weaker`);
    }
  });

  return insights;
}

// Helper function: Analyze a list of pages
async function analyzePagesList(pages) {
  const results = [];
  const stagesCovered = new Set();

  for (const page of pages) {
    const { url, label } = page;

    if (!url) {
      results.push({ url, label: label || url, error: 'URL is required' });
      continue;
    }

    const pageContent = await fetchPageContent(url);

    if (!pageContent.success) {
      results.push({ url, label: label || url, error: `Failed to fetch: ${pageContent.error}` });
      continue;
    }

    try {
      const analysis = await analyzeWithClaude(pageContent);
      stagesCovered.add(analysis.stage);

      results.push({
        url,
        label: label || pageContent.title || url,
        ct_score: analysis.ct_score,
        bv_score: analysis.bv_score,
        stage: analysis.stage,
        ct_reasoning: analysis.ct_reasoning,
        bv_reasoning: analysis.bv_reasoning,
        aligned: analysis.aligned
      });
    } catch (error) {
      results.push({ url, label: label || url, error: error.message });
    }
  }

  return results;
}

// Main analyze endpoint - supports both Phase 0 and Phase 1 formats
app.post('/analyze', async (req, res) => {
  // Detect Phase 1 format (has your_pages property)
  const isPhase1 = req.body.your_pages !== undefined;

  if (isPhase1) {
    // Phase 1: Competitor comparison mode
    const { your_pages, competitors = [] } = req.body;

    // Validation
    if (!your_pages || !Array.isArray(your_pages) || your_pages.length === 0) {
      return res.status(400).json({ error: 'your_pages is required and must be a non-empty array' });
    }
    if (your_pages.length > 5) {
      return res.status(400).json({ error: 'Maximum 5 URLs allowed for your pages' });
    }
    if (competitors.length > 2) {
      return res.status(400).json({ error: 'Maximum 2 competitors allowed' });
    }

    // Validate each competitor
    for (const comp of competitors) {
      if (!comp.name) {
        return res.status(400).json({ error: 'Each competitor must have a name' });
      }
      if (!comp.pages || !Array.isArray(comp.pages) || comp.pages.length === 0) {
        return res.status(400).json({ error: `${comp.name}: pages array is required` });
      }
      if (comp.pages.length > 5) {
        return res.status(400).json({ error: `${comp.name}: Maximum 5 URLs allowed` });
      }
    }

    // Analyze your pages
    const yourResults = await analyzePagesList(your_pages);

    // Analyze competitor pages
    const competitorResults = [];
    for (const comp of competitors) {
      const pages = await analyzePagesList(comp.pages);
      competitorResults.push({ competitor_name: comp.name, pages });
    }

    // Build coverage matrix
    const coverageMatrix = buildCoverageMatrix(yourResults, competitorResults);

    // Generate insights (only if there are competitors)
    const insights = competitors.length > 0 ? generateInsights(coverageMatrix) : { opportunities: [], threats: [], strengths: [] };

    // Build summary
    const stages = ['Trigger', 'Consider', 'Search/Choose', 'Buy'];
    const yourCoveredStages = stages.filter(s => coverageMatrix.you[s].strength !== 'missing');
    const yourMissingStages = stages.filter(s => coverageMatrix.you[s].strength === 'missing');

    // Determine stage leaders
    const stageLeaders = {};
    stages.forEach(stage => {
      let leader = 'You';
      let maxScore = coverageMatrix.you[stage].score;

      Object.entries(coverageMatrix).forEach(([name, stageData]) => {
        if (name !== 'you' && stageData[stage].score > maxScore) {
          maxScore = stageData[stage].score;
          leader = name;
        }
      });

      stageLeaders[stage] = leader;
    });

    return res.json({
      your_results: yourResults,
      competitor_results: competitorResults,
      coverage_matrix: coverageMatrix,
      insights,
      summary: {
        your_covered_stages: yourCoveredStages,
        your_missing_stages: yourMissingStages,
        stage_leaders: stageLeaders
      }
    });
  }

  // Phase 0: Simple analysis mode (backward compatible)
  const { pages } = req.body;

  if (!pages || !Array.isArray(pages) || pages.length === 0) {
    return res.status(400).json({ error: 'Please provide an array of pages with url and label' });
  }

  if (pages.length > 5) {
    return res.status(400).json({ error: 'Maximum 5 URLs allowed per request' });
  }

  // Use the helper function for analysis
  const results = await analyzePagesList(pages);

  // Calculate coverage summary
  const allStages = ['Trigger', 'Consider', 'Search/Choose', 'Buy'];
  const stagesCovered = new Set(results.filter(r => !r.error).map(r => r.stage));
  const coveredStages = allStages.filter(stage => stagesCovered.has(stage));
  const missingStages = allStages.filter(stage => !stagesCovered.has(stage));

  res.json({
    results,
    summary: {
      covered_stages: coveredStages,
      missing_stages: missingStages,
      coverage_percentage: Math.round((coveredStages.length / allStages.length) * 100)
    }
  });
});

// ============================================
// PHASE 2: Get CT/BV Definitions Endpoint
// ============================================

app.get('/definitions', async (req, res) => {
  try {
    const { ctContent, bvContent } = await loadDefinitions();
    res.json({
      ct: ctContent,
      bv: bvContent,
      ct_configured: ctContent && ctContent.trim().length > 50,
      bv_configured: bvContent && bvContent.trim().length > 50
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load definitions' });
  }
});

// ============================================
// PHASE 2: Analyze Sites Endpoint
// ============================================

app.post('/analyze-sites', async (req, res) => {
  const { your_site, competitor_sites = [], crawl_options = {} } = req.body;

  // Validation
  if (!your_site) {
    return res.status(400).json({ error: 'your_site URL is required' });
  }

  if (competitor_sites.length > 2) {
    return res.status(400).json({ error: 'Maximum 2 competitors allowed' });
  }

  for (const comp of competitor_sites) {
    if (!comp.name || !comp.url) {
      return res.status(400).json({ error: 'Each competitor must have a name and url' });
    }
  }

  const maxPages = Math.min(crawl_options.max_pages || 15, 20);

  try {
    // Load CT/BV definitions
    const { ctContent, bvContent } = await loadDefinitions();

    console.log('=== Starting Site Analysis ===');
    console.log(`Your site: ${your_site}`);
    console.log(`Competitors: ${competitor_sites.map(c => c.name).join(', ') || 'None'}`);
    console.log(`CT configured: ${ctContent.length > 50}`);
    console.log(`BV configured: ${bvContent.length > 50}`);

    // Crawl your site
    console.log('\n--- Crawling your site ---');
    const yourCrawlResult = await crawlSite(your_site, maxPages);

    if (yourCrawlResult.error) {
      return res.status(400).json({ error: `Failed to crawl your site: ${yourCrawlResult.error}` });
    }

    // Analyze your pages
    console.log(`\n--- Analyzing ${yourCrawlResult.pages.length} pages from your site ---`);
    const yourResults = [];

    for (const pageUrl of yourCrawlResult.pages) {
      console.log(`Analyzing: ${pageUrl}`);
      const pageContent = await fetchPageContent(pageUrl);

      if (!pageContent.success) {
        yourResults.push({
          url: pageUrl,
          label: pageUrl,
          error: `Failed to fetch: ${pageContent.error}`
        });
        continue;
      }

      try {
        const analysis = await analyzeWithContext(pageContent, ctContent, bvContent);
        yourResults.push({
          url: pageUrl,
          label: pageContent.title || pageUrl,
          ct_score: analysis.ct_score,
          bv_score: analysis.bv_score,
          stage: analysis.stage,
          ct_reasoning: analysis.ct_reasoning,
          bv_reasoning: analysis.bv_reasoning,
          aligned: analysis.aligned
        });
      } catch (error) {
        yourResults.push({
          url: pageUrl,
          label: pageContent.title || pageUrl,
          error: error.message
        });
      }
    }

    // Crawl and analyze competitor sites
    const competitorResults = [];

    for (const competitor of competitor_sites) {
      console.log(`\n--- Crawling competitor: ${competitor.name} ---`);
      const compCrawlResult = await crawlSite(competitor.url, maxPages);

      if (compCrawlResult.error) {
        competitorResults.push({
          competitor_name: competitor.name,
          error: compCrawlResult.error,
          pages: []
        });
        continue;
      }

      console.log(`--- Analyzing ${compCrawlResult.pages.length} pages from ${competitor.name} ---`);
      const compPages = [];

      for (const pageUrl of compCrawlResult.pages) {
        console.log(`Analyzing: ${pageUrl}`);
        const pageContent = await fetchPageContent(pageUrl);

        if (!pageContent.success) {
          compPages.push({
            url: pageUrl,
            label: pageUrl,
            error: `Failed to fetch: ${pageContent.error}`
          });
          continue;
        }

        try {
          const analysis = await analyzeWithContext(pageContent, ctContent, bvContent);
          compPages.push({
            url: pageUrl,
            label: pageContent.title || pageUrl,
            ct_score: analysis.ct_score,
            bv_score: analysis.bv_score,
            stage: analysis.stage,
            ct_reasoning: analysis.ct_reasoning,
            bv_reasoning: analysis.bv_reasoning,
            aligned: analysis.aligned
          });
        } catch (error) {
          compPages.push({
            url: pageUrl,
            label: pageContent.title || pageUrl,
            error: error.message
          });
        }
      }

      competitorResults.push({
        competitor_name: competitor.name,
        pages_discovered: compCrawlResult.pages.length,
        crawl_source: compCrawlResult.source,
        pages: compPages
      });
    }

    // Build coverage matrix
    const coverageMatrix = buildCoverageMatrix(yourResults, competitorResults);

    // Generate insights
    const insights = competitor_sites.length > 0
      ? generateInsights(coverageMatrix)
      : { opportunities: [], threats: [], strengths: [] };

    // Build summary
    const stages = ['Trigger', 'Consider', 'Search/Choose', 'Buy'];
    const yourCoveredStages = stages.filter(s => coverageMatrix.you[s].strength !== 'missing');
    const yourMissingStages = stages.filter(s => coverageMatrix.you[s].strength === 'missing');

    // Determine stage leaders
    const stageLeaders = {};
    stages.forEach(stage => {
      let leader = 'You';
      let maxScore = coverageMatrix.you[stage].score;

      Object.entries(coverageMatrix).forEach(([name, stageData]) => {
        if (name !== 'you' && stageData[stage].score > maxScore) {
          maxScore = stageData[stage].score;
          leader = name;
        }
      });

      stageLeaders[stage] = leader;
    });

    console.log('\n=== Analysis Complete ===');

    res.json({
      your_results: {
        site_url: your_site,
        pages_discovered: yourCrawlResult.pages.length,
        crawl_source: yourCrawlResult.source,
        pages: yourResults
      },
      competitor_results: competitorResults,
      coverage_matrix: coverageMatrix,
      insights,
      summary: {
        your_covered_stages: yourCoveredStages,
        your_missing_stages: yourMissingStages,
        stage_leaders: stageLeaders
      },
      definitions_used: {
        ct_configured: ctContent && ctContent.trim().length > 50,
        bv_configured: bvContent && bvContent.trim().length > 50
      }
    });

  } catch (error) {
    console.error('Analysis error:', error);
    res.status(500).json({ error: `Analysis failed: ${error.message}` });
  }
});

// ============================================
// PHASE 3: Data Directory Utilities
// ============================================

const DATA_DIR = path.join(__dirname, 'data');

async function ensureDataDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

function generateAnalysisId() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `analysis-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}

async function getAnalysisDir(analysisId) {
  const dir = path.join(DATA_DIR, analysisId);
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

async function saveAnalysisFile(analysisId, filename, data) {
  const dir = await getAnalysisDir(analysisId);
  await fs.writeFile(path.join(dir, filename), JSON.stringify(data, null, 2));
}

async function loadAnalysisFile(analysisId, filename) {
  const filePath = path.join(DATA_DIR, analysisId, filename);
  const content = await fs.readFile(filePath, 'utf-8');
  return JSON.parse(content);
}

async function updateAnalysisIndex(analysisId, metadata) {
  await ensureDataDir();
  const indexPath = path.join(DATA_DIR, 'index.json');
  let index = [];
  try {
    const content = await fs.readFile(indexPath, 'utf-8');
    index = JSON.parse(content);
  } catch {
    // File doesn't exist yet
  }
  const existing = index.findIndex(a => a.analysis_id === analysisId);
  if (existing >= 0) {
    index[existing] = { ...index[existing], ...metadata };
  } else {
    index.push(metadata);
  }
  await fs.writeFile(indexPath, JSON.stringify(index, null, 2));
}

// In-memory store for running analyses
const runningAnalyses = new Map();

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

// ============================================
// PHASE 3: Brand Profile Extraction (Step 1)
// ============================================

async function extractBrandProfile(domain, pagesContent) {
  // Combine page content for analysis (limit to avoid token overflow)
  const combinedContent = pagesContent
    .filter(p => p.success)
    .map(p => `--- PAGE: ${p.url} ---\nTitle: ${p.title}\nMeta: ${p.metaDescription}\nH1: ${p.h1}\nContent: ${p.content.substring(0, 3000)}`)
    .join('\n\n')
    .substring(0, 25000);

  const prompt = `You are a brand intelligence analyst. Analyze the following web pages from the domain "${domain}" and extract a comprehensive brand profile.

**Pages to analyze:**
${combinedContent}

**Extract the following brand signals:**
1. **Brand name** - The official company/brand name
2. **Positioning** - How they position themselves (tagline, core promise)
3. **Value propositions** - Key benefits they highlight (list 3-6)
4. **Key terms** - Important product/service terms they use frequently (list 5-10)
5. **Industry** - What industry/category they operate in
6. **Target audience** - Who they seem to be targeting

**Response Format (JSON only, no markdown):**
{
  "name": "<brand name>",
  "positioning": "<core positioning statement>",
  "value_props": ["value1", "value2", "value3"],
  "key_terms": ["term1", "term2", "term3"],
  "industry": "<industry/category>",
  "target_audience": "<target audience description>"
}`;

  const message = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1024,
    messages: [{ role: 'user', content: prompt }]
  });

  const response = message.content[0].text;
  const jsonMatch = response.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    return JSON.parse(jsonMatch[0]);
  }
  throw new Error('Failed to parse brand profile response');
}

async function runStep1(analysisId, config) {
  const status = runningAnalyses.get(analysisId);
  status.steps['1'].status = 'in_progress';
  status.steps['1'].progress = 0;
  await saveAnalysisFile(analysisId, 'status.json', status);

  // Load CT/BV definitions for scoring
  const { ctContent, bvContent } = await loadDefinitions();

  const allSites = [
    { url: config.your_site, role: 'your_site' },
    ...config.competitors.map(c => ({ url: c.url, name: c.name, role: 'competitor' }))
  ];

  const brands = {};
  const brandContent = {};
  const totalSites = allSites.length;

  for (let i = 0; i < allSites.length; i++) {
    const site = allSites[i];
    const domain = new URL(site.url).hostname;

    console.log(`[Phase 3 Step 1] Crawling ${domain} (${i + 1}/${totalSites})...`);
    status.steps['1'].progress = Math.round(((i) / totalSites) * 80);
    status.steps['1'].detail = `Crawling ${domain}...`;
    await saveAnalysisFile(analysisId, 'status.json', status);

    // Crawl the site (reuse Phase 2 crawler)
    const crawlResult = await crawlSite(site.url, 15);

    if (crawlResult.error || crawlResult.pages.length === 0) {
      console.log(`[Phase 3 Step 1] Failed to crawl ${domain}: ${crawlResult.error || 'No pages found'}`);
      brands[domain] = {
        name: site.name || domain,
        positioning: 'Unknown - crawl failed',
        value_props: [],
        key_terms: [],
        industry: 'Unknown',
        target_audience: 'Unknown',
        pages_crawled: 0,
        error: crawlResult.error || 'No pages found'
      };
      continue;
    }

    // Fetch content from all crawled pages
    console.log(`[Phase 3 Step 1] Fetching content from ${crawlResult.pages.length} pages on ${domain}...`);
    status.steps['1'].detail = `Fetching ${crawlResult.pages.length} pages from ${domain}...`;
    await saveAnalysisFile(analysisId, 'status.json', status);

    const pagesContent = await Promise.all(
      crawlResult.pages.map(async (pageUrl) => {
        const content = await fetchPageContent(pageUrl);
        return { ...content, url: pageUrl };
      })
    );

    // Extract brand profile using Claude
    console.log(`[Phase 3 Step 1] Extracting brand profile for ${domain}...`);
    status.steps['1'].detail = `Analyzing brand: ${domain}...`;
    status.steps['1'].progress = Math.round(((i + 0.8) / totalSites) * 80);
    await saveAnalysisFile(analysisId, 'status.json', status);

    try {
      const profile = await extractBrandProfile(domain, pagesContent);
      brands[domain] = {
        ...profile,
        pages_crawled: crawlResult.pages.length,
        crawl_source: crawlResult.source,
        pages: crawlResult.pages
      };
    } catch (error) {
      console.error(`[Phase 3 Step 1] Brand extraction failed for ${domain}:`, error.message);
      brands[domain] = {
        name: site.name || domain,
        positioning: 'Extraction failed',
        value_props: [],
        key_terms: [],
        industry: 'Unknown',
        target_audience: 'Unknown',
        pages_crawled: crawlResult.pages.length,
        error: error.message
      };
    }

    // CT/BV scoring in batches of 4
    console.log(`[Phase 3 Step 1] Scoring CT/BV for ${domain}...`);
    status.steps['1'].detail = `Scoring pages: ${domain}...`;
    await saveAnalysisFile(analysisId, 'status.json', status);

    const BATCH_SIZE = 4;
    const pageScores = [];

    for (let j = 0; j < pagesContent.length; j += BATCH_SIZE) {
      const batch = pagesContent.slice(j, j + BATCH_SIZE).filter(p => p.success);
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

    // Calculate stage coverage per domain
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

    brandContent[domain] = { pages: pageScores, stage_coverage: stageCoverage };
  }

  // Save brand profiles
  const brandProfiles = {
    analysis_id: analysisId,
    brands,
    created_at: new Date().toISOString()
  };

  await saveAnalysisFile(analysisId, 'brand-profiles.json', brandProfiles);

  // Save content analysis
  await saveAnalysisFile(analysisId, 'content-analysis.json', {
    analysis_id: analysisId,
    brand_content: brandContent,
    created_at: new Date().toISOString()
  });

  // Update status
  status.steps['1'].status = 'complete';
  status.steps['1'].progress = 100;
  status.steps['1'].detail = `Profiled and scored ${Object.keys(brands).length} brands`;
  await saveAnalysisFile(analysisId, 'status.json', status);

  console.log(`[Phase 3 Step 1] Complete. ${Object.keys(brands).length} brand profiles created.`);
  return brandProfiles;
}

// ============================================
// PHASE 3: Theme & Gap Mapping (Step 2)
// ============================================

async function runStep2(analysisId) {
  const status = runningAnalyses.get(analysisId);
  status.steps['2'].status = 'in_progress';
  status.steps['2'].progress = 0;
  status.steps['2'].detail = 'Loading Step 1 data...';
  await saveAnalysisFile(analysisId, 'status.json', status);

  // Load outputs from Step 1
  const brandProfiles = await loadAnalysisFile(analysisId, 'brand-profiles.json');
  const contentAnalysis = await loadAnalysisFile(analysisId, 'content-analysis.json');
  const config = await loadAnalysisFile(analysisId, 'config.json');

  // Identify user's domain
  const userDomain = new URL(config.your_site).hostname;

  // Build a summary of brand profiles and stage coverage for the prompt
  let brandSummary = '';
  for (const [domain, profile] of Object.entries(brandProfiles.brands)) {
    const role = domain === userDomain ? 'USER\'S BRAND' : 'COMPETITOR';
    brandSummary += `\n--- ${role}: ${domain} ---\n`;
    brandSummary += `Name: ${profile.name || domain}\n`;
    brandSummary += `Positioning: ${profile.positioning || 'Unknown'}\n`;
    brandSummary += `Value Props: ${(profile.value_props || []).join(', ')}\n`;
    brandSummary += `Key Terms: ${(profile.key_terms || []).join(', ')}\n`;
    brandSummary += `Industry: ${profile.industry || 'Unknown'}\n`;
    brandSummary += `Target Audience: ${profile.target_audience || 'Unknown'}\n`;

    // Add stage coverage
    const domainContent = contentAnalysis.brand_content[domain];
    if (domainContent && domainContent.stage_coverage) {
      brandSummary += `Stage Coverage:\n`;
      for (const [stage, coverage] of Object.entries(domainContent.stage_coverage)) {
        brandSummary += `  ${stage}: ${coverage.count} pages, strength=${coverage.strength}, avg_ct=${coverage.avg_ct}\n`;
      }
    }

    // Add page-level details (titles and stages)
    if (domainContent && domainContent.pages) {
      brandSummary += `Pages:\n`;
      for (const page of domainContent.pages.filter(p => p.success)) {
        brandSummary += `  - "${page.title}" (stage: ${page.stage}, CT: ${page.ct_score})\n`;
      }
    }
  }

  console.log(`[Phase 3 Step 2] Running theme & gap mapping for ${analysisId}...`);
  status.steps['2'].progress = 20;
  status.steps['2'].detail = 'Analyzing themes and gaps with Claude...';
  await saveAnalysisFile(analysisId, 'status.json', status);

  const prompt = `You are a content strategist. I have the following brand profiles and their content analysis:

${brandSummary}

The user's brand domain is: ${userDomain}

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

Response Format (JSON only, no markdown):
{
  "themes_by_stage": {
    "Trigger": { "<domain1>": ["theme1", "theme2"], "<domain2>": ["theme3"] },
    "Consider": {},
    "Search/Choose": {},
    "Buy": {}
  },
  "gaps": [
    {
      "theme": "<theme description>",
      "stage": "<Trigger|Consider|Search/Choose|Buy>",
      "priority": "<High|Medium|Low>",
      "reason": "<why this is a gap>",
      "competitors_covering": ["domain1", "domain2"]
    }
  ],
  "stage_gaps": [
    {
      "stage": "<stage name>",
      "your_strength": "<strong|moderate|weak|missing>",
      "strongest_competitor": "<domain>",
      "competitor_strength": "<strong|moderate|weak|missing>",
      "priority": "<High|Medium|Low>"
    }
  ]
}`;

  const message = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 4096,
    messages: [{ role: 'user', content: prompt }]
  });

  const response = message.content[0].text;
  const jsonMatch = response.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('Failed to parse theme & gap mapping response');
  }

  const themeGaps = JSON.parse(jsonMatch[0]);

  // Save theme-gaps.json
  const themeGapsData = {
    analysis_id: analysisId,
    ...themeGaps,
    created_at: new Date().toISOString()
  };

  await saveAnalysisFile(analysisId, 'theme-gaps.json', themeGapsData);

  // Update status
  status.steps['2'].status = 'complete';
  status.steps['2'].progress = 100;
  status.steps['2'].detail = `Found ${themeGaps.gaps.length} content gaps, ${themeGaps.stage_gaps.length} stage gaps`;
  await saveAnalysisFile(analysisId, 'status.json', status);

  console.log(`[Phase 3 Step 2] Complete. ${themeGaps.gaps.length} gaps identified.`);
  return themeGapsData;
}

// ============================================
// PHASE 3: Insights & Content Briefs (Step 3)
// ============================================

async function runStep3(analysisId) {
  const status = runningAnalyses.get(analysisId);
  status.steps['3'].status = 'in_progress';
  status.steps['3'].progress = 0;
  status.steps['3'].detail = 'Loading prior analysis data...';
  await saveAnalysisFile(analysisId, 'status.json', status);

  // Load outputs from Steps 1 and 2
  const brandProfiles = await loadAnalysisFile(analysisId, 'brand-profiles.json');
  const contentAnalysis = await loadAnalysisFile(analysisId, 'content-analysis.json');
  const themeGaps = await loadAnalysisFile(analysisId, 'theme-gaps.json');
  const config = await loadAnalysisFile(analysisId, 'config.json');

  const userDomain = new URL(config.your_site).hostname;

  // Build context summary for the prompt
  let contextSummary = '';

  // Brand profiles summary
  for (const [domain, profile] of Object.entries(brandProfiles.brands)) {
    const role = domain === userDomain ? 'USER\'S BRAND' : 'COMPETITOR';
    contextSummary += `\n--- ${role}: ${domain} ---\n`;
    contextSummary += `Name: ${profile.name || domain}\n`;
    contextSummary += `Positioning: ${profile.positioning || 'Unknown'}\n`;
    contextSummary += `Value Props: ${(profile.value_props || []).join(', ')}\n`;
    contextSummary += `Key Terms: ${(profile.key_terms || []).join(', ')}\n`;
    contextSummary += `Industry: ${profile.industry || 'Unknown'}\n`;
    contextSummary += `Target Audience: ${profile.target_audience || 'Unknown'}\n`;
  }

  // Stage coverage summary
  contextSummary += '\n--- STAGE COVERAGE ---\n';
  for (const [domain, data] of Object.entries(contentAnalysis.brand_content)) {
    contextSummary += `\n${domain}:\n`;
    if (data.stage_coverage) {
      for (const [stage, coverage] of Object.entries(data.stage_coverage)) {
        contextSummary += `  ${stage}: ${coverage.count} pages, strength=${coverage.strength}, avg_ct=${coverage.avg_ct}\n`;
      }
    }
  }

  // Gaps summary
  contextSummary += '\n--- IDENTIFIED GAPS ---\n';
  for (const gap of (themeGaps.gaps || [])) {
    contextSummary += `- [${gap.priority}] "${gap.theme}" in ${gap.stage} stage. ${gap.reason}\n`;
    contextSummary += `  Competitors covering: ${(gap.competitors_covering || []).join(', ')}\n`;
  }

  // Stage gaps summary
  contextSummary += '\n--- STAGE GAPS ---\n';
  for (const gap of (themeGaps.stage_gaps || [])) {
    contextSummary += `- [${gap.priority}] ${gap.stage}: You=${gap.your_strength}, ${gap.strongest_competitor}=${gap.competitor_strength}\n`;
  }

  console.log(`[Phase 3 Step 3] Generating content briefs for ${analysisId}...`);
  status.steps['3'].progress = 20;
  status.steps['3'].detail = 'Generating content briefs with Claude...';
  await saveAnalysisFile(analysisId, 'status.json', status);

  const userProfile = brandProfiles.brands[userDomain] || {};

  const prompt = `You are a content strategist. Based on the following competitive intelligence analysis, generate actionable content briefs for the user's brand.

**User's brand domain:** ${userDomain}

${contextSummary}

For each identified gap (from the IDENTIFIED GAPS section), generate a content brief. Focus on High and Medium priority gaps first. Generate up to 10 briefs.

Each brief must include:
- target_theme: The theme from the gap analysis
- target_stage: The purchase stage (Trigger/Consider/Search/Choose/Buy)
- consumer_question: A realistic question a consumer at this stage would ask
- recommended_ct_bv: Recommended CT and BV scores as {"ct": number, "bv": number} that sum to 100, appropriate for the target stage
- content_angle: Specific angle to differentiate from competitors
- differentiator: What unique aspect of the user's brand (${userProfile.name || userDomain}) can be leveraged here, based on their value props: ${(userProfile.value_props || []).join(', ')}
- competitor_coverage: {"what_they_cover": [...], "what_they_miss": [...]}
- suggested_sections: Array of 3-5 section headings for the content piece
- priority: High/Medium/Low (from the gap)

DO NOT generate:
- Target word counts
- Opportunity scores or numeric rankings
- SEO keyword recommendations
- Meta description suggestions
- Title structure suggestions

Response Format (JSON only, no markdown):
{
  "briefs": [
    {
      "priority": "<High|Medium|Low>",
      "target_theme": "<theme>",
      "target_stage": "<stage>",
      "consumer_question": "<question>",
      "recommended_ct_bv": {"ct": <number>, "bv": <number>},
      "content_angle": "<angle>",
      "differentiator": "<differentiator>",
      "competitor_coverage": {
        "what_they_cover": ["<item1>", "<item2>"],
        "what_they_miss": ["<item1>", "<item2>"]
      },
      "suggested_sections": ["<section1>", "<section2>", "<section3>"]
    }
  ]
}`;

  const message = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 4096,
    messages: [{ role: 'user', content: prompt }]
  });

  const response = message.content[0].text;
  const jsonMatch = response.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('Failed to parse content briefs response');
  }

  const briefsData = JSON.parse(jsonMatch[0]);

  status.steps['3'].progress = 70;
  status.steps['3'].detail = 'Saving content briefs...';
  await saveAnalysisFile(analysisId, 'status.json', status);

  // Save content-briefs.json
  const contentBriefs = {
    analysis_id: analysisId,
    briefs: briefsData.briefs || [],
    created_at: new Date().toISOString()
  };
  await saveAnalysisFile(analysisId, 'content-briefs.json', contentBriefs);

  // Generate and save content-briefs.md (human-readable, plain language)
  const now = new Date().toISOString().split('T')[0];

  // Plain-language mappings (keep CT/BV internal, never expose to client)
  const stageToPlain = {
    'Trigger': 'Awareness (educational content)',
    'Consider': 'Consideration (comparing options)',
    'Search/Choose': 'Evaluation (narrowing choices)',
    'Buy': 'Decision (ready to purchase)'
  };
  const stageToContentType = {
    'Trigger': 'Educational content (for people discovering the category)',
    'Consider': 'Comparison content (for people exploring options)',
    'Search/Choose': 'Evaluation content (for people narrowing choices)',
    'Buy': 'Product-focused content (for people ready to buy)'
  };

  // Gather brand info
  const userBrand = brandProfiles.brands[userDomain] || {};
  const userBrandName = userBrand.name || userDomain;
  const competitorDomains = Object.keys(brandProfiles.brands).filter(d => d !== userDomain);

  let markdown = `# Content Strategy Report\n`;
  markdown += `**Prepared for:** ${userBrandName}  \n`;
  markdown += `**Date:** ${now}  \n`;
  markdown += `**Compared against:** ${competitorDomains.map(d => (brandProfiles.brands[d]?.name || d)).join(', ')}\n\n`;
  markdown += `---\n\n`;

  // --- Section 1: What We Looked At ---
  const userPageCount = userBrand.pages_crawled || (userBrand.pages || []).length || 0;
  let totalCompPages = 0;
  competitorDomains.forEach(d => {
    const cp = brandProfiles.brands[d];
    totalCompPages += cp.pages_crawled || (cp.pages || []).length || 0;
  });

  markdown += `## What We Looked At\n\n`;
  markdown += `We analyzed **${userPageCount} pages** on your site and **${totalCompPages} pages** across ${competitorDomains.length} competitor site${competitorDomains.length > 1 ? 's' : ''} to find content your competitors have that you're missing.\n\n`;

  // Brand summary table
  markdown += `| Brand | Domain | Positioning | Pages Analyzed |\n`;
  markdown += `|-------|--------|-------------|----------------|\n`;
  markdown += `| **${userBrandName}** (You) | ${userDomain} | ${userBrand.positioning || '—'} | ${userPageCount} |\n`;
  competitorDomains.forEach(d => {
    const cp = brandProfiles.brands[d];
    const cpName = cp.name || d;
    const cpPages = cp.pages_crawled || (cp.pages || []).length || 0;
    markdown += `| ${cpName} | ${d} | ${cp.positioning || '—'} | ${cpPages} |\n`;
  });
  markdown += `\n---\n\n`;

  // --- Section 2: Where You Stand Today ---
  markdown += `## Where You Stand Today\n\n`;
  const stages = ['Trigger', 'Consider', 'Search/Choose', 'Buy'];

  // Build header row
  const allDomains = [userDomain, ...competitorDomains];
  let headerRow = '| Stage |';
  let separatorRow = '|-------|';
  allDomains.forEach(d => {
    const name = d === userDomain ? `**You** (${userBrandName})` : (brandProfiles.brands[d]?.name || d);
    headerRow += ` ${name} |`;
    separatorRow += '--------|';
  });
  markdown += `${headerRow}\n${separatorRow}\n`;

  stages.forEach(stage => {
    let row = `| ${stageToPlain[stage] || stage} |`;
    allDomains.forEach(d => {
      const siteData = contentAnalysis.brand_content[d];
      let count = 0;
      if (siteData && siteData.stage_coverage && siteData.stage_coverage[stage]) {
        count = siteData.stage_coverage[stage].count || 0;
      } else if (siteData && siteData.pages) {
        count = siteData.pages.filter(p => p.stage === stage).length;
      }
      row += ` ${count === 0 ? 'No content' : `${count} page${count > 1 ? 's' : ''}`} |`;
    });
    markdown += `${row}\n`;
  });

  // Generate a plain-English takeaway
  const userStages = {};
  stages.forEach(stage => {
    const siteData = contentAnalysis.brand_content[userDomain];
    let count = 0;
    if (siteData && siteData.stage_coverage && siteData.stage_coverage[stage]) {
      count = siteData.stage_coverage[stage].count || 0;
    } else if (siteData && siteData.pages) {
      count = siteData.pages.filter(p => p.stage === stage).length;
    }
    userStages[stage] = count;
  });

  const missingStages = stages.filter(s => userStages[s] === 0).map(s => stageToPlain[s] || s);
  if (missingStages.length > 0) {
    markdown += `\n**What this means:** You have no content in: ${missingStages.join(', ')}. `;
    markdown += `This means potential customers can't find you during those parts of their buying journey.\n`;
  }
  markdown += `\n---\n\n`;

  // --- Section 3: Content Gaps We Found ---
  const relevantGaps = (themeGaps.gaps || []).filter(g => g.priority !== 'Low');
  if (relevantGaps.length > 0) {
    markdown += `## Content Gaps We Found\n\n`;
    relevantGaps.forEach((gap, i) => {
      markdown += `### ${i + 1}. ${gap.theme}\n`;
      markdown += `**Priority:** ${gap.priority}  \n`;
      markdown += `**Why it matters:** ${gap.reason}  \n`;
      markdown += `**Competitor${(gap.competitors_covering || []).length > 1 ? 's' : ''}:** ${(gap.competitors_covering || []).map(d => (brandProfiles.brands[d]?.name || d).replace('www.', '')).join(', ')}\n\n`;
    });
    markdown += `---\n\n`;
  }

  // --- Section 4: Recommended Content to Create ---
  const briefs = briefsData.briefs || [];
  if (briefs.length > 0) {
    markdown += `## Recommended Content to Create\n\n`;

    briefs.forEach((brief, index) => {
      markdown += `### ${index + 1}. ${brief.target_theme}\n`;
      markdown += `**Priority:** ${brief.priority}  \n`;
      markdown += `**Type:** ${stageToContentType[brief.target_stage] || brief.target_stage}\n\n`;

      markdown += `**Question your customer is asking:**\n`;
      markdown += `> "${brief.consumer_question}"\n\n`;

      markdown += `**Your angle:**  \n`;
      markdown += `${brief.content_angle}\n\n`;

      if (brief.differentiator) {
        markdown += `**What makes you different:**  \n`;
        markdown += `${brief.differentiator}\n\n`;
      }

      if (brief.competitor_coverage) {
        const covers = brief.competitor_coverage.what_they_cover || [];
        const misses = brief.competitor_coverage.what_they_miss || [];
        if (covers.length > 0) {
          markdown += `**What competitors talk about:**\n`;
          covers.forEach(item => { markdown += `- ${item}\n`; });
          markdown += `\n`;
        }
        if (misses.length > 0) {
          markdown += `**What they're missing (your opportunity):**\n`;
          misses.forEach(item => { markdown += `- ${item}\n`; });
          markdown += `\n`;
        }
      }

      if (brief.suggested_sections && brief.suggested_sections.length > 0) {
        markdown += `**Suggested article outline:**\n`;
        brief.suggested_sections.forEach((section, i) => {
          markdown += `${i + 1}. ${section}\n`;
        });
        markdown += `\n`;
      }

      markdown += `---\n\n`;
    });
  }

  // Save markdown file
  const dir = await getAnalysisDir(analysisId);
  await fs.writeFile(path.join(dir, 'content-briefs.md'), markdown);

  // Update status
  status.steps['3'].status = 'complete';
  status.steps['3'].progress = 100;
  status.steps['3'].detail = `Generated ${(briefsData.briefs || []).length} content briefs`;
  await saveAnalysisFile(analysisId, 'status.json', status);

  console.log(`[Phase 3 Step 3] Complete. ${(briefsData.briefs || []).length} content briefs generated.`);
  return contentBriefs;
}

// ============================================
// PHASE 3: API Endpoints
// ============================================

// POST /api/phase3/start - Start a new analysis
app.post('/api/phase3/start', async (req, res) => {
  const { your_site, competitors = [] } = req.body;

  if (!your_site) {
    return res.status(400).json({ error: 'your_site URL is required' });
  }

  if (competitors.length === 0) {
    return res.status(400).json({ error: 'At least 1 competitor is required' });
  }

  if (competitors.length > 5) {
    return res.status(400).json({ error: 'Maximum 5 competitors allowed' });
  }

  for (const comp of competitors) {
    if (!comp.url) {
      return res.status(400).json({ error: 'Each competitor must have a url' });
    }
  }

  try {
    await ensureDataDir();
    const analysisId = generateAnalysisId();
    const config = { your_site, competitors };

    // Save config
    await saveAnalysisFile(analysisId, 'config.json', {
      analysis_id: analysisId,
      ...config,
      created_at: new Date().toISOString()
    });

    // Create status
    const status = createAnalysisStatus(analysisId, config);
    runningAnalyses.set(analysisId, status);
    await saveAnalysisFile(analysisId, 'status.json', status);

    // Update index
    await updateAnalysisIndex(analysisId, {
      analysis_id: analysisId,
      your_site,
      competitors: competitors.map(c => c.url),
      status: 'in_progress',
      created_at: new Date().toISOString()
    });

    // Return immediately, run Step 1 in background
    res.json({
      analysis_id: analysisId,
      status: 'started',
      current_step: 1
    });

    // Run pipeline asynchronously
    console.log(`\n=== Phase 3 Analysis Started: ${analysisId} ===`);
    try {
      await runStep1(analysisId, config);
      console.log(`=== Phase 3 Step 1 Complete: ${analysisId} ===`);

      await runStep2(analysisId);
      console.log(`=== Phase 3 Step 2 Complete: ${analysisId} ===`);

      await runStep3(analysisId);
      console.log(`=== Phase 3 Step 3 Complete: ${analysisId} ===`);

      status.status = 'complete';
      await saveAnalysisFile(analysisId, 'status.json', status);
      await updateAnalysisIndex(analysisId, {
        analysis_id: analysisId,
        status: 'complete',
        updated_at: new Date().toISOString()
      });

      console.log(`=== Phase 3 Analysis Complete: ${analysisId} ===\n`);
    } catch (error) {
      console.error(`Phase 3 analysis failed:`, error);
      status.status = 'failed';
      status.error = error.message;
      await saveAnalysisFile(analysisId, 'status.json', status);
      await updateAnalysisIndex(analysisId, {
        analysis_id: analysisId,
        status: 'failed',
        error: error.message,
        updated_at: new Date().toISOString()
      });
    }

  } catch (error) {
    console.error('Failed to start analysis:', error);
    res.status(500).json({ error: `Failed to start analysis: ${error.message}` });
  }
});

// GET /api/phase3/status/:analysisId - Get analysis progress
app.get('/api/phase3/status/:analysisId', async (req, res) => {
  const { analysisId } = req.params;

  // Check in-memory first (for running analyses)
  if (runningAnalyses.has(analysisId)) {
    return res.json(runningAnalyses.get(analysisId));
  }

  // Fall back to file
  try {
    const status = await loadAnalysisFile(analysisId, 'status.json');
    return res.json(status);
  } catch {
    return res.status(404).json({ error: 'Analysis not found' });
  }
});

// GET /api/phase3/results/:analysisId - Get complete analysis results
app.get('/api/phase3/results/:analysisId', async (req, res) => {
  const { analysisId } = req.params;

  try {
    const results = {};

    // Load whatever files exist
    try { results.brand_profiles = await loadAnalysisFile(analysisId, 'brand-profiles.json'); } catch {}
    try { results.content_analysis = await loadAnalysisFile(analysisId, 'content-analysis.json'); } catch {}
    try { results.theme_gaps = await loadAnalysisFile(analysisId, 'theme-gaps.json'); } catch {}
    try { results.insights = await loadAnalysisFile(analysisId, 'insights.json'); } catch {}
    try { results.content_briefs = await loadAnalysisFile(analysisId, 'content-briefs.json'); } catch {}
    try {
      const mdPath = path.join(DATA_DIR, analysisId, 'content-briefs.md');
      results.content_briefs_md = await fs.readFile(mdPath, 'utf-8');
    } catch {}
    try { results.status = await loadAnalysisFile(analysisId, 'status.json'); } catch {}

    if (Object.keys(results).length === 0) {
      return res.status(404).json({ error: 'No results found for this analysis' });
    }

    res.json(results);
  } catch {
    res.status(404).json({ error: 'Analysis not found' });
  }
});

// GET /api/phase3/briefs/:analysisId - Download content briefs as markdown
app.get('/api/phase3/briefs/:analysisId', async (req, res) => {
  try {
    const filePath = path.join(DATA_DIR, req.params.analysisId, 'content-briefs.md');
    res.setHeader('Content-Type', 'text/markdown');
    res.setHeader('Content-Disposition', `attachment; filename="content-briefs-${req.params.analysisId}.md"`);
    const content = await fs.readFile(filePath, 'utf-8');
    res.send(content);
  } catch {
    res.status(404).json({ error: 'Content briefs not found for this analysis' });
  }
});

// GET /api/phase3/history - List past analyses
app.get('/api/phase3/history', async (req, res) => {
  try {
    await ensureDataDir();
    const indexPath = path.join(DATA_DIR, 'index.json');
    let index = [];
    try {
      const content = await fs.readFile(indexPath, 'utf-8');
      index = JSON.parse(content);
    } catch {
      // No index yet
    }
    res.json(index.reverse());
  } catch (error) {
    res.status(500).json({ error: 'Failed to load history' });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.listen(PORT, () => {
  console.log(`SEO Analyzer running at http://localhost:${PORT}`);
});
