# Competitive Intent-Based Strategy Engine

## Idea Brief

This application will act as an analyzer to benchmark your website against competitors by evaluating how effectively content addresses consumer intent across the entire purchase journey.

---

## 1. Objective

The goal is to build a tool that moves beyond keyword volume and focuses on **intent-based indexing**. It will analyze your website and your competitors' websites to determine who better meets the customer's "deeply feeling" needs at every stage of the purchase process.

---

## 2. Core Product Inputs

To generate a comparative report, the application requires the following inputs:

- **Your Website URL:** To crawl existing tags, indexing, and content.
- **Competitor Website URLs:** For side-by-side benchmarking of themes and gaps.
- **Category Truth (CT):** The universal needs and problems within your industry.
- **Brand Value (BV):** Your specific brand strengths and transactional goals.

---

## 3. The CT/BV Scoring Matrix

The engine will use this matrix to score every page it crawls on your site and your competitors' sites.

| **Score** | **Category Truth (CT) Focus** | **Brand Value (BV) Focus** |
| :--- | :--- | :--- |
| **High (80-100)** | Purely educational; addresses category-wide problems with minimal brand mentions. | Heavy brand mentions; focuses on specific products/SKUs and transactional CTAs. |
| **Medium (40-60)** | Balanced education with some brand context provided. | Brand is present but not dominant; uses soft recommendations. |
| **Low (0-20)** | Brand-focused and promotional; lacks general education. | Generic and brand-agnostic; no promotional intent. |

---

## 4. Analysis Framework: The Purchase Process

The system will search for and categorize content based on four key intent stages. Pushing high brand value at the wrong stage is considered a "total disaster" to the customer's intent.

| Stage | Consumer Question | Expected CT/BV |
|-------|-------------------|----------------|
| **Trigger** | "Is this for me?" | High CT, Low BV |
| **Consider** | "How do I choose?" | Medium CT, Medium BV |
| **Search/Choose** | "Which plan?" | BV begins to increase |
| **Buy** | "Why this brand?" | Low CT, High BV |

---

## 5. System Logic and Functionality

The application will use the **CTB Formula** (Category Truth, Brand Value, and the single biggest Challenge) to power its logic:

- **Intent Crawling:** It analyzes what your pages (and competitors' pages) are indexed on and what tags are written.
- **Verbatim Analysis:** It uses SEO APIs or GPT to analyze "consumer speak"—the actual phrases and keywords (head and long-tail) people use in search bars.
- **Gap Identification:** By comparing your CT/BV scores against competitors, the system identifies where you are missing critical themes.
- **Audit Status:** Pages are flagged as **Green** (correctly aligned with intent) or **Yellow** (misaligned or missing).

---

## 6. Team Deliverables

- **Competitive Standing Report:** A dashboard showing where you outrank or fall behind competitors at each purchase stage.
- **Content Brief Generator:** For every "Yellow" gap found, the system will generate a brief with a specific "slant" to help content writers address the missing intent.

---

*This is the original vision document. See "SEO Analyzer - Phase 0.md" for the scoped-down Iteration 0 spec.*
