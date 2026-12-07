// PDF report sections and help text.

function generateNis2Pdf() {
  if (!window.jspdf) { alert('PDF library failed to load.'); return; }
  const sum = nis2Summary();
  if (!sum.answered) { alert('No answers yet. Answer the questions on the Self-Assessment page first, or load the example answers on the Setup page.'); return; }
  const { jsPDF } = window.jspdf;
  const doc = makePdfTextSafe(new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' }));
  doc.setFont('helvetica', 'normal');
  const site = (State.report.site || '').trim() || 'OT environment';

  pdfNewReport(doc, { station: site });
  pdfNis2Cover(sum, site);
  pdfNis2Summary(sum);
  pdfNis2Gaps(sum);
  pdfNis2Answers(sum);
  pdfNis2Method(sum);

  if (typeof doc.putTotalPages === 'function') doc.putTotalPages(PDF_TOTAL_PAGES);
  const date = new Date().toISOString().slice(0, 10);
  doc.save(`Plant_Defence_NIS2_Self-Assessment_${site.replace(/[^a-zA-Z0-9]+/g, '_')}_${date}.pdf`);
  toast('ok', 'NIS2 self-assessment PDF generated');
}

function pdfNis2Cover(sum, site) {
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
  doc.text('NIS2 DIRECTIVE  ·  OT ENVIRONMENT', L, y);
  y += 15;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(37);
  doc.setTextColor(255, 255, 255);
  doc.text('NIS2', L, y);
  y += 15.5;
  doc.text('Self-Assessment', L, y);
  y += 13;
  setColor(doc, 'brand', 'fill');
  doc.rect(L, y - 4, 46, 1.6, 'F');
  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  setColor(doc, 'brand', 'text');
  doc.text(String(site), L, y);

  y += 16;
  const meta = [
    ['ORGANISATION',       (State.report.org || '').trim() || '—'],
    ['SITE / STATION',     (State.report.site || '').trim() || '—'],
    ['REVIEWER',           (State.report.reviewer || '').trim() || '—'],
    ['CLASSIFICATION',     reportClassification()],
    ['ENTITY TYPE',        State.scope.entityType || 'Not confirmed'],
    ['MEMBER STATE',       State.scope.memberState || '—'],
    ['SECTOR',             (State.scope.sector || '').trim() || '—'],
    ['QUESTIONS ANSWERED', `${sum.answered} of ${sum.total}`],
    ['REPORT REFERENCE',   RPT.meta.ref],
    ['REPORT DATE',        fmtLongDate()],
    ['DOCUMENT / TOOL',    `Rev ${RPT.meta.revision}  ·  NIS2 Self-Assessment v${RPT.meta.version}`]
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

const RESULT_PILL = { verified: 'VERIFIED', yes: 'YES', unverified: 'NOT EVIDENCED', partly: 'PARTLY', no: 'GAP', na: 'N/A', open: 'NOT ANSWERED' };

function pdfNis2Summary(sum) {
  const doc = RPT.doc;
  let y = pdfBeginPage('Summary');
  y = pdfSectionTitle(y, '1', 'Summary', 'Self-assessment of the OT environment against the NIS2 Directive');
  const band = scoreBand(sum.overall);
  const cards = [
    { label: 'Overall score', value: fmtPct(sum.overall), meta: band.label.toLowerCase(), color: band.sev === 'muted' ? '' : band.sev },
    { label: 'Answered', value: `${sum.answered}/${sum.total}`, meta: `${sum.na} not applicable` },
    { label: 'Yes', value: sum.yes, meta: `${sum.verified} verified by a check`, color: 'ok' },
    { label: 'Not evidenced, partly', value: sum.unverified + sum.partly, meta: `${sum.unverified} not evidenced`, color: 'warn' },
    { label: 'Gaps', value: sum.no, meta: 'answered No', color: 'crit' }
  ];
  const gap = 3.5, cw = (PDF.CONTENT_W - gap * 4) / 5, ch = 20;
  cards.forEach((m, i) => drawMetricCard(doc, PDF.MARGIN + i * (cw + gap), y, cw, ch, m));
  y += ch + 7;

  const who = (State.report.org || '').trim() || 'The organisation';
  const where = (State.report.site || '').trim() ? `the OT environment of ${State.report.site.trim()}` : 'its OT environment';
  const scored = sum.areas.filter(a => a.score != null);
  const counts = { ok: 0, warn: 0, crit: 0 };
  scored.forEach(a => { counts[scoreBand(a.score).sev]++; });
  const weakest = scored.slice().sort((a, b) => a.score - b.score).filter(a => a.score < 0.8).slice(0, 3);
  let text = `${who} assessed ${where} against 45 questions on the NIS2 duties that reach OT, and answered ${sum.answered} of them. The overall score is ${fmtPct(sum.overall)}, which is ${band.label.toLowerCase()}. Of the ${scored.length} areas with a score, ${counts.ok} ${counts.ok === 1 ? 'is' : 'are'} largely in place, ${counts.warn} partly in place and ${counts.crit} ${counts.crit === 1 ? 'has' : 'have'} major gaps.`;
  if (weakest.length) text += ` The lowest scores are in ${weakest.map(a => `${a.area.title.toLowerCase()} (${fmtPct(a.score)})`).join(', ').replace(/, ([^,]*)$/, ' and $1')}.`;
  if (sum.checksAsked) text += ` ${sum.checksAsked} answers of Yes were followed by a check question, and ${sum.unverified} of them were not evidenced, so they count as Partly.`;
  y = pdfParagraph(y, text, { size: 9 });
  if (sum.open) {
    y += 1;
    y = pdfParagraph(y, `${sum.open} question${sum.open === 1 ? ' is' : 's are'} not answered. They are left out of the score and listed as not answered in section 3, so this report is a draft until they are answered.`, { size: 9, color: 'warn', bold: true });
  }
  y += 3;
  y = pdfSubhead(y, 'Score by area');
  pdfAreaTable(y, sum);
}

// Area table with a score bar, drawn by hand because pdfTable has no bar cell.
function pdfAreaTable(y, sum) {
  const doc = RPT.doc;
  const cols = [{ label: 'Area', w: 82 }, { label: 'NIS2', w: 26 }, { label: 'Answered', w: 16, align: 'right' }, { label: 'Score', w: 23 }, { label: 'Status', w: 31 }];
  const rowH = 7.4, headH = 6.6;
  const head = () => {
    setColor(doc, 'ink', 'fill');
    doc.rect(PDF.MARGIN, y, PDF.CONTENT_W, headH, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); setColor(doc, 'white', 'text');
    let cx = PDF.MARGIN;
    cols.forEach(c => { const tx = c.align === 'right' ? cx + c.w - 2 : cx + 2; doc.text(c.label.toUpperCase(), tx, y + 4.4, c.align === 'right' ? { align: 'right' } : undefined); cx += c.w; });
    y += headH;
  };
  head();
  sum.areas.forEach((s, i) => {
    if (y + rowH > PDF.FOOT - 4) { y = pdfBeginPage(null); head(); }
    if (i % 2 === 1) { setColor(doc, 'hair', 'fill'); doc.rect(PDF.MARGIN, y, PDF.CONTENT_W, rowH, 'F'); }
    const band = scoreBand(s.score);
    let cx = PDF.MARGIN;
    doc.setFontSize(7.8);
    doc.setFont('helvetica', 'bold'); setColor(doc, 'text', 'text');
    let t = `${s.area.id}. ${s.area.title}`;
    while (doc.getTextWidth(t) > cols[0].w - 3) t = t.slice(0, -2) + '…';
    doc.text(t, cx + 2, y + 4.8); cx += cols[0].w;
    doc.setFont('helvetica', 'normal'); setColor(doc, 'muted', 'text');
    let art = s.area.art; while (doc.getTextWidth(art) > cols[1].w - 3) art = art.slice(0, -2) + '…';
    doc.text(art, cx + 2, y + 4.8); cx += cols[1].w;
    setColor(doc, 'text', 'text');
    doc.text(`${s.answered}/${s.qs.length}`, cx + cols[2].w - 2, y + 4.8, { align: 'right' }); cx += cols[2].w;
    const bw = 11;
    setColor(doc, 'border', 'fill'); doc.roundedRect(cx + 2, y + 2.6, bw, 2.2, 1, 1, 'F');
    if (s.score) { setColor(doc, band.sev, 'fill'); doc.roundedRect(cx + 2, y + 2.6, Math.max(1.2, bw * s.score), 2.2, 1, 1, 'F'); }
    doc.setFont('helvetica', 'bold'); setColor(doc, band.sev === 'muted' ? 'faint' : band.sev, 'text');
    doc.text(fmtPct(s.score), cx + bw + 4, y + 4.8); cx += cols[3].w;
    drawPill(doc, cx + 2, y + 5, band.label.toUpperCase(), band.sev);
    y += rowH;
  });
  setColor(doc, 'border', 'draw'); doc.setLineWidth(0.3);
  doc.line(PDF.MARGIN, y, PDF.MARGIN + PDF.CONTENT_W, y);
  return y + 2;
}

function pdfNis2Gaps(sum) {
  const doc = RPT.doc;
  let y = pdfBeginPage('Gaps and actions');
  y = pdfSectionTitle(y, '2', 'Gaps and Actions', 'Largest first: No, then Yes not evidenced, then Partly. Key measures first within each group');
  const gaps = nis2Gaps(sum);
  if (!gaps.length) {
    return pdfParagraph(y, sum.open ? 'No gaps in the answered questions. Some questions are not answered yet; see section 3.' : 'No gaps: every answered question counts in full.', { size: 9, color: 'muted' });
  }
  const groups = [['no', 'Answered No'], ['unverified', 'Yes, but not evidenced by the check'], ['partly', 'Partly in place']];
  const TX = PDF.MARGIN + 29, TW = PDF.CONTENT_W - 29, LH = 3.8;
  groups.forEach(([state, label]) => {
    const items = gaps.filter(g => g.r.state === state);
    if (!items.length) return;
    y = pdfEnsure(y, 16);
    y += 2;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); setColor(doc, 'ink', 'text');
    doc.text(label, PDF.MARGIN, y + 3);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); setColor(doc, 'faint', 'text');
    doc.text(`${items.length} question${items.length === 1 ? '' : 's'}`, PDF.MARGIN + PDF.CONTENT_W, y + 3, { align: 'right' });
    y += 6.5;
    items.forEach(({ q, r }) => {
      const a = State.answers[q.id] || {};
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
      const lines = [];
      if (r.opt) lines.push(...doc.splitTextToSize(`Check: ${q.check.q} ${r.opt.label}.`, TW));
      else if (r.pending) lines.push(...doc.splitTextToSize(`Check: ${q.check.q} Not answered.`, TW));
      if (a.e) lines.push(...doc.splitTextToSize(`Evidence: ${a.e}`, TW));
      const act = doc.splitTextToSize(`What to do: ${q.action}`, TW);
      const h = 4.6 + (lines.length + act.length) * LH + 2.2;
      y = pdfEnsure(y, h);
      drawPill(doc, PDF.MARGIN + 1, y + 3, r.state === 'no' ? 'NO' : RESULT_PILL[r.state], r.sev);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); setColor(doc, 'ink', 'text');
      doc.text(`${q.id}   ${q.title}`, TX, y + 3);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); setColor(doc, 'faint', 'text');
      doc.text(`NIS2 ${q.art}${q.key ? '  ·  KEY MEASURE' : ''}`, PDF.MARGIN + PDF.CONTENT_W, y + 3, { align: 'right' });
      y += 4.6;
      doc.setFontSize(8);
      setColor(doc, 'muted', 'text');
      lines.forEach(l => { doc.text(l, TX, y + 2); y += LH; });
      setColor(doc, 'text', 'text');
      act.forEach(l => { doc.text(l, TX, y + 2); y += LH; });
      y += 2.2;
    });
  });
  return y;
}

