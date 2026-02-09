const MAX_URLS = 5;
const MAX_COMPETITORS = 2;
const MAX_COMPETITOR_URLS = 5;
const MAX_INTEL_COMPETITORS = 5;
let competitorCount = 0;
let siteCompetitorCount = 0;
let intelCompetitorCount = 1; // starts with 1 required
let lastAnalysisData = null;
let currentMode = 'pages'; // 'pages', 'sites', or 'intelligence'
let intelPollingInterval = null;

// ============================================
// Mode Toggle (Phase 2)
// ============================================

function setMode(mode) {
  currentMode = mode;

  // Update button states
  document.getElementById('mode-pages').classList.toggle('active', mode === 'pages');
  document.getElementById('mode-sites').classList.toggle('active', mode === 'sites');
  document.getElementById('mode-intelligence').classList.toggle('active', mode === 'intelligence');

  // Show/hide input sections
  document.getElementById('pages-input-section').classList.toggle('hidden', mode !== 'pages');
  document.getElementById('sites-input-section').classList.toggle('hidden', mode !== 'sites');
  document.getElementById('intelligence-input-section').classList.toggle('hidden', mode !== 'intelligence');

  // Hide results when switching modes
  document.getElementById('results').classList.add('hidden');
  document.getElementById('error').classList.add('hidden');
  document.getElementById('intel-progress').classList.add('hidden');
  document.getElementById('intel-results').classList.add('hidden');

  // Stop polling if switching away from intelligence
  if (mode !== 'intelligence' && intelPollingInterval) {
    clearInterval(intelPollingInterval);
    intelPollingInterval = null;
  }

  // Load definitions when switching to sites mode
  if (mode === 'sites') {
    loadDefinitions();
  }
}

// ============================================
// Phase 2: Definitions Loading
// ============================================

async function loadDefinitions() {
  try {
    const response = await fetch('/definitions');
    const data = await response.json();

    // Update CT status
    const ctStatus = document.getElementById('ct-status');
    if (data.ct_configured) {
      ctStatus.textContent = 'Configured';
      ctStatus.classList.remove('status-pending');
      ctStatus.classList.add('status-configured');
    } else {
      ctStatus.textContent = 'Not configured';
      ctStatus.classList.remove('status-configured');
      ctStatus.classList.add('status-pending');
    }

    // Update BV status
    const bvStatus = document.getElementById('bv-status');
    if (data.bv_configured) {
      bvStatus.textContent = 'Configured';
      bvStatus.classList.remove('status-pending');
      bvStatus.classList.add('status-configured');
    } else {
      bvStatus.textContent = 'Not configured';
      bvStatus.classList.remove('status-configured');
      bvStatus.classList.add('status-pending');
    }
  } catch (error) {
    console.error('Failed to load definitions:', error);
  }
}

// ============================================
// Phase 2: Site Competitor Management
// ============================================

function addSiteCompetitor() {
  if (siteCompetitorCount >= MAX_COMPETITORS) {
    alert(`Maximum ${MAX_COMPETITORS} competitors allowed`);
    return;
  }

  siteCompetitorCount++;
  const container = document.getElementById('site-competitor-sections');
  const section = document.createElement('div');
  section.className = 'site-competitor-section';
  section.dataset.index = siteCompetitorCount;
  section.innerHTML = `
    <div class="site-input-group">
      <div class="competitor-header">
        <label>Competitor ${siteCompetitorCount}</label>
        <button type="button" class="remove-competitor-btn" onclick="removeSiteCompetitor(this)">Remove</button>
      </div>
      <input type="text" class="site-competitor-name" placeholder="Competitor Name" required>
      <input type="url" class="site-competitor-url" placeholder="https://competitor.com" required>
    </div>
  `;

  container.appendChild(section);
  updateAddSiteCompetitorButton();
}

function removeSiteCompetitor(button) {
  const section = button.closest('.site-competitor-section');
  section.remove();
  siteCompetitorCount--;
  updateAddSiteCompetitorButton();
}

function updateAddSiteCompetitorButton() {
  const btn = document.getElementById('add-site-competitor-btn');
  btn.disabled = siteCompetitorCount >= MAX_COMPETITORS;
}

function collectSiteCompetitors() {
  const competitors = [];
  const sections = document.querySelectorAll('.site-competitor-section');

  sections.forEach(section => {
    const name = section.querySelector('.site-competitor-name').value.trim();
    const url = section.querySelector('.site-competitor-url').value.trim();
    if (name && url) {
      competitors.push({ name, url });
    }
  });

  return competitors;
}

// ============================================
// Phase 1: Competitor management functions
// ============================================

function addCompetitor() {
  if (competitorCount >= MAX_COMPETITORS) {
    alert(`Maximum ${MAX_COMPETITORS} competitors allowed`);
    return;
  }

  competitorCount++;
  const container = document.getElementById('competitor-sections');
  const section = document.createElement('div');
  section.className = 'competitor-section';
  section.dataset.index = competitorCount;
  section.innerHTML = `
    <div class="competitor-header">
      <input type="text" class="competitor-name" placeholder="Competitor Name (e.g., Competitor A)" required>
      <button type="button" class="remove-competitor-btn" onclick="removeCompetitor(this)">Remove</button>
    </div>
    <div class="competitor-urls">
      <div class="url-row">
        <input type="url" name="comp-url" placeholder="https://competitor.com/page" required>
        <input type="text" name="comp-label" placeholder="Label (optional)">
        <button type="button" class="remove-btn" onclick="removeCompetitorUrl(this)" disabled>-</button>
      </div>
    </div>
    <button type="button" class="add-comp-url-btn" onclick="addCompetitorUrl(this)">+ Add URL</button>
  `;

  container.appendChild(section);
  updateAddCompetitorButton();
}

