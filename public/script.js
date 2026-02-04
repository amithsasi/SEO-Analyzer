const MAX_URLS = 5;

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
  const rows = document.querySelectorAll('.url-row');
  rows.forEach(row => {
    const btn = row.querySelector('.remove-btn');
    btn.disabled = rows.length <= 1;
  });
}

function getScoreClass(score) {
  if (score >= 80) return 'score-high';
  if (score >= 40) return 'score-medium';
  return 'score-low';
}

function showLoading() {
  document.getElementById('loading').classList.remove('hidden');
  document.getElementById('results').classList.add('hidden');
  document.getElementById('error').classList.add('hidden');
}

function hideLoading() {
  document.getElementById('loading').classList.add('hidden');
}

function showError(message) {
  hideLoading();
  document.getElementById('error').classList.remove('hidden');
  document.getElementById('error-message').textContent = message;
}

function showResults(data) {
  hideLoading();
  document.getElementById('results').classList.remove('hidden');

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

async function analyzeUrls(pages) {
  const response = await fetch('/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pages })
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Analysis failed');
  }

  return response.json();
}

document.getElementById('url-form').addEventListener('submit', async (e) => {
  e.preventDefault();

  const rows = document.querySelectorAll('.url-row');
  const pages = [];

  rows.forEach(row => {
    const url = row.querySelector('input[name="url"]').value.trim();
    const label = row.querySelector('input[name="label"]').value.trim();
    if (url) {
      pages.push({ url, label: label || undefined });
    }
  });

  if (pages.length === 0) {
    alert('Please enter at least one URL');
    return;
  }

  const analyzeBtn = document.getElementById('analyze-btn');
  analyzeBtn.disabled = true;

  showLoading();

  try {
    const data = await analyzeUrls(pages);
    showResults(data);
  } catch (error) {
    showError(error.message);
  } finally {
    analyzeBtn.disabled = false;
  }
});
