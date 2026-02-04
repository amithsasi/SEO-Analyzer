import express from 'express';
import cors from 'cors';
import * as cheerio from 'cheerio';
import Anthropic from '@anthropic-ai/sdk';
import dotenv from 'dotenv';
import path from 'path';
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

// Analyze content with Claude for CT/BV scoring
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

// Main analyze endpoint
app.post('/analyze', async (req, res) => {
  const { pages } = req.body;

  if (!pages || !Array.isArray(pages) || pages.length === 0) {
    return res.status(400).json({ error: 'Please provide an array of pages with url and label' });
  }

  if (pages.length > 5) {
    return res.status(400).json({ error: 'Maximum 5 URLs allowed per request' });
  }

  const results = [];
  const stagesCovered = new Set();

  for (const page of pages) {
    const { url, label } = page;

    if (!url) {
      results.push({
        url,
        label: label || url,
        error: 'URL is required'
      });
      continue;
    }

    // Fetch page content
    const pageContent = await fetchPageContent(url);

    if (!pageContent.success) {
      results.push({
        url,
        label: label || url,
        error: `Failed to fetch: ${pageContent.error}`
      });
      continue;
    }

    // Analyze with Claude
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
      results.push({
        url,
        label: label || url,
        error: error.message
      });
    }
  }

  // Calculate coverage summary
  const allStages = ['Trigger', 'Consider', 'Search/Choose', 'Buy'];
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

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.listen(PORT, () => {
  console.log(`SEO Analyzer running at http://localhost:${PORT}`);
});
