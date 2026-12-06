// Switch Review page: file upload, results table and CSV export.
// Reads the chosen files and runs the checks on each one.
async function handleSwitchUpload(fileList) {
  if (!fileList || !fileList.length) return;
  const files = Array.from(fileList);
  const total = files.length;
  showUploadProgress('switches', `Parsing ${total} switch config${total === 1 ? '' : 's'}…`, 0);
  await yieldToBrowser();
  const added = [];
  let i = 0;
  for (const f of files) {
    i++;
    try {
      const text = await f.text();
      const audit = auditSwitchConfig(f.name, text);
      State.switches.push(audit);
      added.push(audit);
    } catch (err) {
      console.error('Switch parse failed:', f.name, err);
    }
    if (i % 5 === 0 || i === total) { showUploadProgress('switches', `Parsing switch configs (${i}/${total})…`, (i / total) * 100); await yieldToBrowser(); }
  }
  clearUploadProgress('switches');
  setSourceLoaded('switches', `${added.length} config(s)`, added.length);
  toast('ok', `Loaded ${added.length} switch config${added.length === 1 ? '' : 's'}`);
  renderSwitchAudit();
}

// One table row per switch and check. The KPI tiles follow the filters.
function renderSwitchAudit() {
  const all = State.switches || [];
  const cntChip = document.getElementById('cnt-switches'); if (cntChip) cntChip.textContent = all.length;

  const flat = [];
  all.forEach(sw => (sw.results || []).forEach(r => flat.push({
    sw,
    hostname: sw.hostname || '—',
    vendor: sw.vendor || '',
    model: sw.model || '',
    version: sw.version || '',
    check: r.name,
    severity: r.severity,
    status: r.status,
    detail: r.detail || ''
  })));

  const vendors = [...new Set(all.map(sw => sw.vendor).filter(Boolean))].sort();
  const vSel = document.getElementById('sw-vendor');
  if (vSel) {
    const cur = vSel.value;
    vSel.innerHTML = '<option value="">All vendors</option>' + vendors.map(v => `<option value="${escapeAttr(v)}">${escapeHtml(v)}</option>`).join('');
    vSel.value = cur;
  }
  const checks = [...new Set(flat.map(r => r.check))];
  const cSel = document.getElementById('sw-check');
  if (cSel) {
    const cur = cSel.value;
    cSel.innerHTML = '<option value="">All checks</option>' + checks.map(c => `<option value="${escapeAttr(c)}">${escapeHtml(c)}</option>`).join('');
    cSel.value = cur;
  }

  const q     = (document.getElementById('sw-search')?.value || '').toLowerCase();
  const fVen  = document.getElementById('sw-vendor')?.value || '';
  const fChk  = document.getElementById('sw-check')?.value || '';
  const fStat = document.getElementById('sw-status')?.value || '';
  let visible = flat;
  if (q)    visible = visible.filter(r => [r.hostname, r.vendor, r.model, r.version, r.check, r.detail].some(v => (v || '').toString().toLowerCase().includes(q)));
  if (fVen) visible = visible.filter(r => r.vendor === fVen);
  if (fChk) visible = visible.filter(r => r.check === fChk);
  if (fStat) visible = visible.filter(r => r.status === fStat);

  const swInScope = new Set(visible.map(r => r.hostname));
  const totalEl  = document.getElementById('sw-kpi-total');  if (totalEl)  totalEl.textContent  = swInScope.size || '—';
  const passEl   = document.getElementById('sw-kpi-pass');   if (passEl)   passEl.textContent   = visible.filter(r => r.status === 'pass').length;
  const failEl   = document.getElementById('sw-kpi-fail');   if (failEl)   failEl.textContent   = visible.filter(r => r.status === 'fail').length;
  const warnEl   = document.getElementById('sw-kpi-warn');   if (warnEl)   warnEl.textContent   = visible.filter(r => r.status === 'warn').length;

  const sevPill = (s) => {
    const cls = s === 'critical' || s === 'crit' ? 'crit' : s === 'medium' || s === 'warn' ? 'warn' : 'muted';
    return `<span class="pill ${cls}">${escapeHtml((s || '').toUpperCase())}</span>`;
  };
  const statusPill = (s) => {
    if (s === 'pass') return '<span class="pill ok"><span class="dot"></span>PASS</span>';
    if (s === 'fail') return '<span class="pill crit"><span class="dot"></span>FAIL</span>';
    if (s === 'warn') return '<span class="pill warn"><span class="dot"></span>WARN</span>';
    return '<span class="pill muted"><span class="dot"></span>N/A</span>';
  };
  const swaPg = paginate('swa', visible, [q, fVen, fChk, fStat, visible.length].join('|'), 'renderSwitchAudit', 'check results');
  document.getElementById('sw-tbody').innerHTML = swaPg.pageRows.map(r => `
    <tr class="${r.status === 'fail' ? 'orphan-row' : ''}">
      <td><strong>${escapeHtml(r.hostname)}</strong></td>
      <td>${escapeHtml(r.vendor || '—')}</td>
      <td>${escapeHtml(r.model || '—')}</td>
      <td>${escapeHtml(r.version || '—')}</td>
      <td>${escapeHtml(r.check)}</td>
      <td>${sevPill(r.severity)}</td>
      <td>${statusPill(r.status)}</td>
      <td style="font-size:12.5px;color:var(--text)">${escapeHtml(r.detail)}</td>
    </tr>
  `).join('') || `<tr><td colspan="8" class="empty">${
    all.length === 0 ? 'No switch configurations uploaded yet. Upload them on the Data Sources page.'
    : 'No check results match the current filters.'
  }</td></tr>`;
  swaPg.renderPager('sw-pager');
}

// Every result for every switch, as CSV.
function exportSwitchAudit() {
  if (!State.switches.length) { alert('No switch results to export.'); return; }
  const rows = [['Hostname','Vendor','Model','Version','Filename','Check','Severity','Status','Detail']];
  State.switches.forEach(sw => sw.results.forEach(r =>
    rows.push([sw.hostname || '', sw.vendor, sw.model || '', sw.version || '', sw.filename, r.name, r.severity, r.status, r.detail || ''])
  ));
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'switch_review.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}
