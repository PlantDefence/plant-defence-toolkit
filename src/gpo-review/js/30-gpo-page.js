// GPO Review page: file upload, results table and CSV export.

// Reads the chosen files. The same file name loaded again replaces the earlier one.
async function handleGpoUpload(fileList) {
  if (!fileList || !fileList.length) return;
  const files = Array.from(fileList);
  const total = files.length;
  showUploadProgress('reports', `Reading ${total} report${total === 1 ? '' : 's'}…`, 0);
  await yieldToBrowser();
  let added = 0, i = 0;
  for (const f of files) {
    i++;
    try {
      const rep = parseGpoReport(gpoDecode(await f.arrayBuffer()), f.name);
      State.reports = State.reports.filter(r => r.filename !== rep.filename);
      State.reports.push(rep);
      added++;
    } catch (err) {
      console.error('GPO report could not be read:', f.name, err);
    }
    if (i % 3 === 0 || i === total) { showUploadProgress('reports', `Reading reports (${i}/${total})…`, (i / total) * 100); await yieldToBrowser(); }
  }
  clearUploadProgress('reports');
  setSourceLoaded('reports', `${State.reports.length} report(s)`, State.reports.length);
  toast('ok', `Loaded ${added} report${added === 1 ? '' : 's'}`);
  renderGpoAudit();
}

// Every loaded report compared with the current baseline.
function gpoResults() {
  return State.reports.map(rep => {
    const results = gpoEvaluate(rep, State.baseline);
    const stats = { pass: 0, fail: 0, warn: 0, na: 0 };
    results.forEach(r => { stats[r.status] = (stats[r.status] || 0) + 1; });
    return { rep, results, stats };
  });
}

// One table row per system and setting. The KPI tiles follow the filters.
function renderGpoAudit() {
  const all = gpoResults();
  const cnt = document.getElementById('cnt-reports'); if (cnt) cnt.textContent = all.length;
  const bl = document.getElementById('gp-baseline-sum'); if (bl) bl.textContent = gpoBaselineSummary();

  const flat = [];
  all.forEach(({ rep, results }) => results.forEach(r => flat.push({ ...r, filename: rep.filename })));

  const systems = [...new Set(all.map(x => x.rep.system))].sort();
  const sSel = document.getElementById('gp-system');
  if (sSel) {
    const cur = sSel.value;
    sSel.innerHTML = '<option value="">All systems</option>' + systems.map(v => `<option value="${escapeAttr(v)}">${escapeHtml(v)}</option>`).join('');
    sSel.value = cur;
  }

  const q     = (document.getElementById('gp-search')?.value || '').toLowerCase();
  const fSys  = document.getElementById('gp-system')?.value || '';
  const fArea = document.getElementById('gp-area')?.value || '';
  const fStat = document.getElementById('gp-status')?.value || '';
  let visible = flat;
  if (q)     visible = visible.filter(r => [r.system, r.kind, r.areaLabel, r.name, r.baseline, r.actual, r.detail].some(v => (v || '').toString().toLowerCase().includes(q)));
  if (fSys)  visible = visible.filter(r => r.system === fSys);
  if (fArea) visible = visible.filter(r => r.area === fArea);
  if (fStat) visible = visible.filter(r => r.status === fStat);

  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set('gp-kpi-total', new Set(visible.map(r => r.system)).size || '—');
  set('gp-kpi-pass', visible.filter(r => r.status === 'pass').length);
  set('gp-kpi-fail', visible.filter(r => r.status === 'fail').length);
  set('gp-kpi-na', visible.filter(r => r.status === 'na').length);

  const statusPill = (s) => {
    if (s === 'pass') return '<span class="pill ok"><span class="dot"></span>PASS</span>';
    if (s === 'fail') return '<span class="pill crit"><span class="dot"></span>FAIL</span>';
    if (s === 'warn') return '<span class="pill warn"><span class="dot"></span>WARN</span>';
    return '<span class="pill muted"><span class="dot"></span>N/A</span>';
  };
  const pg = paginate('gpa', visible, [q, fSys, fArea, fStat, visible.length, gpoBaselineSummary()].join('|'), 'renderGpoAudit', 'setting results');
  document.getElementById('gp-tbody').innerHTML = pg.pageRows.map(r => `
    <tr class="${r.status === 'fail' ? 'orphan-row' : ''}">
      <td><strong>${escapeHtml(r.system)}</strong></td>
      <td>${escapeHtml(r.kind)}</td>
      <td>${escapeHtml(r.areaLabel)}</td>
      <td>${escapeHtml(r.name)}</td>
      <td>${escapeHtml(r.baseline)}</td>
      <td>${escapeHtml(r.actual || '—')}</td>
      <td>${statusPill(r.status)}</td>
      <td style="font-size:12.5px;color:var(--text)">${escapeHtml(r.detail)}</td>
    </tr>
  `).join('') || `<tr><td colspan="8" class="empty">${
    all.length === 0 ? 'No Group Policy reports loaded yet. Load them on the Data Sources page.'
    : flat.length === 0 ? 'Every setting is switched off on the Baseline page.'
    : 'No results match the current filters.'
  }</td></tr>`;
  pg.renderPager('gp-pager');
}

// Every result for every system, as CSV.
function exportGpoAudit() {
  const all = gpoResults();
  if (!all.length) { alert('No results to export.'); return; }
  const rows = [['System', 'Report', 'Filename', 'Policy area', 'Setting', 'Baseline', 'Effective value', 'Set by GPO', 'Status', 'Detail']];
  all.forEach(({ rep, results }) => results.forEach(r =>
    rows.push([r.system, r.kind, rep.filename, r.areaLabel, r.name, r.baseline, r.actual || '', r.gpo || '', r.status, r.detail || ''])
  ));
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'gpo_review.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}