function removeCompetitor(button) {
  const section = button.closest('.competitor-section');
  section.remove();
  competitorCount--;
  updateAddCompetitorButton();
}

function addCompetitorUrl(button) {
  const section = button.closest('.competitor-section');
  const urlsContainer = section.querySelector('.competitor-urls');
  const rows = urlsContainer.querySelectorAll('.url-row');

  if (rows.length >= MAX_COMPETITOR_URLS) {
    alert(`Maximum ${MAX_COMPETITOR_URLS} URLs per competitor`);
    return;
  }

  const newRow = document.createElement('div');
  newRow.className = 'url-row';
  newRow.innerHTML = `
    <input type="url" name="comp-url" placeholder="https://competitor.com/page" required>
    <input type="text" name="comp-label" placeholder="Label (optional)">
    <button type="button" class="remove-btn" onclick="removeCompetitorUrl(this)">-</button>
  `;

  urlsContainer.appendChild(newRow);
  updateCompetitorRemoveButtons(section);

  if (rows.length + 1 >= MAX_COMPETITOR_URLS) {
    button.disabled = true;
  }
}

function removeCompetitorUrl(button) {
  const section = button.closest('.competitor-section');
  const urlsContainer = section.querySelector('.competitor-urls');
  const rows = urlsContainer.querySelectorAll('.url-row');

  if (rows.length > 1) {
    button.closest('.url-row').remove();
    updateCompetitorRemoveButtons(section);
    section.querySelector('.add-comp-url-btn').disabled = false;
  }
}

function updateCompetitorRemoveButtons(section) {
  const rows = section.querySelectorAll('.url-row');
  rows.forEach(row => {
    const btn = row.querySelector('.remove-btn');
    btn.disabled = rows.length <= 1;
  });
}

function updateAddCompetitorButton() {
  const btn = document.getElementById('add-competitor-btn');
  btn.disabled = competitorCount >= MAX_COMPETITORS;
}

function collectCompetitors() {
  const competitors = [];
  const sections = document.querySelectorAll('.competitor-section');

  sections.forEach(section => {
    const name = section.querySelector('.competitor-name').value.trim();
    const pages = [];
    const rows = section.querySelectorAll('.url-row');

    rows.forEach(row => {
      const url = row.querySelector('input[name="comp-url"]').value.trim();
      const label = row.querySelector('input[name="comp-label"]').value.trim();
      if (url) {
        pages.push({ url, label: label || undefined });
      }
    });

    if (name && pages.length > 0) {
      competitors.push({ name, pages });
    }
  });

  return competitors;
}

function addUrlRow() {
  const container = document.getElementById('url-inputs');
  const rows = container.querySelectorAll('.url-row');

  if (rows.length >= MAX_URLS) {
    alert(`Maximum ${MAX_URLS} URLs allowed`);
    return;
  }

  const newRow = document.createElement('div');
  newRow.className = 'url-row';
  newRow.innerHTML = `
    <input type="url" name="url" placeholder="https://example.com/page" required>
    <input type="text" name="label" placeholder="Label (optional)">
    <button type="button" class="remove-btn" onclick="removeRow(this)">-</button>
  `;

  container.appendChild(newRow);
  updateRemoveButtons();

  if (rows.length + 1 >= MAX_URLS) {
    document.getElementById('add-url-btn').disabled = true;
  }
}

function removeRow(button) {
  const container = document.getElementById('url-inputs');
  const rows = container.querySelectorAll('.url-row');

  if (rows.length > 1) {
    button.closest('.url-row').remove();
    updateRemoveButtons();
    document.getElementById('add-url-btn').disabled = false;
  }
}

function updateRemoveButtons() {
  const rows = document.querySelectorAll('#url-inputs .url-row');
  rows.forEach(row => {
    const btn = row.querySelector('.remove-btn');
    btn.disabled = rows.length <= 1;
  });
}

// ============================================
// Shared UI Functions
// ============================================

function getScoreClass(score) {
  if (score >= 80) return 'score-high';
  if (score >= 40) return 'score-medium';
  return 'score-low';
}

function showLoading(text = 'Analyzing pages...') {
  document.getElementById('loading').classList.remove('hidden');
  document.getElementById('loading-text').textContent = text;
  document.getElementById('results').classList.add('hidden');
  document.getElementById('error').classList.add('hidden');
}

function hideLoading() {
  document.getElementById('loading').classList.add('hidden');
  document.getElementById('crawl-progress').classList.add('hidden');
}

function showError(message) {
  hideLoading();
  document.getElementById('error').classList.remove('hidden');
  document.getElementById('error-message').textContent = message;
}

