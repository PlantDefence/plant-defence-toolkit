// Data Sources, demo loading, PDF sections and help text.

function setSourceLoaded(kind, label, count) {
  const zone = srcRowFor(kind);
  if (zone) zone.classList.add('loaded');
  const info = document.getElementById(`info-${kind}`);
  if (info) info.textContent = `✓ ${label} · ${count} records`;
}
function srcRowFor(kind) {
  const alias = { reports: 'gpoReports' }[kind] || kind;
  return document.querySelector(`.src-row[data-zone="${alias}"]`)
      || document.querySelector(`.src-row[data-zone="${kind}"]`);
}
function clearSource(kind) {
  if (kind === 'reports') State.reports = [];
  ['reports', 'demo'].forEach(k => {
    const zone = srcRowFor(k); if (zone) zone.classList.remove('loaded');
    const info = document.getElementById(`info-${k}`); if (info) info.textContent = '';
  });
  renderGpoAudit();
}
function wireSourceDrop() {
  document.querySelectorAll('.src-row[data-zone="gpoReports"]').forEach(zone => {
    ['dragenter', 'dragover'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.add('dragover'); }));
    ['dragleave', 'drop'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.remove('dragover'); }));
    zone.addEventListener('drop', e => { const files = e.dataTransfer.files; if (files.length) handleGpoUpload(files); });
  });
  window.addEventListener('dragover', e => e.preventDefault());
  window.addEventListener('drop', e => e.preventDefault());
}

function loadGpoDemo() {
  const names = new Set(DEMO_GPO_REPORTS.map(d => d.name));
  State.reports = State.reports.filter(r => !names.has(r.filename));
  DEMO_GPO_REPORTS.forEach(d => State.reports.push(parseGpoReport(d.text, d.name)));
  setSourceLoaded('reports', `${State.reports.length} report(s)`, State.reports.length);
  const zone = srcRowFor('demo'); if (zone) zone.classList.add('loaded');
  const info = document.getElementById('info-demo');
  if (info) info.textContent = `✓ ${DEMO_GPO_REPORTS.length} demo reports loaded · synthetic data`;
  toast('ok', `Loaded ${DEMO_GPO_REPORTS.length} demo Group Policy reports`);
  renderGpoAudit();
  switchTab('gpoaudit');
}

