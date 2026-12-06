// PDF report layout (jsPDF).
const PDF_COLORS = {
  text:    [17, 24, 39],
  muted:   [100, 116, 139],
  faint:   [148, 163, 184],
  brand:   [13, 148, 136],
  brandDk: [15, 118, 110],
  brandSoft:[204, 251, 241],
  ok:      [16, 185, 129],
  okSoft:  [209, 250, 229],
  warn:    [217, 119, 6],
  warnSoft:[254, 243, 199],
  crit:    [220, 38, 38],
  critSoft:[254, 226, 226],
  border:  [226, 232, 240],
  hair:    [241, 245, 249],
  surface: [248, 250, 252],
  white:   [255, 255, 255],
  ink:     [30, 41, 59]
};
const PDF = { MARGIN: 16, PAGE_W: 210, PAGE_H: 297, CONTENT_W: 178, CONTENT_H: 265, FOOT: 285, HEAD: 14 };

function setColor(doc, key, what = 'text') {
  const c = PDF_COLORS[key] || PDF_COLORS.text;
  if (what === 'text') doc.setTextColor(...c);
  else if (what === 'fill') doc.setFillColor(...c);
  else if (what === 'draw') doc.setDrawColor(...c);
}
function pct(n, d) { return d > 0 ? Math.round(n / d * 100) + '%' : '—'; }
function sevByRatio(n, d, hi, lo) {
  if (d === 0) return 'muted';
  const p = n / d;
  return p >= hi ? 'ok' : p >= lo ? 'warn' : 'crit';
}
function fmtLongDate(d) {
  return (d || new Date()).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
}

let RPT = null;
const PDF_TOTAL_PAGES = '{tp}';

function reportClassification() {
  const c = (State.config && State.config.reportClassification || '').trim();
  return c || 'CONFIDENTIAL';
}
function reportClassificationShort() {
  const full = reportClassification();
  return full.split(/[\u2014\-\u00B7|]/)[0].trim().toUpperCase() || 'CONFIDENTIAL';
}

function pdfNewReport(doc, meta) {
  const d = new Date();
  const ymd = d.toISOString().slice(0, 10).replace(/-/g, '');
  const stInit = String(meta.station || 'XX').replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase() || 'SITE';
  meta.ref = `PDT-FW-${stInit}-${ymd}`;
  meta.version = APP_VERSION;
  meta.revision = '1.0';
  meta.generated = d;
  RPT = { doc, meta, page: 0, section: '' };
}

function pdfBeginPage(sectionLabel) {
  const doc = RPT.doc;
  if (RPT.page > 0) doc.addPage();
  RPT.page++;
  if (sectionLabel != null) RPT.section = sectionLabel;

  const logoH = 3.6, logoW = logoH * PD_LOGO_RATIO;
  doc.addImage(PD_LOGO_ON_LIGHT_PNG, 'PNG', PDF.MARGIN, 6.3, logoW, logoH, 'pd-logo-light', 'FAST');
  doc.setFont('helvetica', 'normal');
  setColor(doc, 'faint', 'text');
  doc.setFontSize(7.6);
  doc.text('\u00B7  Firewall Review  \u00B7  ' + RPT.meta.station, PDF.MARGIN + logoW + 2.5, 9.3);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  setColor(doc, 'muted', 'text');
  doc.text((RPT.section || '').toUpperCase(), PDF.PAGE_W - PDF.MARGIN, 9.3, { align: 'right' });
  setColor(doc, 'border', 'draw');
  doc.setLineWidth(0.3);
  doc.line(PDF.MARGIN, 12.5, PDF.PAGE_W - PDF.MARGIN, 12.5);

  pdfFooter();
  return PDF.HEAD + 6;
}

function pdfFooter() {
  const doc = RPT.doc;
  setColor(doc, 'border', 'draw');
  doc.setLineWidth(0.3);
  doc.line(PDF.MARGIN, PDF.FOOT, PDF.PAGE_W - PDF.MARGIN, PDF.FOOT);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.3);
  setColor(doc, 'faint', 'text');
  doc.text(`${RPT.meta.ref}  \u00B7  ${fmtLongDate()}`, PDF.MARGIN, PDF.FOOT + 5);
  doc.setFont('helvetica', 'bold');
  doc.text(reportClassificationShort(), PDF.PAGE_W / 2, PDF.FOOT + 5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.text(`Page ${RPT.page} of ${PDF_TOTAL_PAGES}`, PDF.PAGE_W - PDF.MARGIN, PDF.FOOT + 5, { align: 'right' });
}

function pdfEnsure(y, need) {
  if (y + need > PDF.FOOT - 4) return pdfBeginPage(null);
  return y;
}

