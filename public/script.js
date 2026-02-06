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
// Phase 3: Results Display
// ============================================

function showIntelResults(analysisId, results) {
  document.getElementById('intel-progress').classList.add('hidden');
  document.getElementById('intel-results').classList.remove('hidden');
  document.getElementById('intel-results-id').textContent = `Analysis ID: ${analysisId}`;

  // Render brand profiles
  if (!results.brand_profiles || !results.brand_profiles.brands) {
    document.getElementById('intel-brands-grid').innerHTML = '<p>No brand profiles available.</p>';
  } else {
    renderIntelBrandProfiles(results.brand_profiles.brands);
  }

  // Render stage coverage comparison from content analysis
  if (results.content_analysis && results.content_analysis.brand_content) {
    renderIntelStageCoverage(results.content_analysis.brand_content);
  }

  // Render theme gaps
  if (results.theme_gaps) {
    renderThemeGaps(results.theme_gaps.gaps || []);
    renderStageGaps(results.theme_gaps.stage_gaps || []);
  }

  // Render content briefs
  if (results.content_briefs && results.content_briefs.briefs) {
    renderContentBriefs(results.content_briefs.briefs);
    // Store for export
    window._lastBriefsAnalysisId = analysisId;
  }
}

function renderIntelBrandProfiles(brands) {
  let html = '';

  for (const [domain, profile] of Object.entries(brands)) {
    const valueProps = (profile.value_props || []).map(v => `<span class="tag">${v}</span>`).join('');
    const keyTerms = (profile.key_terms || []).map(t => `<span class="tag tag-term">${t}</span>`).join('');
    const errorBanner = profile.error ? `<div class="brand-error">Error: ${profile.error}</div>` : '';

    html += `
      <div class="brand-card">
        ${errorBanner}
        <h4 class="brand-domain">${domain}</h4>
        <p class="brand-name">${profile.name || domain}</p>
        <div class="brand-field">
          <strong>Positioning:</strong>
          <span>${profile.positioning || 'N/A'}</span>
        </div>
        <div class="brand-field">
          <strong>Industry:</strong>
          <span>${profile.industry || 'N/A'}</span>
        </div>
        <div class="brand-field">
          <strong>Target Audience:</strong>
          <span>${profile.target_audience || 'N/A'}</span>
        </div>
        <div class="brand-field">
          <strong>Value Propositions:</strong>
          <div class="tag-list">${valueProps || 'N/A'}</div>
        </div>
        <div class="brand-field">
          <strong>Key Terms:</strong>
          <div class="tag-list">${keyTerms || 'N/A'}</div>
        </div>
        <div class="brand-meta">
          <span>Pages crawled: ${profile.pages_crawled || 0}</span>
        </div>
      </div>
    `;
  }

  document.getElementById('intel-brands-grid').innerHTML = html;
}

function renderIntelStageCoverage(brandContent) {
  const stages = ['Trigger', 'Consider', 'Search/Choose', 'Buy'];
  const domains = Object.keys(brandContent);

  let html = '<div class="matrix-header"><div class="matrix-cell entity-cell"></div>';
  stages.forEach(stage => {
    html += `<div class="matrix-cell stage-header">${stage}</div>`;
  });
  html += '</div>';

  domains.forEach(domain => {
    const coverage = brandContent[domain].stage_coverage || {};
    html += `<div class="matrix-row"><div class="matrix-cell entity-cell">${domain}</div>`;
    stages.forEach(stage => {
      const data = coverage[stage] || { strength: 'missing', count: 0, avg_ct: 0 };
      const strengthClass = `strength-${data.strength}`;
      const dots = data.strength === 'strong' ? '●●●' :
                   data.strength === 'moderate' ? '●●' :
                   data.strength === 'weak' ? '●' : '○';
      const title = `${data.count} pages, avg CT: ${data.avg_ct}`;
      html += `<div class="matrix-cell ${strengthClass}" title="${title}">${dots}</div>`;
    });
    html += '</div>';
  });

  document.getElementById('intel-stage-matrix').innerHTML = html;
  document.getElementById('intel-stage-coverage').classList.remove('hidden');
}

