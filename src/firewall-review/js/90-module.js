// Data Sources, demo loading, PDF sections and help text.

function setSourceLoaded(kind, label, count) {
  const zone = srcRowFor(kind);
  if (zone) zone.classList.add('loaded');
  const info = document.getElementById(`info-${kind}`);
  if (info) info.textContent = `✓ ${label} · ${count} records`;
}
function srcRowFor(kind) {
  const alias = { switches: 'switchConfig', firewalls: 'firewallConfig' }[kind] || kind;
  return document.querySelector(`.src-row[data-zone="${alias}"]`)
      || document.querySelector(`.src-row[data-zone="${kind}"]`);
}
function clearSource(kind) {
  if (kind === 'firewalls') State.firewalls = [];
  ['firewalls', 'demo'].forEach(k => {
    const zone = srcRowFor(k); if (zone) zone.classList.remove('loaded');
    const info = document.getElementById(`info-${k}`); if (info) info.textContent = '';
  });
  renderFirewallAudit();
}
function wireSourceDrop() {
  document.querySelectorAll('.src-row[data-zone="firewallConfig"]').forEach(zone => {
    ['dragenter', 'dragover'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.add('dragover'); }));
    ['dragleave', 'drop'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.remove('dragover'); }));
    zone.addEventListener('drop', e => { const files = e.dataTransfer.files; if (files.length) handleFirewallUpload(files); });
  });
  window.addEventListener('dragover', e => e.preventDefault());
  window.addEventListener('drop', e => e.preventDefault());
}

function loadFirewallDemo() {
  const names = new Set(DEMO_FIREWALL_CONFIGS.map(d => d.name));
  State.firewalls = State.firewalls.filter(fw => !names.has(fw.filename));
  DEMO_FIREWALL_CONFIGS.forEach(d => State.firewalls.push(auditFirewallConfig(d.name, d.text)));
  setSourceLoaded('firewalls', `${State.firewalls.length} config(s)`, State.firewalls.length);
  const zone = srcRowFor('demo'); if (zone) zone.classList.add('loaded');
  const info = document.getElementById('info-demo');
  if (info) info.textContent = `✓ ${DEMO_FIREWALL_CONFIGS.length} demo configurations loaded · synthetic data`;
  toast('ok', `Loaded ${DEMO_FIREWALL_CONFIGS.length} demo firewall configurations`);
  renderFirewallAudit();
  switchTab('firewallaudit');
}