// Table with wrapped cells. A cell is text or { text, bold, color, pill, sev }.
function pdfWrapTable(y, cols, rows) {
  const doc = RPT.doc;
  const headH = 6.6, LH = 3.6, PAD = 2.2;
  const head = () => {
    setColor(doc, 'ink', 'fill');
    doc.rect(PDF.MARGIN, y, PDF.CONTENT_W, headH, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); setColor(doc, 'white', 'text');
    let cx = PDF.MARGIN;
    cols.forEach(c => { doc.text(c.label.toUpperCase(), cx + 2, y + 4.4); cx += c.w; });
    y += headH;
  };
  head();
  rows.forEach((row, ri) => {
    doc.setFontSize(7.8);
    const cells = row.map((cell, ci) => {
      const obj = cell == null ? { text: '' } : typeof cell === 'object' ? cell : { text: cell };
      doc.setFont('helvetica', obj.bold ? 'bold' : 'normal');
      return { ...obj, lines: obj.pill ? [] : doc.splitTextToSize(String(obj.text == null ? '' : obj.text), cols[ci].w - 3.5) };
    });
    const h = Math.max(1, ...cells.map(c => c.lines.length)) * LH + PAD * 2 - 0.6;
    if (y + h > PDF.FOOT - 4) { y = pdfBeginPage(null); head(); }
    if (ri % 2 === 1) { setColor(doc, 'hair', 'fill'); doc.rect(PDF.MARGIN, y, PDF.CONTENT_W, h, 'F'); }
    let cx = PDF.MARGIN;
    cells.forEach((c, ci) => {
      if (c.pill) drawPill(doc, cx + 2, y + PAD + 2.7, c.text, c.sev);
      else {
        doc.setFont('helvetica', c.bold ? 'bold' : 'normal'); doc.setFontSize(7.8);
        setColor(doc, c.color || 'text', 'text');
        c.lines.forEach((l, li) => doc.text(l, cx + 2, y + PAD + 2.6 + li * LH));
      }
      cx += cols[ci].w;
    });
    y += h;
  });
  setColor(doc, 'border', 'draw'); doc.setLineWidth(0.3);
  doc.line(PDF.MARGIN, y, PDF.MARGIN + PDF.CONTENT_W, y);
  doc.setFont('helvetica', 'normal');
  return y + 2;
}