function generateGpoPdf() {
  if (!window.jspdf) { alert('PDF library failed to load.'); return; }
  if (!(State.reports || []).length) { alert('No Group Policy reports loaded. Load them on the Data Sources page first.'); return; }
  const { jsPDF } = window.jspdf;
  const doc = makePdfTextSafe(new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' }));
  doc.setFont('helvetica', 'normal');
  const site = (State.report.site || '').trim() || 'Windows systems';
  const items = gpoResults();
  const stats = items.reduce((a, x) => { ['pass', 'fail', 'warn', 'na'].forEach(k => { a[k] += x.stats[k] || 0; }); return a; }, { pass: 0, fail: 0, warn: 0, na: 0 });
  const model = { station: site, items, stats };

  pdfNewReport(doc, { station: site, model });
  pdfGpoCoverPage(model);
  pdfGpoReviewSection(model);
  pdfGpoBaselineSection(model);

  if (typeof doc.putTotalPages === 'function') doc.putTotalPages(PDF_TOTAL_PAGES);
  const date = new Date().toISOString().slice(0, 10);
  doc.save(`Plant_Defence_GPO_Review_${site.replace(/[^a-zA-Z0-9]+/g, '_')}_${date}.pdf`);
  toast('ok', 'GPO Review PDF generated');
}

function pdfGpoCoverPage(model) {
  const doc = RPT.doc;
  RPT.page++;

  doc.setFillColor(11, 18, 32);
  doc.rect(0, 0, PDF.PAGE_W, PDF.PAGE_H, 'F');
  setColor(doc, 'brand', 'fill');
  doc.rect(0, 0, 3.2, PDF.PAGE_H, 'F');
  doc.setFillColor(24, 38, 60);
  doc.rect(3.2, 0, 0.7, PDF.PAGE_H, 'F');
  doc.setDrawColor(30, 48, 74);
  doc.setLineWidth(0.5);
  for (let r = 26; r <= 86; r += 15) doc.circle(PDF.PAGE_W, 0, r, 'S');
  setColor(doc, 'brand', 'draw');
  doc.setLineWidth(0.9);
  doc.circle(PDF.PAGE_W, 0, 56, 'S');

  const L = 22;
  const coverLogoH = 9.5;
  doc.addImage(PD_LOGO_ON_DARK_PNG, 'PNG', L, 21, coverLogoH * PD_LOGO_RATIO, coverLogoH, 'pd-logo-dark', 'FAST');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(228, 156, 100);
  doc.text('FREE OT SECURITY TOOLKIT', L, 38.5);

  let y = 96;
  doc.setTextColor(140, 158, 185);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11.5);
  doc.text('GROUP POLICY ASSESSMENT', L, y);
  y += 15;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(37);
  doc.setTextColor(255, 255, 255);
  doc.text('GPO', L, y);
  y += 15.5;
  doc.text('Review Report', L, y);
  y += 13;
  setColor(doc, 'brand', 'fill');
  doc.rect(L, y - 4, 46, 1.6, 'F');
  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  setColor(doc, 'brand', 'text');
  doc.text(String(model.station), L, y);

  y += 16;
  const meta = [
    ['ORGANISATION',      (State.report.org || '').trim() || '—'],
    ['SITE / STATION',    (State.report.site || '').trim() || '—'],
    ['REVIEWER',          (State.report.reviewer || '').trim() || '—'],
    ['CLASSIFICATION',    reportClassification()],
    ['SYSTEMS IN SCOPE',  `${model.items.length}`],
    ['REPORT REFERENCE',  RPT.meta.ref],
    ['REPORT DATE',       fmtLongDate()],
    ['DOCUMENT / TOOL',   `Rev ${RPT.meta.revision}  ·  GPO Review v${RPT.meta.version}`]
  ];
  const panelW = 128;
  meta.forEach(([k, v]) => {
    doc.setDrawColor(34, 50, 74);
    doc.setLineWidth(0.35);
    doc.line(L, y - 4.6, L + panelW, y - 4.6);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(110, 130, 160);
    doc.text(k, L, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(235, 240, 248);
    let vv = String(v);
    while (vv.length > 1 && doc.getTextWidth(vv) > panelW - 52) vv = vv.slice(0, -2) + '…';
    doc.text(vv, L + 50, y);
    y += 9.6;
  });
  doc.setDrawColor(34, 50, 74);
  doc.line(L, y - 4.6, L + panelW, y - 4.6);

  setColor(doc, 'brand', 'fill');
  doc.rect(0, PDF.PAGE_H - 16, PDF.PAGE_W, 16, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  let clsTxt = reportClassification();
  while (clsTxt.length > 4 && doc.getTextWidth(clsTxt) > PDF.PAGE_W - 28) clsTxt = clsTxt.slice(0, -2);
  doc.text(clsTxt, L, PDF.PAGE_H - 6.5);
}

function pdfGpoReviewSection(model) {
  const doc = RPT.doc;
  let y = pdfBeginPage('GPO Review');
  y = pdfSectionTitle(y, '1', 'GPO Review', 'Password, account lockout and audit policy compared with the baseline');
  const cards = [
    { label: 'Systems reviewed', value: model.items.length, meta: 'reports loaded' },
    { label: 'Settings compliant', value: model.stats.pass, meta: 'equal or stricter', color: 'ok' },
    { label: 'Settings failing', value: model.stats.fail, meta: 'weaker than baseline', color: 'crit' },
    { label: 'Not set or N/A', value: model.stats.na, meta: 'check on the system' }
  ];
  const gap = 4, cw = (PDF.CONTENT_W - gap * 3) / 4, ch = 20;
  cards.forEach((m, i) => drawMetricCard(doc, PDF.MARGIN + i * (cw + gap), y, cw, ch, m));
  y += ch + 7;
  const n = model.items.length;
  y = pdfParagraph(y, `${n} Group Policy report${n === 1 ? ' was' : 's were'} compared with the baseline (${gpoBaselineSummary()}), with ${model.stats.pass} settings compliant, ${model.stats.fail} failing and ${model.stats.na} not set by Group Policy or not applicable. A setting that is stricter than the baseline counts as compliant. A setting that Group Policy does not set uses the system's local value, which a Group Policy report does not show, so it needs checking on the system itself.`, { size: 9 });
  y += 2;
  y = pdfTable(y, [
    { label: 'System', w: 52 },
    { label: 'Report', w: 38 },
    { label: 'Pass', w: 14, align: 'right' },
    { label: 'Fail', w: 14, align: 'right' },
    { label: 'N/A', w: 14, align: 'right' },
    { label: 'Overall', w: 46 }
  ], model.items.map(({ rep, results, stats }) => [
    { text: rep.system || '—', bold: true },
    { text: results[0] ? results[0].kind : '—', color: 'muted' },
    { text: String(stats.pass), color: 'ok', align: 'right' },
    { text: String(stats.fail), color: stats.fail ? 'crit' : 'faint', align: 'right' },
    { text: String(stats.na), color: 'faint', align: 'right' },
    stats.fail ? { text: 'NOT COMPLIANT', pill: true, sev: 'crit' }
      : stats.pass ? { text: 'COMPLIANT', pill: true, sev: 'ok' }
      : { text: 'NO DATA', pill: true, sev: 'muted' }
  ]));
  y += 4;
  y = pdfEnsure(y, 14);
  y = pdfSubhead(y, 'Findings by system');
  model.items.forEach(({ rep, results, stats }) => {
    if (!stats.pass && !stats.fail) {
      const why = results.length ? results[0].detail : 'Every setting is switched off on the Baseline page.';
      y = pdfBullet(y, `${rep.system}: no result. ${results.every(r => r.detail === why) ? why : 'No baseline setting is set by Group Policy in this report.'}`, { size: 8.5, color: 'muted' });
      return;
    }
    const dev = { hostname: rep.system, model: results[0] ? results[0].kind : '',
      results: results.map(r => ({ ...r, detail: r.status === 'fail' ? `Effective value ${r.actual}. ${r.detail}` : r.detail })) };
    y = pdfDeviceFindings(y, dev);
    if (stats.na) y = pdfBullet(y, `${rep.system}: ${stats.na} setting${stats.na === 1 ? ' is' : 's are'} not set by Group Policy or not applicable. See the CSV export.`, { size: 8, color: 'faint' });
  });
}

function pdfGpoBaselineSection(model) {
  let y = pdfBeginPage('Baseline applied');
  y = pdfSectionTitle(y, '2', 'Baseline Applied', 'The values every system was compared with');
  y = pdfTable(y, [
    { label: 'Setting', w: 68 },
    { label: 'Policy area', w: 34 },
    { label: 'Baseline', w: 38 },
    { label: 'Default', w: 38 }
  ], GPO_SETTINGS.map(s => {
    const b = State.baseline[s.id];
    const changed = b.check && String(b.value) !== String(s.def);
    return [
      { text: s.name, bold: true, color: b.check ? undefined : 'faint' },
      { text: GPO_AREAS[s.area], color: 'muted' },
      b.check ? { text: gpoBaselineText(s, b.value), color: changed ? 'warn' : undefined, bold: changed } : { text: 'Not checked', color: 'faint' },
      { text: gpoBaselineText(s, s.def), color: 'faint' }
    ];
  }));
  y += 4;
  y = pdfSubhead(y, 'Limitations');
  y = pdfParagraph(y, 'This is a review of Group Policy reports. A gpresult report shows the policy that Group Policy applied to one system; settings that Group Policy does not set keep their local value, which the report does not show. A GPMC report shows what one GPO sets, not what a system ends up with. Password and lockout policy for domain accounts comes from the domain level only. When advanced audit policy is in use, Windows ignores the basic audit settings, so those are reported as N/A with the advanced values listed. The results support, but do not replace, a review by an engineer who knows the site.', { size: 9, color: 'muted' });
}

function fillModuleText() {
  const v = document.getElementById('about-version'); if (v) v.textContent = 'v' + APP_VERSION;
  if (PD_WEBSITE) {
    document.querySelectorAll('.pd-site-link').forEach(a => { a.href = PD_WEBSITE; a.textContent = PD_WEBSITE.replace(/^https?:\/\//, '').replace(/\/$/, ''); });
    document.querySelectorAll('[data-pd-site]').forEach(el => { el.hidden = false; });
  }
  const tb = document.getElementById('help-checks');
  if (tb) tb.innerHTML = GPO_SETTINGS.map(s => `<tr><td>${escapeHtml(s.name)}</td><td>${escapeHtml(GPO_AREAS[s.area])}</td><td>${escapeHtml(gpoBaselineText(s, s.def))}</td><td>${escapeHtml(s.note)}</td></tr>`).join('');
}

const PDF_CP1252_EXTRA = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
const PDF_TRANSLIT = {
  '→': '->', '←': '<-', '↔': '<->', '⇒': '=>', '≤': '<=', '≥': '>=', '≠': '!=',
  '≈': '~', '−': '-', '‐': '-', '‑': '-', '✓': 'OK', '✔': 'OK', '✕': 'x', '✖': 'x',
  '✗': 'x', '✘': 'x', ' ': ' ', ' ': ' ', ' ': ' ', '​': '', '﻿': ''
};
// The built-in PDF font only covers Windows-1252, so other characters are replaced before drawing.
function pdfSafeText(v) {
  return String(v == null ? '' : v).replace(/[^\x09\x0A\x0D\x20-\x7E\xA1-\xFF]/g,
    ch => (PDF_TRANSLIT[ch] != null ? PDF_TRANSLIT[ch] : (PDF_CP1252_EXTRA.includes(ch) ? ch : '?')));
}
function makePdfTextSafe(doc) {
  const text = doc.text.bind(doc), width = doc.getTextWidth.bind(doc), split = doc.splitTextToSize.bind(doc);
  const clean = v => (Array.isArray(v) ? v.map(pdfSafeText) : pdfSafeText(v));
  doc.text = (t, ...rest) => text(clean(t), ...rest);
  doc.getTextWidth = t => width(pdfSafeText(t));
  doc.splitTextToSize = (t, ...rest) => split(pdfSafeText(t), ...rest);
  return doc;
}