function generateFirewallPdf() {
  if (!window.jspdf) { alert('PDF library failed to load.'); return; }
  if (!(State.firewalls || []).length) { alert('No firewall configurations loaded. Upload them on the Data Sources tab first.'); return; }
  const { jsPDF } = window.jspdf;
  const doc = makePdfTextSafe(new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' }));
  doc.setFont('helvetica', 'normal');
  const site = (State.report.site || '').trim() || 'Firewall estate';
  const firewalls = State.firewalls;
  const fwStats = firewalls.reduce((a, fw) => { ['pass', 'fail', 'warn', 'na'].forEach(k => { a[k] += (fw.stats && fw.stats[k]) || 0; }); return a; }, { pass: 0, fail: 0, warn: 0, na: 0 });
  const model = { station: site, firewalls, fwStats };

  pdfNewReport(doc, { station: site, model });
  pdfFwCoverPage(model);
  pdfFwReviewSection(model);
  pdfFwChecksApplied(model);

  if (typeof doc.putTotalPages === 'function') doc.putTotalPages(PDF_TOTAL_PAGES);
  const date = new Date().toISOString().slice(0, 10);
  doc.save(`Plant_Defence_Firewall_Review_${site.replace(/[^a-zA-Z0-9]+/g, '_')}_${date}.pdf`);
  toast('ok', 'Firewall Review PDF generated');
}

function pdfFwCoverPage(model) {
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
  doc.text('FIREWALL CONFIGURATION ASSESSMENT', L, y);
  y += 15;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(37);
  doc.setTextColor(255, 255, 255);
  doc.text('Firewall', L, y);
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
    ['FIREWALLS IN SCOPE', `${model.firewalls.length}`],
    ['REPORT REFERENCE',  RPT.meta.ref],
    ['REPORT DATE',       fmtLongDate()],
    ['DOCUMENT / TOOL',   `Rev ${RPT.meta.revision}  ·  Firewall Review v${RPT.meta.version}`]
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

function pdfFwReviewSection(model) {
  const doc = RPT.doc;
  let y = pdfBeginPage('Firewall Review');
  y = pdfSectionTitle(y, '1', 'Firewall Review', 'Policy and administrative configuration audit');
  const cards = [
    { label: 'Firewalls audited', value: model.firewalls.length, meta: 'config files parsed' },
    { label: 'Checks passed', value: model.fwStats.pass, meta: 'across all firewalls', color: 'ok' },
    { label: 'Critical failures', value: model.fwStats.fail, meta: 'failed checks', color: 'crit' },
    { label: 'Warnings', value: model.fwStats.warn, meta: 'need review', color: 'warn' }
  ];
  const gap = 4, cw = (PDF.CONTENT_W - gap * 3) / 4, ch = 20;
  cards.forEach((m, i) => drawMetricCard(doc, PDF.MARGIN + i * (cw + gap), y, cw, ch, m));
  y += ch + 7;
  const notAnalysed = model.firewalls.filter(fw => !(fw.stats.pass + fw.stats.fail + fw.stats.warn));
  y = pdfParagraph(y, `${model.firewalls.length} firewall${model.firewalls.length === 1 ? '' : 's'} ${model.firewalls.length === 1 ? 'was' : 'were'} audited against the policy baseline (administrative access controls, permissive-rule detection, logging), yielding ${model.fwStats.pass} passed, ${model.fwStats.fail} failed and ${model.fwStats.warn} warning checks in aggregate.` +
    (notAnalysed.length ? ` ${notAnalysed.length} file${notAnalysed.length === 1 ? ' was' : 's were'} not analysed because the format is not supported (${notAnalysed.map(fw => fw.hostname).join(', ')}).` : ''), { size: 9 });
  y += 2;
  y = pdfTable(y, [
    { label: 'Hostname', w: 50 },
    { label: 'Vendor', w: 30 },
    { label: 'Model', w: 30 },
    { label: 'Pass', w: 12, align: 'right' },
    { label: 'Fail', w: 12, align: 'right' },
    { label: 'Warn', w: 12, align: 'right' },
    { label: 'Overall', w: 32 }
  ], model.firewalls.map(fw => [
    { text: fw.hostname || '—', bold: true },
    { text: fw.vendor || '—', color: 'muted' },
    { text: fw.model || '—', color: 'muted' },
    { text: String(fw.stats.pass), color: 'ok', align: 'right' },
    { text: String(fw.stats.fail), color: fw.stats.fail ? 'crit' : 'faint', align: 'right' },
    { text: String(fw.stats.warn), color: fw.stats.warn ? 'warn' : 'faint', align: 'right' },
    !(fw.stats.pass + fw.stats.fail + fw.stats.warn)
      ? { text: 'NOT ANALYSED', pill: true, sev: 'muted' }
      : { text: fw.stats.fail > 0 ? 'CRITICAL' : fw.stats.warn > 0 ? 'WARNINGS' : 'CLEAN', pill: true,
          sev: fw.stats.fail > 0 ? 'crit' : fw.stats.warn > 0 ? 'warn' : 'ok' }
  ]));
  y += 4;
  if (model.fwStats.fail > 0 || model.fwStats.warn > 0) {
    y = pdfEnsure(y, 14);
    y = pdfSubhead(y, 'Findings by device');
    model.firewalls.forEach(fw => { y = pdfDeviceFindings(y, fw); });
  }
}

function pdfFwChecksApplied(model) {
  let y = pdfBeginPage('Checks applied');
  y = pdfSectionTitle(y, '2', 'Checks Applied', 'Baseline used for every firewall, and the limits of this review');
  y = pdfTable(y, [
    { label: 'Check', w: 128 },
    { label: 'Severity', w: 50 }
  ], FIREWALL_CHECKS.map(c => [
    { text: c.name, bold: true },
    { text: (c.severity || 'info').toUpperCase(), pill: true, sev: c.severity === 'crit' ? 'crit' : c.severity === 'warn' ? 'warn' : 'muted' }
  ]));
  y += 4;
  y = pdfSubhead(y, 'Limitations');
  y = pdfParagraph(y, 'This is a static review of configuration text. It does not test reachability, routing, NAT or the traffic that actually flows through the firewall. Checks that need information the file does not contain report N/A rather than a pass. Hit counters only cover the period since they were last reset. The results support, but do not replace, a review by an engineer who knows the site and its zone and conduit model.', { size: 9, color: 'muted' });
}

const FW_CHECK_HELP = {
  'fw-default-deny':    'Traffic that no rule allows is dropped. FortiGate and PAN-OS deny by default; each Cisco ACL should end with "deny ip any any log".',
  'fw-allow-any':       'No permit rule from any source to any destination for any service, after objects and groups are resolved.',
  'fw-wide-srcdst':     'Permit rules with any, or a network of /16 or wider, as source or destination. A NAT-outbound rule may use destination any.',
  'fw-any-service':     'Permit rules that allow any protocol, or a range of 1,000 or more ports (for example 1024-65535).',
  'fw-least-privilege': 'Every permit rule names its source, destination and service. Any source or service fails; broad values warn.',
  'fw-anti-spoofing':   'Packets with forged source addresses are dropped: src-check (FortiGate), uRPF (Cisco), zone protection (PAN-OS).',
  'fw-insecure-mgmt':   'No Telnet, plain HTTP or SNMP v1/v2c for management.',
  'fw-syslog':          'Logs are sent to a syslog server, FortiAnalyzer or Panorama.',
  'fw-auth':            'Administrators log in through RADIUS, TACACS+, LDAP or SAML, not only local accounts. A server definition alone is not enough.',
  'fw-admin-timeout':   'Idle management sessions close within 10 minutes.',
  'fw-strong-crypto':   'Weak ciphers and TLS 1.0/1.1 are refused for management.',
  'fw-trusted-hosts':   'Management access is limited to known source addresses (trusted hosts, permitted-ip, ssh/http sources, vty access-class).',
  'fw-unlogged-permit': 'Permit rules log allowed traffic. FortiGate "security events" logging without a security profile logs nothing.',
  'fw-unused-rules':    'Permit rules with zero hits since the counters were reset. Needs hit counts in the file.'
};

function fillModuleText() {
  const n = document.getElementById('fw-check-count'); if (n) n.textContent = FIREWALL_CHECKS.length;
  const v = document.getElementById('about-version'); if (v) v.textContent = 'v' + APP_VERSION;
  if (PD_WEBSITE) {
    document.querySelectorAll('.pd-site-link').forEach(a => { a.href = PD_WEBSITE; a.textContent = PD_WEBSITE.replace(/^https?:\/\//, '').replace(/\/$/, ''); });
    document.querySelectorAll('[data-pd-site]').forEach(el => { el.hidden = false; });
  }
  const tb = document.getElementById('help-checks');
  if (tb) tb.innerHTML = FIREWALL_CHECKS.map(c => {
    const cls = c.severity === 'crit' ? 'crit' : c.severity === 'warn' ? 'warn' : 'muted';
    return `<tr><td>${escapeHtml(c.name)}</td><td><span class="pill ${cls}">${escapeHtml((c.severity || '').toUpperCase())}</span></td><td>${escapeHtml(FW_CHECK_HELP[c.id] || '')}</td></tr>`;
  }).join('');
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