function pdfNis2Answers(sum) {
  const doc = RPT.doc;
  let y = pdfBeginPage('Answers by area');
  y = pdfSectionTitle(y, '3', 'Answers by Area', 'Every question with its answer, check, evidence reference and result');
  const cols = [{ label: 'No.', w: 10 }, { label: 'Question', w: 82 }, { label: 'Answer', w: 15 }, { label: 'Check and evidence', w: 45 }, { label: 'Result', w: 26 }];
  sum.areas.forEach(s => {
    y = pdfEnsure(y, 24);
    y += 1;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); setColor(doc, 'ink', 'text');
    doc.text(`${s.area.id}   ${s.area.title}`, PDF.MARGIN, y + 3);
    const band = scoreBand(s.score);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); setColor(doc, 'muted', 'text');
    const right = `NIS2 ${s.area.art}  ·  `;
    const scoreTxt = `Score ${fmtPct(s.score)}`;
    doc.setFont('helvetica', 'bold');
    const sw = doc.getTextWidth(scoreTxt);
    setColor(doc, band.sev === 'muted' ? 'faint' : band.sev, 'text');
    doc.text(scoreTxt, PDF.MARGIN + PDF.CONTENT_W, y + 3, { align: 'right' });
    doc.setFont('helvetica', 'normal'); setColor(doc, 'muted', 'text');
    doc.text(right, PDF.MARGIN + PDF.CONTENT_W - sw, y + 3, { align: 'right' });
    y += 6;
    const rows = s.res.map(({ q, r }) => {
      const a = State.answers[q.id] || {};
      const ans = (NIS2_ANSWERS.find(o => o.v === a.a) || {}).label || '—';
      const notes = [];
      if (q.check && a.a === 'yes') notes.push(r.opt ? `${q.check.q} ${r.opt.label}.` : `${q.check.q} Not answered.`);
      if (a.e) notes.push(`Evidence: ${a.e}`);
      return [
        { text: q.id, bold: true },
        { text: q.q + (q.key ? '  (key measure)' : '') },
        { text: ans, color: a.a ? 'text' : 'faint', bold: !!a.a },
        { text: notes.join(' ') || '—', color: notes.length ? 'muted' : 'faint' },
        { pill: true, text: RESULT_PILL[r.state], sev: r.sev }
      ];
    });
    y = pdfWrapTable(y, cols, rows);
    y += 4;
  });
}