function showResults(data) {
  hideLoading();
  document.getElementById('results').classList.remove('hidden');

  // Hide Phase 2 specific elements
  document.getElementById('definitions-used').classList.add('hidden');
  document.getElementById('crawl-info').classList.add('hidden');

  // Render coverage grid
  const coverageGrid = document.getElementById('coverage-grid');
  const allStages = ['Trigger', 'Consider', 'Search/Choose', 'Buy'];

  coverageGrid.innerHTML = allStages.map(stage => {
    const isCovered = data.summary.covered_stages.includes(stage);
    return `<span class="stage-badge ${isCovered ? 'covered' : 'missing'}">${stage}</span>`;
  }).join('');

  // Coverage text
  const coverageText = document.getElementById('coverage-text');
  const covered = data.summary.covered_stages.length;
  const total = allStages.length;
  coverageText.textContent = `Your content covers ${covered} of ${total} purchase stages (${data.summary.coverage_percentage}%). ${
    data.summary.missing_stages.length > 0
      ? `Missing: ${data.summary.missing_stages.join(', ')}`
      : 'Full coverage achieved!'
  }`;

  // Render results table
  const tbody = document.getElementById('results-body');
  tbody.innerHTML = data.results.map(result => {
    if (result.error) {
      return `
        <tr class="error-row">
          <td>
            <span class="page-label">${result.label}</span>
            <span class="page-url">${result.url}</span>
          </td>
          <td colspan="4">Error: ${result.error}</td>
        </tr>
      `;
    }

    return `
      <tr>
        <td>
          <span class="page-label">${result.label}</span>
          <span class="page-url">${result.url}</span>
        </td>
        <td class="score-cell ${getScoreClass(result.ct_score)}">${result.ct_score}</td>
        <td class="score-cell ${getScoreClass(result.bv_score)}">${result.bv_score}</td>
        <td class="stage-cell">${result.stage}</td>
        <td class="${result.aligned ? 'status-aligned' : 'status-misaligned'}">
          ${result.aligned ? 'Aligned' : 'Misaligned'}
        </td>
      </tr>
    `;
  }).join('');

  // Render details
  const detailsSection = document.getElementById('details-section');
  detailsSection.innerHTML = data.results
    .filter(r => !r.error)
    .map(result => `
      <div class="detail-card">
        <h4>${result.label}</h4>
        <p><strong>CT Analysis:</strong> ${result.ct_reasoning}</p>
        <p><strong>BV Analysis:</strong> ${result.bv_reasoning}</p>
      </div>
    `).join('');
}

async function analyzeUrls(payload) {
  const response = await fetch('/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Analysis failed');
  }

  return response.json();
}

// ============================================
// Phase 2: Analyze Sites API
// ============================================

async function analyzeSites(payload) {
  const response = await fetch('/analyze-sites', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Analysis failed');
  }

  return response.json();
}

// Render coverage matrix
function renderCoverageMatrix(matrix) {
  const stages = ['Trigger', 'Consider', 'Search/Choose', 'Buy'];
  const entities = Object.keys(matrix);

  let html = '<div class="matrix-header"><div class="matrix-cell entity-cell"></div>';
  stages.forEach(stage => {
    html += `<div class="matrix-cell stage-header">${stage}</div>`;
  });
  html += '</div>';

  entities.forEach(entity => {
    const displayName = entity === 'you' ? 'You' : entity;
    html += `<div class="matrix-row"><div class="matrix-cell entity-cell">${displayName}</div>`;
    stages.forEach(stage => {
      const data = matrix[entity][stage];
      const strengthClass = `strength-${data.strength}`;
      const dots = data.strength === 'strong' ? '●●●' :
                   data.strength === 'moderate' ? '●●' :
                   data.strength === 'weak' ? '●' : '○';
      html += `<div class="matrix-cell ${strengthClass}" title="${data.score}">${dots}</div>`;
    });
    html += '</div>';
  });

  document.getElementById('matrix-grid').innerHTML = html;
  document.getElementById('coverage-matrix').classList.remove('hidden');
}

// Render insights panel
function renderInsightsPanel(insights) {
  const panel = document.getElementById('insights-panel');

  if (insights.opportunities.length === 0 && insights.threats.length === 0 && insights.strengths.length === 0) {
    panel.classList.add('hidden');
    return;
  }

  let html = '';

  if (insights.opportunities.length > 0) {
    html += '<div class="insight-section opportunities"><h4>Opportunities</h4><ul>';
    insights.opportunities.forEach(item => {
      html += `<li>${item}</li>`;
    });
    html += '</ul></div>';
  }

  if (insights.threats.length > 0) {
    html += '<div class="insight-section threats"><h4>Threats</h4><ul>';
    insights.threats.forEach(item => {
      html += `<li>${item}</li>`;
    });
    html += '</ul></div>';
  }

  if (insights.strengths.length > 0) {
    html += '<div class="insight-section strengths"><h4>Strengths</h4><ul>';
    insights.strengths.forEach(item => {
      html += `<li>${item}</li>`;
    });
    html += '</ul></div>';
  }

  document.getElementById('insights-panel').innerHTML = '<h3>Competitive Insights</h3>' + html;
  panel.classList.remove('hidden');
}

