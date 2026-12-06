// Data Sources, demo loading, PDF sections and help text.

function setSourceLoaded(kind, label, count) {
  const zone = srcRowFor(kind);
  if (zone) zone.classList.add('loaded');
  const info = document.getElementById(`info-${kind}`);
  if (info) info.textContent = `✓ ${label} · ${count} records`;
}
function srcRowFor(kind) {
  const alias = { switches: 'switchConfig' }[kind] || kind;
  return document.querySelector(`.src-row[data-zone="${alias}"]`)
      || document.querySelector(`.src-row[data-zone="${kind}"]`);
}
function clearSource(kind) {
  if (kind === 'switches') State.switches = [];
  ['switches', 'demo'].forEach(k => {
    const zone = srcRowFor(k); if (zone) zone.classList.remove('loaded');
    const info = document.getElementById(`info-${k}`); if (info) info.textContent = '';
  });
  renderSwitchAudit();
}
function wireSourceDrop() {
  document.querySelectorAll('.src-row[data-zone="switchConfig"]').forEach(zone => {
    ['dragenter', 'dragover'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.add('dragover'); }));
    ['dragleave', 'drop'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.remove('dragover'); }));
    zone.addEventListener('drop', e => { const files = e.dataTransfer.files; if (files.length) handleSwitchUpload(files); });
  });
  window.addEventListener('dragover', e => e.preventDefault());
  window.addEventListener('drop', e => e.preventDefault());
}

function loadSwitchDemo() {
  const names = new Set(DEMO_SWITCH_CONFIGS.map(d => d.name));
  State.switches = State.switches.filter(sw => !names.has(sw.filename));
  DEMO_SWITCH_CONFIGS.forEach(d => State.switches.push(auditSwitchConfig(d.name, d.text)));
  setSourceLoaded('switches', `${State.switches.length} config(s)`, State.switches.length);
  const zone = srcRowFor('demo'); if (zone) zone.classList.add('loaded');
  const info = document.getElementById('info-demo');
  if (info) info.textContent = `✓ ${DEMO_SWITCH_CONFIGS.length} demo configurations loaded · synthetic data`;
  toast('ok', `Loaded ${DEMO_SWITCH_CONFIGS.length} demo switch configurations`);
  renderSwitchAudit();
  switchTab('switchaudit');
}