function pdfNis2Method(sum) {
  let y = pdfBeginPage('Method and sources');
  y = pdfSectionTitle(y, '4', 'Method and Sources', 'How the answers were scored and where the questions come from');
  y = pdfSubhead(y, 'Scope');
  const scope = [
    `Entity type: ${State.scope.entityType || 'not confirmed'}.`,
    `Member State: ${State.scope.memberState || 'not given'}.`,
    `Sector: ${(State.scope.sector || '').trim() || 'not given'}.`
  ].join(' ');
  y = pdfParagraph(y, `The questions were answered for the OT environment of ${(State.report.site || '').trim() || 'the site'}. ${scope} The assessment covers 45 questions in 15 areas, based on Articles 3, 20, 21, 23, 32 and 33 of the NIS2 Directive.`, { size: 9 });
  y += 3;
  y = pdfSubhead(y, 'Scoring');
  [
    'Yes counts 100%. Partly counts 50%. No counts 0%. N/A is left out of the score.',
    '20 questions have a check question that is asked after Yes. When the check does not confirm the Yes, or is not answered, the Yes counts as Partly and is shown as Not evidenced. Where a check asks about a date, the window is 12 months.',
    'Each area scores the average of its answered questions. The overall score is the average of the areas with at least one scored answer.',
    'Areas score 80% or more as Largely in place, 50% to 79% as Partly in place, and below 50% as Major gaps.'
  ].forEach(t => { y = pdfBullet(y, t, { size: 9, lh: 4.5 }); });
  y += 3;
  y = pdfSubhead(y, 'Sources');
  [
    'Directive (EU) 2022/2555 (NIS2), the official text published on EUR-Lex. Every question cites the article it comes from.',
    'Commission Implementing Regulation (EU) 2024/2690, Annex. Used as guidance only: legally it applies to digital providers such as cloud, data centre and managed service providers, but it describes the Article 21 measures in detail.',
    'IEC 62443 series, shown as cross-references on how to meet a measure in an industrial environment.'
  ].forEach(t => { y = pdfBullet(y, t, { size: 9, lh: 4.5 }); });
  y = pdfParagraph(y, 'All sources are official EU texts and an international standard; no vendor or consultancy material was used.', { size: 8.5, color: 'muted' });
  y += 3;
  y = pdfSubhead(y, 'Limitations');
  y = pdfParagraph(y, 'This is a self-assessment based on the answers given. The tool does not review the evidence behind an answer; the check questions only test the most common reasons a Yes is too optimistic. It is not an audit, a certification or legal advice, and it does not decide whether NIS2 applies or whether the organisation complies. NIS2 applies through national law, which can add requirements or set different details, so check the law and guidance of the Member State as well. The results support, but do not replace, a review by people who know the site.', { size: 9, color: 'muted' });
}

function fillModuleText() {
  const v = document.getElementById('about-version'); if (v) v.textContent = 'v' + APP_VERSION;
  if (PD_WEBSITE) {
    document.querySelectorAll('.pd-site-link').forEach(a => { a.href = PD_WEBSITE; a.textContent = PD_WEBSITE.replace(/^https?:\/\//, '').replace(/\/$/, ''); });
    document.querySelectorAll('[data-pd-site]').forEach(el => { el.hidden = false; });
  }
  const tb = document.getElementById('help-areas');
  if (tb) tb.innerHTML = NIS2_AREAS.map(a => {
    const qs = NIS2_QUESTIONS.filter(q => q.area === a.id);
    return `<tr><td>${a.id}. ${escapeHtml(a.title)}</td><td>${escapeHtml(a.art)}</td><td>${qs.length}</td><td>${qs.filter(q => q.check).length}</td></tr>`;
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