// Render competitor results tables
function renderCompetitorResults(competitorResults) {
  const container = document.getElementById('competitor-results');

  if (competitorResults.length === 0) {
    container.innerHTML = '';
    return;
  }

  let html = '';

  competitorResults.forEach(competitor => {
    const crawlInfo = competitor.pages_discovered
      ? `<p class="crawl-source">Discovered ${competitor.pages_discovered} pages via ${competitor.crawl_source || 'crawl'}</p>`
      : '';

    html += `
      <div class="competitor-results-section">
        <h3>${competitor.competitor_name} Results</h3>
        ${crawlInfo}
        <div class="results-table-wrapper">
          <table class="results-table">
            <thead>
              <tr>
                <th>Page</th>
                <th>CT Score</th>
                <th>BV Score</th>
                <th>Stage</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${competitor.pages.map(result => {
                if (result.error) {
                  return `
                    <tr class="error-row">
                      <td>
                        <span class="page-label">${result.label}</span>
                        <span class="page-url">${result.url}</span>
                      </td>
                      <td colspan="4">Error: ${result.error}</td>
                    </tr>
                  `;
                }
                return `
                  <tr>
                    <td>
                      <span class="page-label">${result.label}</span>
                      <span class="page-url">${result.url}</span>
                    </td>
                    <td class="score-cell ${getScoreClass(result.ct_score)}">${result.ct_score}</td>
                    <td class="score-cell ${getScoreClass(result.bv_score)}">${result.bv_score}</td>
                    <td class="stage-cell">${result.stage}</td>
                    <td class="${result.aligned ? 'status-aligned' : 'status-misaligned'}">
                      ${result.aligned ? 'Aligned' : 'Misaligned'}
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  });

  container.innerHTML = html;
}

// Show comparison results (Phase 1 and Phase 2)
function showComparisonResults(data, isPhase2 = false) {
  hideLoading();
  document.getElementById('results').classList.remove('hidden');

  // Get results array (different structure for Phase 2)
  const yourResults = isPhase2 ? data.your_results.pages : data.your_results;

  // Show/hide Phase 2 specific elements
  if (isPhase2 && data.definitions_used) {
    const defsUsed = document.getElementById('definitions-used');
    defsUsed.classList.remove('hidden');

    document.getElementById('ct-used-badge').textContent = data.definitions_used.ct_configured ? 'CT: Custom' : 'CT: Default';
    document.getElementById('ct-used-badge').classList.toggle('context-custom', data.definitions_used.ct_configured);

    document.getElementById('bv-used-badge').textContent = data.definitions_used.bv_configured ? 'BV: Custom' : 'BV: Default';
    document.getElementById('bv-used-badge').classList.toggle('context-custom', data.definitions_used.bv_configured);

    // Show crawl info
    const crawlInfo = document.getElementById('crawl-info');
    crawlInfo.classList.remove('hidden');
    document.getElementById('your-crawl-info').textContent =
      `Discovered ${data.your_results.pages_discovered} pages from ${data.your_results.site_url} via ${data.your_results.crawl_source}`;
  } else {
    document.getElementById('definitions-used').classList.add('hidden');
    document.getElementById('crawl-info').classList.add('hidden');
  }

  // Render coverage grid
  const coverageGrid = document.getElementById('coverage-grid');
  const allStages = ['Trigger', 'Consider', 'Search/Choose', 'Buy'];

  coverageGrid.innerHTML = allStages.map(stage => {
    const isCovered = data.summary.your_covered_stages.includes(stage);
    return `<span class="stage-badge ${isCovered ? 'covered' : 'missing'}">${stage}</span>`;
  }).join('');

  // Coverage text
  const coverageText = document.getElementById('coverage-text');
  const covered = data.summary.your_covered_stages.length;
  const total = allStages.length;
  coverageText.textContent = `Your content covers ${covered} of ${total} purchase stages. ${
    data.summary.your_missing_stages.length > 0
      ? `Missing: ${data.summary.your_missing_stages.join(', ')}`
      : 'Full coverage achieved!'
  }`;

  // Render coverage matrix
  renderCoverageMatrix(data.coverage_matrix);

  // Render insights
  renderInsightsPanel(data.insights);

  // Render your results table
  const tbody = document.getElementById('results-body');
  tbody.innerHTML = yourResults.map(result => {
    if (result.error) {
      return `
        <tr class="error-row">
          <td>
            <span class="page-label">${result.label}</span>
            <span class="page-url">${result.url}</span>
          </td>
          <td colspan="4">Error: ${result.error}</td>
        </tr>
      `;
    }

    return `
      <tr>
        <td>
          <span class="page-label">${result.label}</span>
          <span class="page-url">${result.url}</span>
        </td>
        <td class="score-cell ${getScoreClass(result.ct_score)}">${result.ct_score}</td>
        <td class="score-cell ${getScoreClass(result.bv_score)}">${result.bv_score}</td>
        <td class="stage-cell">${result.stage}</td>
        <td class="${result.aligned ? 'status-aligned' : 'status-misaligned'}">
          ${result.aligned ? 'Aligned' : 'Misaligned'}
        </td>
      </tr>
    `;
  }).join('');

  // Render details for your pages
  const detailsSection = document.getElementById('details-section');
  detailsSection.innerHTML = '<h3>Your Pages - Details</h3>' + yourResults
    .filter(r => !r.error)
    .map(result => `
      <div class="detail-card">
        <h4>${result.label}</h4>
        <p><strong>CT Analysis:</strong> ${result.ct_reasoning}</p>
        <p><strong>BV Analysis:</strong> ${result.bv_reasoning}</p>
      </div>
    `).join('');

  // Render competitor results
  renderCompetitorResults(data.competitor_results);

  // Show export button
  document.getElementById('export-btn').classList.remove('hidden');
}