function pdfSectionTitle(y, num, title, subtitle) {
  const doc = RPT.doc;
  y = pdfEnsure(y, subtitle ? 24 : 20);
  if (num) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(34);
    doc.setTextColor(226, 232, 240);
    doc.text(String(num), PDF.MARGIN - 1, y + 7);
  }
  const tx = num ? PDF.MARGIN + (String(num).length > 1 ? 17 : 11) : PDF.MARGIN;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  setColor(doc, 'ink', 'text');
  doc.text(title, tx, y + 4);
  if (subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    setColor(doc, 'muted', 'text');
    doc.text(subtitle, tx, y + 9.5);
  }
  y += subtitle ? 12.5 : 8;
  setColor(doc, 'brand', 'fill');
  doc.rect(PDF.MARGIN, y, 14, 0.9, 'F');
  setColor(doc, 'border', 'draw');
  doc.setLineWidth(0.3);
  doc.line(PDF.MARGIN + 14, y + 0.45, PDF.MARGIN + PDF.CONTENT_W, y + 0.45);
  return y + 6;
}

function pdfSubhead(y, title) {
  const doc = RPT.doc;
  y = pdfEnsure(y, 9);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  setColor(doc, 'ink', 'text');
  doc.text(title, PDF.MARGIN, y);
  return y + 5;
}

function pdfParagraph(y, text, opts = {}) {
  const doc = RPT.doc;
  const size = opts.size || 9.5;
  const color = opts.color || 'text';
  const lh = opts.lh || 4.8;
  const indent = opts.indent || 0;
  const width = PDF.CONTENT_W - indent;
  doc.setFont('helvetica', opts.bold ? 'bold' : 'normal');
  doc.setFontSize(size);
  setColor(doc, color, 'text');
  const lines = doc.splitTextToSize(text, width);
  lines.forEach(line => {
    y = pdfEnsure(y, lh);
    doc.text(line, PDF.MARGIN + indent, y);
    y += lh;
  });
  return y;
}

function pdfBullet(y, text, opts = {}) {
  const doc = RPT.doc;
  const size = opts.size || 9.5;
  const lh = opts.lh || 4.8;
  const bx = PDF.MARGIN + 3;
  const tx = PDF.MARGIN + 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(size);
  const lines = doc.splitTextToSize(text, PDF.CONTENT_W - 7);
  y = pdfEnsure(y, lh * lines.length);
  if (opts.sev) { setColor(doc, opts.sev, 'fill'); doc.circle(bx, y - 1.3, 0.9, 'F'); }
  else { setColor(doc, 'brand', 'fill'); doc.circle(bx, y - 1.3, 0.7, 'F'); }
  setColor(doc, opts.color || 'text', 'text');
  lines.forEach((line, i) => {
    doc.text(line, tx, y);
    y += lh;
  });
  return y + (opts.gap || 0);
}

function drawPill(doc, x, y, label, severity) {
  const map = {
    crit:  ['critSoft', 'crit'],
    warn:  ['warnSoft', 'warn'],
    ok:    ['okSoft', 'ok'],
    brand: ['brandSoft', 'brandDk'],
    muted: ['surface', 'muted']
  };
  const [bg, fg] = map[severity] || map.muted;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  const w = doc.getTextWidth(label) + 4.5;
  const h = 4.4;
  setColor(doc, bg, 'fill');
  doc.roundedRect(x, y - h + 1.1, w, h, 1.6, 1.6, 'F');
  setColor(doc, fg, 'text');
  doc.text(label, x + 2.25, y - 0.25);
  doc.setFont('helvetica', 'normal');
  return w;
}

function drawMetricCard(doc, x, y, w, h, m) {
  const ac = m.color === 'ok' ? 'ok' : m.color === 'warn' ? 'warn' : m.color === 'crit' ? 'crit' : 'brand';
  setColor(doc, 'surface', 'fill');
  doc.roundedRect(x, y, w, h, 1.6, 1.6, 'F');
  setColor(doc, ac, 'fill');
  doc.rect(x + 1.6, y, w - 3.2, 1.1, 'F');
  setColor(doc, 'border', 'draw');
  doc.setLineWidth(0.25);
  doc.roundedRect(x, y, w, h, 1.6, 1.6, 'S');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.6);
  setColor(doc, 'muted', 'text');
  doc.text(m.label.toUpperCase(), x + 4.5, y + 6.2);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  setColor(doc, ac === 'brand' ? 'ink' : ac, 'text');
  doc.text(String(m.value), x + 4.5, y + 14.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  setColor(doc, 'faint', 'text');
  doc.text(m.meta || '', x + 4.5, y + h - 2.6);
}