function renderThemeGaps(gaps) {
  if (!gaps || gaps.length === 0) {
    document.getElementById('intel-content-gaps').classList.add('hidden');
    return;
  }

  // Sort by priority: High first, then Medium, then Low
  const priorityOrder = { 'High': 0, 'Medium': 1, 'Low': 2 };
  const sorted = [...gaps].sort((a, b) => (priorityOrder[a.priority] || 2) - (priorityOrder[b.priority] || 2));

  let html = '';
  sorted.forEach(gap => {
    const priorityClass = `priority-${gap.priority.toLowerCase()}`;
    const competitors = (gap.competitors_covering || []).join(', ');

    html += `
      <div class="gap-card">
        <div class="gap-card-header">
          <span class="priority-badge ${priorityClass}">${gap.priority}</span>
          <span class="gap-stage-badge">${gap.stage}</span>
        </div>
        <h4 class="gap-theme">${gap.theme}</h4>
        <p class="gap-reason">${gap.reason}</p>
        ${competitors ? `<p class="gap-competitors"><strong>Covered by:</strong> ${competitors}</p>` : ''}
      </div>
    `;
  });

  document.getElementById('intel-gaps-list').innerHTML = html;
  document.getElementById('intel-content-gaps').classList.remove('hidden');
}

function renderStageGaps(stageGaps) {
  if (!stageGaps || stageGaps.length === 0) {
    document.getElementById('intel-stage-gaps').classList.add('hidden');
    return;
  }

  const priorityOrder = { 'High': 0, 'Medium': 1, 'Low': 2 };
  const sorted = [...stageGaps].sort((a, b) => (priorityOrder[a.priority] || 2) - (priorityOrder[b.priority] || 2));

  let html = '';
  sorted.forEach(gap => {
    const priorityClass = `priority-${gap.priority.toLowerCase()}`;
    const yourClass = `strength-label-${gap.your_strength}`;
    const compClass = `strength-label-${gap.competitor_strength}`;

    html += `
      <div class="stage-gap-card">
        <div class="stage-gap-header">
          <span class="priority-badge ${priorityClass}">${gap.priority}</span>
          <span class="gap-stage-badge">${gap.stage}</span>
        </div>
        <div class="stage-gap-comparison">
          <div class="stage-gap-side">
            <span class="stage-gap-label">You</span>
            <span class="strength-label ${yourClass}">${gap.your_strength}</span>
          </div>
          <span class="stage-gap-vs">vs</span>
          <div class="stage-gap-side">
            <span class="stage-gap-label">${gap.strongest_competitor}</span>
            <span class="strength-label ${compClass}">${gap.competitor_strength}</span>
          </div>
        </div>
      </div>
    `;
  });

  document.getElementById('intel-stage-gaps-list').innerHTML = html;
  document.getElementById('intel-stage-gaps').classList.remove('hidden');
}

function renderContentBriefs(briefs) {
  if (!briefs || briefs.length === 0) {
    document.getElementById('intel-content-briefs').classList.add('hidden');
    return;
  }

  const priorityOrder = { 'High': 0, 'Medium': 1, 'Low': 2 };
  const sorted = [...briefs].sort((a, b) => (priorityOrder[a.priority] || 2) - (priorityOrder[b.priority] || 2));

  let html = '';
  sorted.forEach((brief, index) => {
    const priorityClass = `priority-${brief.priority.toLowerCase()}`;
    const whatTheyCover = (brief.competitor_coverage.what_they_cover || []).join(', ');
    const whatTheyMiss = (brief.competitor_coverage.what_they_miss || []).join(', ');
    const sections = (brief.suggested_sections || []).map(s => `<li>${s}</li>`).join('');

    html += `
      <div class="brief-card">
        <div class="brief-card-header">
          <span class="brief-number">Brief ${index + 1}</span>
          <span class="priority-badge ${priorityClass}">${brief.priority}</span>
          <span class="gap-stage-badge">${brief.target_stage}</span>
          <span class="brief-ct-bv">CT ${brief.recommended_ct_bv.ct} / BV ${brief.recommended_ct_bv.bv}</span>
        </div>
        <h4 class="brief-theme">${brief.target_theme}</h4>
        <p class="brief-question"><strong>Consumer Question:</strong> ${brief.consumer_question}</p>
        <div class="brief-section">
          <h5>Content Angle</h5>
          <p>${brief.content_angle}</p>
        </div>
        <div class="brief-section">
          <h5>Your Differentiator</h5>
          <p>${brief.differentiator}</p>
        </div>
        <div class="brief-section brief-gap-section">
          <div class="brief-gap-col">
            <h5>What Competitors Cover</h5>
            <p>${whatTheyCover || 'N/A'}</p>
          </div>
          <div class="brief-gap-col">
            <h5>What They Miss</h5>
            <p>${whatTheyMiss || 'N/A'}</p>
          </div>
        </div>
        <div class="brief-section">
          <h5>Suggested Sections</h5>
          <ol class="brief-sections-list">${sections}</ol>
        </div>
      </div>
    `;
  });

  document.getElementById('intel-briefs-list').innerHTML = html;
  document.getElementById('intel-content-briefs').classList.remove('hidden');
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