// Export analysis data as JSON
function exportJSON() {
  if (!lastAnalysisData) return;

  const dataStr = JSON.stringify(lastAnalysisData, null, 2);
  const blob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = `seo-analysis-${new Date().toISOString().split('T')[0]}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// Reset UI elements
function resetUI() {
  document.getElementById('coverage-matrix').classList.add('hidden');
  document.getElementById('insights-panel').classList.add('hidden');
  document.getElementById('competitor-results').innerHTML = '';
  document.getElementById('export-btn').classList.add('hidden');
  document.getElementById('definitions-used').classList.add('hidden');
  document.getElementById('crawl-info').classList.add('hidden');
}

// ============================================
// Form Event Listeners
// ============================================

// Phase 1: URL form submission
document.getElementById('url-form').addEventListener('submit', async (e) => {
  e.preventDefault();

  // Collect your pages (from the main url-inputs section only)
  const urlInputsContainer = document.getElementById('url-inputs');
  const yourRows = urlInputsContainer.querySelectorAll('.url-row');
  const yourPages = [];

  yourRows.forEach(row => {
    const url = row.querySelector('input[name="url"]').value.trim();
    const label = row.querySelector('input[name="label"]').value.trim();
    if (url) {
      yourPages.push({ url, label: label || undefined });
    }
  });

  if (yourPages.length === 0) {
    alert('Please enter at least one URL');
    return;
  }

  // Collect competitors
  const competitors = collectCompetitors();

  // Build payload based on whether we have competitors
  let payload;
  const hasCompetitors = competitors.length > 0;

  if (hasCompetitors) {
    payload = { your_pages: yourPages, competitors };
  } else {
    payload = { pages: yourPages };
  }

  const analyzeBtn = document.getElementById('analyze-btn');
  analyzeBtn.disabled = true;

  showLoading('Analyzing pages...');
  resetUI();

  try {
    const data = await analyzeUrls(payload);
    lastAnalysisData = data;

    if (hasCompetitors) {
      showComparisonResults(data, false);
    } else {
      showResults(data);
    }
  } catch (error) {
    showError(error.message);
  } finally {
    analyzeBtn.disabled = false;
  }
});

// Phase 2: Sites form submission
document.getElementById('sites-form').addEventListener('submit', async (e) => {
  e.preventDefault();

  const yourSite = document.getElementById('your-site').value.trim();
  if (!yourSite) {
    alert('Please enter your website URL');
    return;
  }

  const competitors = collectSiteCompetitors();
  const maxPages = parseInt(document.getElementById('max-pages').value) || 10;

  const payload = {
    your_site: yourSite,
    competitor_sites: competitors,
    crawl_options: {
      max_pages: maxPages
    }
  };

  const analyzeBtn = document.getElementById('analyze-sites-btn');
  analyzeBtn.disabled = true;

  showLoading('Crawling and analyzing sites... This may take a few minutes.');
  document.getElementById('crawl-progress').classList.remove('hidden');
  resetUI();

  try {
    const data = await analyzeSites(payload);
    lastAnalysisData = data;
    showComparisonResults(data, true);
  } catch (error) {
    showError(error.message);
  } finally {
    analyzeBtn.disabled = false;
  }
});

// ============================================
// Phase 3: Intelligence Competitor Management
// ============================================

function addIntelCompetitor() {
  if (intelCompetitorCount >= MAX_INTEL_COMPETITORS) {
    alert(`Maximum ${MAX_INTEL_COMPETITORS} competitors allowed`);
    return;
  }

  intelCompetitorCount++;
  const container = document.getElementById('intel-extra-competitors');
  const section = document.createElement('div');
  section.className = 'site-input-group intel-competitor-row';
  section.dataset.index = intelCompetitorCount;
  section.innerHTML = `
    <div class="competitor-header">
      <label>Competitor ${intelCompetitorCount}</label>
      <button type="button" class="remove-competitor-btn" onclick="removeIntelCompetitor(this)">Remove</button>
    </div>
    <input type="text" class="intel-comp-name" placeholder="Competitor Name">
    <input type="url" class="intel-comp-url" placeholder="https://competitor${intelCompetitorCount}.com">
  `;
  container.appendChild(section);
  updateIntelCompetitorButton();
}

function removeIntelCompetitor(button) {
  const row = button.closest('.intel-competitor-row');
  row.remove();
  intelCompetitorCount--;
  updateIntelCompetitorButton();
}

function updateIntelCompetitorButton() {
  const btn = document.getElementById('add-intel-competitor-btn');
  btn.disabled = intelCompetitorCount >= MAX_INTEL_COMPETITORS;
}

function collectIntelCompetitors() {
  const competitors = [];
  const rows = document.querySelectorAll('.intel-competitor-row');

  rows.forEach(row => {
    const name = row.querySelector('.intel-comp-name').value.trim();
    const url = row.querySelector('.intel-comp-url').value.trim();
    if (url) {
      competitors.push({ name: name || new URL(url).hostname, url });
    }
  });

  return competitors;
}

// ============================================
// Phase 3: Progress Polling
// ============================================

function updateIntelProgress(status) {
  for (let step = 1; step <= 3; step++) {
    const stepData = status.steps[String(step)];
    const stepEl = document.getElementById(`intel-step-${step}`);
    const statusEl = document.getElementById(`intel-step-${step}-status`);
    const iconEl = stepEl.querySelector('.step-icon');

    // Remove old state classes
    stepEl.classList.remove('step-pending', 'step-in-progress', 'step-complete');

    if (stepData.status === 'complete') {
      stepEl.classList.add('step-complete');
      iconEl.innerHTML = '&#10003;';
      statusEl.textContent = stepData.detail || 'Complete';
    } else if (stepData.status === 'in_progress') {
      stepEl.classList.add('step-in-progress');
      iconEl.innerHTML = '&#8635;';
      statusEl.textContent = stepData.detail || `In progress (${stepData.progress || 0}%)`;
    } else {
      stepEl.classList.add('step-pending');
      iconEl.innerHTML = '&#9675;';
      statusEl.textContent = 'Pending';
    }
  }
}

async function pollIntelStatus(analysisId) {
  try {
    const response = await fetch(`/api/phase3/status/${analysisId}`);
    if (!response.ok) return;

    const status = await response.json();
    updateIntelProgress(status);

    // Check if all steps are complete
    if (status.status === 'complete') {
      clearInterval(intelPollingInterval);
      intelPollingInterval = null;

      // Load and display results
      const resultsResponse = await fetch(`/api/phase3/results/${analysisId}`);
      if (resultsResponse.ok) {
        const results = await resultsResponse.json();
        showIntelResults(analysisId, results);
      }
    }

    // Check for failure
    if (status.status === 'failed') {
      clearInterval(intelPollingInterval);
      intelPollingInterval = null;
      showError(`Analysis failed: ${status.error || 'Unknown error'}`);
      document.getElementById('intel-progress').classList.add('hidden');
    }
  } catch (error) {
    console.error('Polling error:', error);
  }
}

// ============================================
// Phase 3: Dashboard Results Display
// ============================================

let dashExpandedBrief = 0;

function switchDashTab(tabId) {
  // Update tab buttons
  document.querySelectorAll('.dash-tab').forEach(tab => {
    tab.classList.toggle('active', tab.dataset.tab === tabId);
  });

  // Show/hide tab content
  document.querySelectorAll('.dash-tab-content').forEach(content => {
    content.classList.add('hidden');
  });
  document.getElementById(`dash-tab-${tabId}`).classList.remove('hidden');
}

function getDashScoreColor(score) {
  if (score >= 70) return '#1a7a3a';
  if (score >= 40) return '#b8860b';
  if (score >= 1) return '#c53030';
  return '#94a3b8';
}

function getDashScoreLabel(score) {
  if (score >= 70) return 'Strong';
  if (score >= 40) return 'Moderate';
  if (score >= 1) return 'Weak';
  return 'Missing';
}

function getDashScoreClass(score) {
  if (score >= 70) return 'dash-score-strong';
  if (score >= 40) return 'dash-score-moderate';
  if (score >= 1) return 'dash-score-weak';
  return 'dash-score-missing';
}

function getDashStrengthScore(strength) {
  if (strength === 'strong') return 70;
  if (strength === 'moderate') return 40;
  if (strength === 'weak') return 1;
  return 0;
}

function toggleBrief(index) {
  const cards = document.querySelectorAll('.dash-brief-card');
  cards.forEach((card, i) => {
    if (i === index) {
      card.classList.toggle('expanded');
    } else {
      card.classList.remove('expanded');
    }
  });
}

function showIntelResults(analysisId, results) {
  document.getElementById('intel-progress').classList.add('hidden');
  document.getElementById('intel-results').classList.remove('hidden');
  window._lastBriefsAnalysisId = analysisId;

  // Determine user domain and competitor domains
  const config = results.status?.config || {};
  const brands = results.brand_profiles?.brands || {};
  const brandContent = results.content_analysis?.brand_content || {};
  const themeGaps = results.theme_gaps || {};
  const briefs = results.content_briefs?.briefs || [];

  const domains = Object.keys(brands);
  let userDomain = domains[0] || '';
  if (config.your_site) {
    try { userDomain = new URL(config.your_site).hostname; } catch {}
  }
  const competitorDomains = domains.filter(d => d !== userDomain);

  // Set header comparison text
  const userShort = userDomain.replace('www.', '');
  const compShort = competitorDomains.map(d => d.replace('www.', '')).join(', ');
  document.getElementById('dash-comparison').textContent = `${userShort} vs ${compShort}`;

  // Set briefs count
  document.getElementById('dash-briefs-count').textContent = briefs.length;

  // Build sites data for coverage grid
  const stages = ['Trigger', 'Consider', 'Search/Choose', 'Buy'];
  const sites = [];

  // User site
  const userContent = brandContent[userDomain];
  const userStages = {};
  stages.forEach(stage => {
    const coverage = userContent?.stage_coverage?.[stage];
    userStages[stage] = coverage?.avg_ct || 0;
  });
  sites.push({
    name: userDomain.replace('www.', ''),
    label: 'You',
    stages: userStages,
    isYou: true
  });

  // Competitor sites
  competitorDomains.forEach(domain => {
    const compContent = brandContent[domain];
    const compStages = {};
    stages.forEach(stage => {
      const coverage = compContent?.stage_coverage?.[stage];
      compStages[stage] = coverage?.avg_ct || 0;
    });
    sites.push({
      name: domain.replace('www.', ''),
      label: 'Competitor',
      stages: compStages,
      isYou: false
    });
  });

  // Render Coverage Overview
  renderDashStageCoverage(sites, stages);

  // Render Stage Gaps
  const stageGaps = themeGaps.stage_gaps || [];
  renderDashStageGaps(stageGaps, stages);

  // Render Content Gaps
  renderDashContentGaps(themeGaps.gaps || [], brands);

  // Render Content Briefs
  renderDashBriefs(briefs);

  // Default to overview tab
  switchDashTab('overview');
}

function renderDashStageCoverage(sites, stages) {
  let html = '<div class="dash-card-label">Stage Coverage Comparison</div>';

  // Funnel header
  html += '<div class="dash-funnel-header"><div></div>';
  stages.forEach(stage => {
    html += `<div class="dash-stage-name">${stage}</div>`;
  });
  html += '</div>';

  // Arrow
  html += '<div class="dash-funnel-arrow"><div></div><div class="dash-arrow-line"></div></div>';

  // Site rows
  sites.forEach((site, si) => {
    html += '<div class="dash-site-row">';
    // Label
    html += `<div class="dash-site-label">
      <div class="dash-site-dot" style="background: ${si === 0 ? '#1e293b' : '#94a3b8'}"></div>
      <div>
        <div class="dash-site-name" style="color: ${si === 0 ? '#0f172a' : '#64748b'}">${site.label}</div>
        <div class="dash-site-domain">${site.name}</div>
      </div>
    </div>`;

    // Stage scores
    stages.forEach(stage => {
      const score = site.stages[stage] || 0;
      const scoreClass = getDashScoreClass(score);
      const label = getDashScoreLabel(score);

      html += `<div class="${scoreClass}"><div class="dash-score-cell">
        <div class="dash-score-circle">
          <span>${score > 0 ? score : '—'}</span>
        </div>
        <span class="dash-score-label">${label}</span>
      </div></div>`;
    });
    html += '</div>';
  });

  // Legend
  html += `<div class="dash-legend">
    <div class="dash-legend-item"><div class="dash-legend-dot" style="background: #1a7a3a"></div>Strong (70+)</div>
    <div class="dash-legend-item"><div class="dash-legend-dot" style="background: #b8860b"></div>Moderate (40-69)</div>
    <div class="dash-legend-item"><div class="dash-legend-dot" style="background: #c53030"></div>Weak (1-39)</div>
    <div class="dash-legend-item"><div class="dash-legend-dot" style="background: #94a3b8"></div>Missing</div>
  </div>`;

  document.getElementById('dash-stage-coverage').innerHTML = html;
}

function renderDashStageGaps(stageGaps, stages) {
  let html = '<div class="dash-card-label">Stage-by-Stage Gaps</div>';
  html += '<div class="dash-stage-gaps-grid">';

  // Use all 4 stages, filling from stageGaps data
  stages.forEach(stage => {
    const gap = stageGaps.find(g => g.stage === stage);
    const yourStrength = gap ? gap.your_strength : 'missing';
    const compStrength = gap ? gap.competitor_strength : 'missing';
    const priority = gap ? gap.priority : 'Low';
    const priorityClass = `dash-priority dash-priority-${priority.toLowerCase()}`;

    const yourScore = getDashStrengthScore(yourStrength);
    const compScore = getDashStrengthScore(compStrength);

    html += `<div class="dash-stage-gap-card">
      <div class="dash-stage-gap-header">
        <span class="dash-stage-gap-name">${stage}</span>
        <span class="${priorityClass}">${priority.toUpperCase()}</span>
      </div>
      <div>
        <div class="dash-gap-row">
          <span class="dash-gap-side-label">You</span>
          <span class="dash-gap-side-value" style="color: ${getDashScoreColor(yourScore)}">${yourStrength.charAt(0).toUpperCase() + yourStrength.slice(1)}</span>
        </div>
        <div class="dash-gap-row">
          <span class="dash-gap-side-label">Competitor</span>
          <span class="dash-gap-side-value" style="color: ${getDashScoreColor(compScore)}">${compStrength.charAt(0).toUpperCase() + compStrength.slice(1)}</span>
        </div>
      </div>
    </div>`;
  });

  html += '</div>';
  document.getElementById('dash-stage-gaps').innerHTML = html;
}

function renderDashContentGaps(gaps, brands) {
  if (!gaps || gaps.length === 0) {
    document.getElementById('dash-gaps-list').innerHTML = '<p style="color: #64748b; text-align: center; padding: 40px;">No content gaps identified.</p>';
    return;
  }

  const priorityOrder = { 'High': 0, 'Medium': 1, 'Low': 2 };
  const sorted = [...gaps].sort((a, b) => (priorityOrder[a.priority] || 2) - (priorityOrder[b.priority] || 2));

  let html = '';
  sorted.forEach(gap => {
    const priorityClass = `dash-priority dash-priority-${gap.priority.toLowerCase()}`;
    const coveredBy = (gap.competitors_covering || []).map(d => {
      const brand = brands[d];
      return (brand?.name || d).replace('www.', '');
    }).join(', ');

    html += `<div class="dash-gap-card">
      <div>
        <div class="dash-gap-badges">
          <span class="${priorityClass}">${gap.priority.toUpperCase()}</span>
          <span class="dash-stage-badge">${gap.stage}</span>
        </div>
        <div class="dash-gap-title">${gap.theme}</div>
        <div class="dash-gap-description">${gap.reason}</div>
      </div>
      ${coveredBy ? `<div class="dash-gap-covered-by">
        <div class="dash-gap-covered-dot"></div>
        <span class="dash-gap-covered-name">${coveredBy}</span>
      </div>` : ''}
    </div>`;
  });

  document.getElementById('dash-gaps-list').innerHTML = html;
}

function renderDashBriefs(briefs) {
  if (!briefs || briefs.length === 0) {
    document.getElementById('dash-briefs-list').innerHTML = '<p style="color: #64748b; text-align: center; padding: 40px;">No content briefs generated.</p>';
    return;
  }

  const priorityOrder = { 'High': 0, 'Medium': 1, 'Low': 2 };
  const sorted = [...briefs].sort((a, b) => (priorityOrder[a.priority] || 2) - (priorityOrder[b.priority] || 2));

  let html = '';
  sorted.forEach((brief, index) => {
    const ct = brief.recommended_ct_bv?.ct || 0;
    const bv = brief.recommended_ct_bv?.bv || 0;
    const priorityClass = `dash-priority dash-priority-${brief.priority.toLowerCase()}`;
    const isExpanded = index === 0;

    const coverItems = (brief.competitor_coverage?.what_they_cover || [])
      .map(item => `<div class="dash-brief-cover-item"><span style="color: #cbd5e1; font-size: 14px;">&#9675;</span>${item}</div>`).join('');
    const missItems = (brief.competitor_coverage?.what_they_miss || [])
      .map(item => `<div class="dash-brief-cover-item"><span style="color: #b8860b; font-size: 8px;">&#9679;</span>${item}</div>`).join('');
    const sections = (brief.suggested_sections || [])
      .map((s, i) => `<div class="dash-brief-section-item"><span class="dash-brief-section-num">${i + 1}.</span><span class="dash-brief-section-text">${s}</span></div>`).join('');

    html += `<div class="dash-brief-card${isExpanded ? ' expanded' : ''}">
      <button class="dash-brief-header" onclick="toggleBrief(${index})">
        <div class="dash-brief-number">${index + 1}</div>
        <div style="flex: 1; min-width: 0;">
          <div class="dash-brief-title">${brief.target_theme}</div>
          <div class="dash-brief-meta">
            <span class="${priorityClass}">${brief.priority.toUpperCase()}</span>
            <span class="dash-stage-badge">${brief.target_stage}</span>
            <span class="dash-brief-ct-bv">CT ${ct} · BV ${bv}</span>
          </div>
        </div>
        <svg class="dash-brief-chevron" width="20" height="20" viewBox="0 0 20 20" fill="none">
          <path d="M5 7.5L10 12.5L15 7.5" stroke="#94a3b8" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </button>

      <div class="dash-brief-body">
        <div class="dash-brief-question">
          <div class="dash-brief-question-label">Consumer Question</div>
          <div class="dash-brief-question-text">${brief.consumer_question}</div>
        </div>

        <div class="dash-brief-grid">
          <div>
            <div class="dash-brief-field-label">Content Angle</div>
            <div class="dash-brief-field-text">${brief.content_angle}</div>
          </div>
          <div>
            <div class="dash-brief-field-label">Your Differentiator</div>
            <div class="dash-brief-field-text">${brief.differentiator}</div>
          </div>
        </div>

        <div class="dash-brief-coverage">
          <div class="dash-brief-cover-col left">
            <div class="dash-brief-cover-label">What competitors cover</div>
            ${coverItems}
          </div>
          <div class="dash-brief-cover-col right">
            <div class="dash-brief-cover-label">What they miss &#10022;</div>
            ${missItems}
          </div>
        </div>

        <div>
          <div class="dash-brief-sections-label">Suggested Article Sections</div>
          ${sections}
        </div>
      </div>
    </div>`;
  });

  document.getElementById('dash-briefs-list').innerHTML = html;
}

