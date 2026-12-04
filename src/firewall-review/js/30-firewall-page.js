// Firewall Review page: file upload, results table and CSV export.
async function handleFirewallUpload(fileList) {
  if (!fileList || !fileList.length) return;
  const files = Array.from(fileList);
  const total = files.length;
  showUploadProgress('firewalls', `Parsing ${total} firewall config${total === 1 ? '' : 's'}…`, 0);
  await yieldToBrowser();
  const added = [];
  let i = 0;
  for (const f of files) {
    i++;
    try {
      const text = await f.text();
      const audit = auditFirewallConfig(f.name, text);
      State.firewalls.push(audit);
      added.push(audit);
    } catch (err) {
      console.error('Firewall parse failed:', f.name, err);
    }
    if (i % 5 === 0 || i === total) { showUploadProgress('firewalls', `Parsing firewall configs (${i}/${total})…`, (i / total) * 100); await yieldToBrowser(); }
  }
  clearUploadProgress('firewalls');
  setSourceLoaded('firewalls', `${added.length} config(s)`, added.length);
  toast('ok', `Loaded ${added.length} firewall config${added.length === 1 ? '' : 's'}`);
  renderFirewallAudit();
}

function renderFirewallAudit() {
  const all = State.firewalls || [];
  const cntChip = document.getElementById('cnt-firewalls'); if (cntChip) cntChip.textContent = all.length;

  const flat = [];
  all.forEach(fw => (fw.results || []).forEach(r => flat.push({
    fw,
    hostname: fw.hostname || '—',
    vendor: fw.vendor || '',
    model: fw.model || '',
    version: fw.version || '',
    check: r.name,
    severity: r.severity,
    status: r.status,
    detail: r.detail || ''
  })));

  const vendors = [...new Set(all.map(fw => fw.vendor).filter(Boolean))].sort();
  const vSel = document.getElementById('fw-vendor');
  if (vSel) {
    const cur = vSel.value;
    vSel.innerHTML = '<option value="">All vendors</option>' + vendors.map(v => `<option value="${escapeAttr(v)}">${escapeHtml(v)}</option>`).join('');
    vSel.value = cur;
  }
  const checks = [...new Set(flat.map(r => r.check))];
  const cSel = document.getElementById('fw-check');
  if (cSel) {
    const cur = cSel.value;
    cSel.innerHTML = '<option value="">All checks</option>' + checks.map(c => `<option value="${escapeAttr(c)}">${escapeHtml(c)}</option>`).join('');
    cSel.value = cur;
  }

  const q     = (document.getElementById('fw-search')?.value || '').toLowerCase();
  const fVen  = document.getElementById('fw-vendor')?.value || '';
  const fChk  = document.getElementById('fw-check')?.value || '';
  const fStat = document.getElementById('fw-status')?.value || '';
  let visible = flat;
  if (q)    visible = visible.filter(r => [r.hostname, r.vendor, r.model, r.version, r.check, r.detail].some(v => (v || '').toString().toLowerCase().includes(q)));
  if (fVen) visible = visible.filter(r => r.vendor === fVen);
  if (fChk) visible = visible.filter(r => r.check === fChk);
  if (fStat) visible = visible.filter(r => r.status === fStat);

  const fwInScope = new Set(visible.map(r => r.hostname));
  const totalEl  = document.getElementById('fw-kpi-total');  if (totalEl)  totalEl.textContent  = fwInScope.size || '—';
  const passEl   = document.getElementById('fw-kpi-pass');   if (passEl)   passEl.textContent   = visible.filter(r => r.status === 'pass').length;
  const failEl   = document.getElementById('fw-kpi-fail');   if (failEl)   failEl.textContent   = visible.filter(r => r.status === 'fail').length;
  const warnEl   = document.getElementById('fw-kpi-warn');   if (warnEl)   warnEl.textContent   = visible.filter(r => r.status === 'warn').length;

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
  const fwaPg = paginate('fwa', visible, [q, fVen, fChk, fStat, visible.length].join('|'), 'renderFirewallAudit', 'check results');
  document.getElementById('fw-tbody').innerHTML = fwaPg.pageRows.map(r => `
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
    all.length === 0 ? 'No firewall configurations uploaded yet. Upload running-configs on the Data Sources tab.'
    : 'No check results match the current filters.'
  }</td></tr>`;
  fwaPg.renderPager('fw-pager');
}

function exportFirewallAudit() {
  if (!State.firewalls.length) { alert('No firewall audits to export.'); return; }
  const rows = [['Hostname','Vendor','Model','Version','Filename','Check','Severity','Status','Detail']];
  State.firewalls.forEach(fw => fw.results.forEach(r =>
    rows.push([fw.hostname || '', fw.vendor, fw.model || '', fw.version || '', fw.filename, r.name, r.severity, r.status, r.detail || ''])
  ));
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'firewall_audit.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}