function pdfTable(y, cols, rows, opts = {}) {
  const doc = RPT.doc;
  const rowH = opts.rowH || 6.6;
  const headH = 6.6;
  const drawHead = () => {
    setColor(doc, 'ink', 'fill');
    doc.rect(PDF.MARGIN, y, PDF.CONTENT_W, headH, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    setColor(doc, 'white', 'text');
    let cx = PDF.MARGIN;
    cols.forEach(c => {
      const tx = c.align === 'right' ? cx + c.w - 2 : cx + 2;
      doc.text(c.label.toUpperCase(), tx, y + 4.4, c.align === 'right' ? { align: 'right' } : undefined);
      cx += c.w;
    });
    y += headH;
  };
  drawHead();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  rows.forEach((row, ri) => {
    if (y + rowH > PDF.FOOT - 4) {
      y = pdfBeginPage(null);
      drawHead();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
    }
    if (ri % 2 === 1) { setColor(doc, 'hair', 'fill'); doc.rect(PDF.MARGIN, y, PDF.CONTENT_W, rowH, 'F'); }
    let cx = PDF.MARGIN;
    cols.forEach((c, ci) => {
      const cell = row[ci];
      if (cell == null) { cx += c.w; return; }
      if (typeof cell === 'object' && cell.pill) {
        drawPill(doc, cx + 2, y + 4.5, cell.text, cell.sev);
      } else {
        const obj = typeof cell === 'object' ? cell : { text: cell };
        doc.setFontSize(8);
        doc.setFont('helvetica', obj.bold ? 'bold' : 'normal');
        setColor(doc, obj.color || 'text', 'text');
        let txt = String(obj.text == null ? '' : obj.text);
        const maxW = c.w - 3;
        while (txt.length > 1 && doc.getTextWidth(txt) > maxW) txt = txt.slice(0, -2) + '\u2026';
        const tx = c.align === 'right' ? cx + c.w - 2 : cx + 2;
        doc.text(txt, tx, y + 4.5, c.align === 'right' ? { align: 'right' } : undefined);
        doc.setFont('helvetica', 'normal');
      }
      cx += c.w;
    });
    y += rowH;
  });
  setColor(doc, 'border', 'draw');
  doc.setLineWidth(0.3);
  doc.line(PDF.MARGIN, y, PDF.MARGIN + PDF.CONTENT_W, y);
  return y + 2;
}

function pdfDeviceFindings(y, dev) {
  const doc = RPT.doc;
  const sevRank = { crit: 0, high: 0, warn: 1, medium: 1, info: 2, low: 2 };
  const sevPill = { crit: 'crit', high: 'crit', warn: 'warn', medium: 'warn', info: 'muted', low: 'muted' };
  const statusRank = { fail: 0, warn: 1 };
  const results = dev.results || dev.checks || [];
  const failed = results.filter(r => r.status === 'fail' || r.status === 'warn')
    .sort((a, b) => ((sevRank[a.severity] ?? 3) - (sevRank[b.severity] ?? 3)) || ((statusRank[a.status] ?? 2) - (statusRank[b.status] ?? 2)));
  if (!failed.length) {
    const analysed = results.some(r => r.status === 'pass');
    y = pdfBullet(y, `${dev.hostname || 'device'}: ${analysed ? 'all checks passed.' : 'not analysed: file format not supported.'}`, { size: 8.5, color: 'muted' });
    return y;
  }
  const DET_W = PDF.CONTENT_W - 22, DET_LH = 3.7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const items = failed.slice(0, 14).map(chk => {
    const lines = chk.detail ? doc.splitTextToSize(String(chk.detail), DET_W) : [];
    return { chk, lines, h: 4.4 + (lines.length ? lines.length * DET_LH + 0.9 : 1.1) };
  });
  const blockH = 6 + items.reduce((a, it) => a + it.h, 0) + 3;
  const pageRoom = (PDF.FOOT - 4) - (PDF.HEAD + 6);
  if (y + blockH > PDF.FOOT - 4 && blockH <= pageRoom) y = pdfBeginPage(null);
  y = pdfEnsure(y, 6 + items[0].h);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  setColor(doc, 'ink', 'text');
  doc.text(`${dev.hostname || '—'}${dev.model ? '  ·  ' + dev.model : ''}`, PDF.MARGIN, y + 3);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  setColor(doc, 'faint', 'text');
  doc.text(`${failed.length} issue${failed.length === 1 ? '' : 's'}`, PDF.MARGIN + PDF.CONTENT_W, y + 3, { align: 'right' });
  y += 6;
  items.forEach(({ chk, lines, h }) => {
    y = pdfEnsure(y, h);
    drawPill(doc, PDF.MARGIN + 2, y + 3, (chk.severity || 'info').toUpperCase(), sevPill[chk.severity] || 'muted');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    setColor(doc, 'ink', 'text');
    doc.text(chk.name || chk.id || 'check', PDF.MARGIN + 22, y + 3);
    y += 4.4;
    if (lines.length) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      setColor(doc, 'muted', 'text');
      lines.forEach(line => { doc.text(line, PDF.MARGIN + 22, y + 2); y += DET_LH; });
      y += 0.9;
    } else y += 1.1;
  });
  if (failed.length > 14) y = pdfBullet(y, `+ ${failed.length - 14} further check(s). See the CSV export.`, { size: 8, color: 'faint' });
  return y + 3;
}