async function exportBriefsMarkdown() {
  const analysisId = window._lastBriefsAnalysisId;
  if (!analysisId) return;

  try {
    const a = document.createElement('a');
    a.href = `/api/phase3/briefs/${analysisId}`;
    a.download = `content-briefs-${analysisId}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } catch (error) {
    console.error('Export failed:', error);
    alert('Failed to export briefs');
  }
}

// ============================================
// Phase 3: Form Submission
// ============================================

document.getElementById('intelligence-form').addEventListener('submit', async (e) => {
  e.preventDefault();

  const yourSite = document.getElementById('intel-your-site').value.trim();
  if (!yourSite) {
    alert('Please enter your website URL');
    return;
  }

  const competitors = collectIntelCompetitors();
  if (competitors.length === 0) {
    alert('At least 1 competitor is required');
    return;
  }

  const payload = {
    your_site: yourSite,
    competitors
  };

  const btn = document.getElementById('start-intelligence-btn');
  btn.disabled = true;

  // Hide input, show progress
  document.getElementById('intelligence-input-section').classList.add('hidden');
  document.getElementById('intel-progress').classList.remove('hidden');
  document.getElementById('intel-results').classList.add('hidden');
  document.getElementById('error').classList.add('hidden');

  try {
    const response = await fetch('/api/phase3/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error || 'Failed to start analysis');
    }

    const data = await response.json();
    document.getElementById('intel-analysis-id').textContent = `Analysis ID: ${data.analysis_id}`;

    // Start polling for status
    intelPollingInterval = setInterval(() => pollIntelStatus(data.analysis_id), 2000);

  } catch (error) {
    showError(error.message);
    document.getElementById('intel-progress').classList.add('hidden');
    document.getElementById('intelligence-input-section').classList.remove('hidden');
  } finally {
    btn.disabled = false;
  }
});