function generateSwitchPdf() {
  if (!window.jspdf) { alert('PDF library failed to load.'); return; }
  if (!(State.switches || []).length) { alert('No switch configurations loaded. Upload them on the Data Sources page first.'); return; }
  const { jsPDF } = window.jspdf;
  const doc = makePdfTextSafe(new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' }));
  doc.setFont('helvetica', 'normal');
  const site = (State.report.site || '').trim() || 'Switch estate';
  const switches = State.switches;
  const swStats = switches.reduce((a, sw) => { ['pass', 'fail', 'warn', 'na'].forEach(k => { a[k] += (sw.stats && sw.stats[k]) || 0; }); return a; }, { pass: 0, fail: 0, warn: 0, na: 0 });
  const model = { station: site, switches, swStats };

  pdfNewReport(doc, { station: site, model });
  pdfSwCoverPage(model);
  pdfSwReviewSection(model);
  pdfSwChecksApplied(model);

  if (typeof doc.putTotalPages === 'function') doc.putTotalPages(PDF_TOTAL_PAGES);
  const date = new Date().toISOString().slice(0, 10);
  doc.save(`Plant_Defence_Switch_Review_${site.replace(/[^a-zA-Z0-9]+/g, '_')}_${date}.pdf`);
  toast('ok', 'Switch Review PDF generated');
}

function pdfSwCoverPage(model) {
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
  doc.text('SWITCH CONFIGURATION ASSESSMENT', L, y);
  y += 15;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(37);
  doc.setTextColor(255, 255, 255);
  doc.text('Switch', L, y);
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
    ['SWITCHES IN SCOPE',  `${model.switches.length}`],
    ['REPORT REFERENCE',  RPT.meta.ref],
    ['REPORT DATE',       fmtLongDate()],
    ['DOCUMENT / TOOL',   `Rev ${RPT.meta.revision}  ·  Switch Review v${RPT.meta.version}`]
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

function pdfSwReviewSection(model) {
  const doc = RPT.doc;
  let y = pdfBeginPage('Switch Review');
  y = pdfSectionTitle(y, '1', 'Switch Review', 'Hardening and management configuration review');
  const cards = [
    { label: 'Switches reviewed', value: model.switches.length, meta: 'config files parsed' },
    { label: 'Checks passed', value: model.swStats.pass, meta: 'across all switches', color: 'ok' },
    { label: 'Critical failures', value: model.swStats.fail, meta: 'failed checks', color: 'crit' },
    { label: 'Warnings', value: model.swStats.warn, meta: 'need review', color: 'warn' }
  ];
  const gap = 4, cw = (PDF.CONTENT_W - gap * 3) / 4, ch = 20;
  cards.forEach((m, i) => drawMetricCard(doc, PDF.MARGIN + i * (cw + gap), y, cw, ch, m));
  y += ch + 7;
  const n = model.switches.length;
  const notAnalysed = model.switches.filter(sw => !(sw.stats.pass + sw.stats.fail + sw.stats.warn));
  y = pdfParagraph(y, `${n} switch${n === 1 ? ' was' : 'es were'} reviewed against the hardening baseline (management access, passwords, SNMP, VLAN use, time and logging), with ${model.swStats.pass} passed, ${model.swStats.fail} failed and ${model.swStats.warn} warning checks in total.` +
    (notAnalysed.length ? ` ${notAnalysed.length} file${notAnalysed.length === 1 ? ' was' : 's were'} not analysed because the format is not supported (${notAnalysed.map(sw => sw.hostname).join(', ')}).` : ''), { size: 9 });
  y += 2;
  y = pdfTable(y, [
    { label: 'Hostname', w: 46 },
    { label: 'Vendor', w: 30 },
    { label: 'Model', w: 34 },
    { label: 'Pass', w: 12, align: 'right' },
    { label: 'Fail', w: 12, align: 'right' },
    { label: 'Warn', w: 12, align: 'right' },
    { label: 'Overall', w: 32 }
  ], model.switches.map(sw => [
    { text: sw.hostname || '—', bold: true },
    { text: sw.vendor || '—', color: 'muted' },
    { text: sw.model || '—', color: 'muted' },
    { text: String(sw.stats.pass), color: 'ok', align: 'right' },
    { text: String(sw.stats.fail), color: sw.stats.fail ? 'crit' : 'faint', align: 'right' },
    { text: String(sw.stats.warn), color: sw.stats.warn ? 'warn' : 'faint', align: 'right' },
    !(sw.stats.pass + sw.stats.fail + sw.stats.warn)
      ? { text: 'NOT ANALYSED', pill: true, sev: 'muted' }
      : { text: sw.stats.fail > 0 ? 'CRITICAL' : sw.stats.warn > 0 ? 'WARNINGS' : 'CLEAN', pill: true,
          sev: sw.stats.fail > 0 ? 'crit' : sw.stats.warn > 0 ? 'warn' : 'ok' }
  ]));
  y += 4;
  if (model.swStats.fail > 0 || model.swStats.warn > 0) {
    y = pdfEnsure(y, 14);
    y = pdfSubhead(y, 'Findings by device');
    model.switches.forEach(sw => { y = pdfDeviceFindings(y, sw); });
  }
}

function pdfSwChecksApplied(model) {
  let y = pdfBeginPage('Checks applied');
  y = pdfSectionTitle(y, '2', 'Checks Applied', 'Baseline used for every switch, and the limits of this review');
  y = pdfTable(y, [
    { label: 'Check', w: 128 },
    { label: 'Severity', w: 50 }
  ], SWITCH_CHECKS.map(c => [
    { text: c.name, bold: true },
    { text: (c.severity || 'info').toUpperCase(), pill: true, sev: c.severity === 'crit' ? 'crit' : c.severity === 'warn' ? 'warn' : 'muted' }
  ]));
  y += 4;
  y = pdfSubhead(y, 'Limitations');
  y = pdfParagraph(y, 'This is a static review of configuration text. It does not test reachability, the ports that are actually in use or the devices connected to them. Checks that need information the file does not contain report N/A rather than a pass. Junos is checked for 7 of the 12 checks; the others show N/A. The results support, but do not replace, a review by an engineer who knows the site and its zone and conduit model.', { size: 9, color: 'muted' });
}

const SW_CHECK_HELP = {
  'sw-idle-timeout': 'Idle management sessions close within 10 minutes. IOS: exec-timeout on the console and vty lines (10 minutes when not set; 0 0 never times out). EOS: idle-timeout under management ssh and management console (no timeout when not set). Junos: idle-timeout on the login class of every local user.',
  'sw-pw-policy':    'A minimum password length of at least 8 and a lockout after failed logins. IOS: security passwords min-length or an aaa common-criteria policy, and aaa local authentication attempts max-fail or login block-for. EOS: password minimum length under management security, and aaa authentication policy lockout.',
  'sw-banner':       'A warning banner is shown before login: banner login or banner motd (IOS, EOS), system login message (Junos). A banner shown only after login gives a warning.',
  'sw-telnet-http':  'Management uses SSH and HTTPS only. IOS: transport input on the vty lines and ip http server. EOS: management telnet and the HTTP API protocol. Junos: system services telnet and web-management http.',
  'sw-pw-encrypt':   'Passwords are not stored in clear text. IOS: service password-encryption, an enable secret, and no clear-text or type 7 account passwords. EOS: no accounts without a password, and an enable password. Junos: local passwords stored as SHA hashes, not MD5.',
  'sw-snmp':         'No SNMP v1 or v2c community strings and no v1/v2c trap hosts. SNMPv3 is used instead. Community strings are never shown in the results.',
  'sw-default-vlan': 'No active access ports in VLAN 1. A port without switchport access vlan is in VLAN 1 by default. Shut-down ports, trunks, routed ports and port-channel members are not counted.',
  'sw-vlan-count':   'How many VLANs are in use, from VLAN definitions, active access ports and SVIs with an address. One VLAN or none gives a warning. Trunk allowed lists are not counted.',
  'sw-ntp':          'The clock synchronises with an NTP or SNTP server.',
  'sw-timezone':     'A timezone is set, so log times are unambiguous. Without one the switch keeps UTC, which gives a warning.',
  'sw-syslog':       'Logs are sent to a remote syslog server.',
  'sw-timestamps':   'Log and debug messages carry the date and time (IOS service timestamps ... datetime). EOS always stamps log messages with the date and time.'
};

function fillModuleText() {
  const n = document.getElementById('sw-check-count'); if (n) n.textContent = SWITCH_CHECKS.length;
  const v = document.getElementById('about-version'); if (v) v.textContent = 'v' + APP_VERSION;
  if (PD_WEBSITE) {
    document.querySelectorAll('.pd-site-link').forEach(a => { a.href = PD_WEBSITE; a.textContent = PD_WEBSITE.replace(/^https?:\/\//, '').replace(/\/$/, ''); });
    document.querySelectorAll('[data-pd-site]').forEach(el => { el.hidden = false; });
  }
  const tb = document.getElementById('help-checks');
  if (tb) tb.innerHTML = SWITCH_CHECKS.map(c => {
    const cls = c.severity === 'crit' ? 'crit' : c.severity === 'warn' ? 'warn' : 'muted';
    return `<tr><td>${escapeHtml(c.name)}${c.junos ? '' : ' <span class="help-nojunos">(not Junos)</span>'}</td><td><span class="pill ${cls}">${escapeHtml((c.severity || '').toUpperCase())}</span></td><td>${escapeHtml(SW_CHECK_HELP[c.id] || '')}</td></tr>`;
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
