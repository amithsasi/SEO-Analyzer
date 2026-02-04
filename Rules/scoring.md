# SEO Content Scoring Logic

## Core Principle

Content exists on a spectrum from **Educational** to **Promotional**. The CT and BV scores are complementary and must always sum to 100:

```
CT Score + BV Score = 100
```

This reflects the reality that content cannot be simultaneously purely educational AND purely promotional.

---

## CT Score (Category Truth) - Educational Value

Measures how much the content educates about the **category/problem** without pushing a specific brand.

| CT Score | Level | Description | Content Signals |
|----------|-------|-------------|-----------------|
| 80-100 | Very High | Purely educational | How-to guides, tutorials, problem explanations, industry insights, no product mentions |
| 60-79 | High | Mostly educational | Educational with occasional brand examples, soft product context |
| 40-59 | Medium | Balanced | Equal education and brand content, comparisons including own products |
| 20-39 | Low | Lightly educational | Product-focused with some category context |
| 0-19 | Very Low | Minimal education | Pure product/brand pages, transactional content |

### CT Scoring Signals

**High CT indicators:**
- Explains concepts without mentioning specific products
- Could appear on any website (brand-agnostic)
- Teaches skills or provides knowledge
- Addresses category-wide problems
- Uses neutral, informative language

**Low CT indicators:**
- Content revolves around specific products/SKUs
- Heavy use of brand name
- Features, specifications, pricing
- Call-to-action buttons (Buy, Add to Cart, etc.)

---

## BV Score (Brand Value) - Promotional Intent

**BV = 100 - CT** (automatically calculated based on CT score)

| BV Score | Level | Description | Content Signals |
|----------|-------|-------------|-----------------|
| 80-100 | Very High | Highly promotional | Product pages, pricing, CTAs, "Buy now", brand-heavy |
| 60-79 | High | Mostly promotional | Product features, comparisons favoring brand, soft CTAs |
| 40-59 | Medium | Balanced | Brand present but not dominant |
| 20-39 | Low | Lightly promotional | Brand mentioned as one option among many |
| 0-19 | Very Low | Minimal promotion | Generic content, could be on any website |

### BV Scoring Signals

**High BV indicators:**
- Product names, SKUs, pricing
- "Buy now", "Add to cart", "Shop" CTAs
- Brand story, about us content
- Testimonials, reviews about the brand
- Comparison pages favoring own products

**Low BV indicators:**
- No product mentions
- Educational/informational tone
- Third-party or neutral perspective
- No commercial intent

---

## Purchase Stage Mapping

Based on the CT score, content is mapped to one of four purchase funnel stages:

| Stage | CT Range | BV Range | User Mindset | Content Examples |
|-------|----------|----------|--------------|------------------|
| **Trigger** | 80-100 | 0-20 | "Do I have this problem?" | Blog posts, how-to guides, problem awareness content |
| **Consider** | 55-79 | 21-45 | "What are my options?" | Comparison guides, category overviews, feature explanations |
| **Search/Choose** | 30-54 | 46-70 | "Which solution fits me?" | Product comparisons, reviews, detailed feature pages |
| **Buy** | 0-29 | 71-100 | "Why this brand/product?" | Product pages, pricing, about us, testimonials |

### Stage Descriptions

**Trigger (CT 80-100)**
- User is learning about a problem or need
- Content should educate without selling
- Goal: Create awareness and interest

**Consider (CT 55-79)**
- User knows they need a solution, exploring options
- Content can introduce brand as one option
- Goal: Position brand in consideration set

**Search/Choose (CT 30-54)**
- User is narrowing down choices
- Content should differentiate your offering
- Goal: Help user see why your solution fits

**Buy (CT 0-29)**
- User is ready to purchase
- Content should remove friction and build confidence
- Goal: Convert interest to action

---

## Alignment Check

Content is considered **aligned** when its CT/BV scores match its apparent purpose:

| Content Type | Expected Stage | Expected CT | Aligned? |
|--------------|----------------|-------------|----------|
| Recipe blog post | Trigger | 80-100 | Yes if CT >= 80 |
| Product page | Buy | 0-29 | Yes if CT <= 29 |
| "About Us" page | Buy | 0-29 | Yes if CT <= 29 |
| Buying guide | Consider | 55-79 | Yes if CT 55-79 |
| Feature comparison | Search/Choose | 30-54 | Yes if CT 30-54 |

### Misalignment Examples

- A product page with CT 70 is misaligned (should be promotional)
- A how-to guide with CT 30 is misaligned (should be educational)
- An "About Us" page with CT 60 is misaligned (should be brand-focused)

Misaligned content may confuse users or underperform for its intended purpose.

---

## Usage

The analyzer will:
1. Fetch and parse the webpage content
2. Analyze using Claude AI to determine CT score (0-100)
3. Calculate BV score as (100 - CT)
4. Map to purchase stage based on CT range
5. Check alignment based on content type vs scores
