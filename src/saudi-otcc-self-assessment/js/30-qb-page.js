// Scoring, the Self-Assessment and Results pages, Setup, saving and CSV export.
// Framework-specific text comes from QB_META in the question bank.

const STORE_KEY = QB_META.storeKey;
const SAVE_TOOL_ID = QB_META.saveToolId;
const Q_BY_ID = Object.fromEntries(QB_QUESTIONS.map(q => [q.id, q]));
const qid = id => String(id).replace(/\./g, '-');
const refText = s => (QB_META.refPrefix ? QB_META.refPrefix + ' ' : '') + s;

// ---- Facility levels ----
// When the question bank has a level field, only the questions of that level are shown and scored.
// Without a chosen level the module assesses against level 1, which includes every question.
function activeLevel() {
  if (!QB_META.levelKey) return null;
  const f = QB_META.scope.find(x => x.key === QB_META.levelKey);
  const i = f.options.indexOf(State.scope[QB_META.levelKey]);
  return i < 0 ? 1 : i + 1;
}
function levelAssumed() { return !!QB_META.levelKey && !State.scope[QB_META.levelKey]; }
function levelName(l) { return (QB_META.levelNames || {})[l == null ? activeLevel() : l] || ''; }
function qApplies(q) { const l = activeLevel(); return l == null || !q.levels || q.levels.includes(l); }
function qbQuestions() { return QB_QUESTIONS.filter(qApplies); }
function qbAreas() { const qs = qbQuestions(); return QB_AREAS.filter(a => qs.some(q => q.area === a.id)); }
function levelsText(q) { return q.levels ? q.levels.map(l => levelName(l)).join(' · ') : ''; }
// A check option counts at the levels listed in okAt, or always when it has ok: true.
function optOk(o) { return o.okAt ? o.okAt.includes(activeLevel()) : !!o.ok; }
function checkQ(q) {
  return q.check.q.replace('{level}', levelName()).replace('{window}', q.check.window ? q.check.window[activeLevel()] : '');
}
function levelNote() {
  if (!QB_META.levelKey) return '';
  const n = qbQuestions().length, all = QB_QUESTIONS.length;
  return levelAssumed()
    ? `Facility level not determined, so the questions of ${levelName(1)}, the strictest level, are shown: ${n} of ${all}.`
    : `Facility level ${levelName()}: ${n} of the ${all} questions apply.`;
}

// The result of one question: what it counts as and how it is shown.
function qbResult(q) {
  const a = State.answers[q.id] || {};
  const ans = a.a || '';
  if (!ans) return { state: 'open', score: null, label: 'Not answered', sev: 'muted' };
  if (ans === 'na') return { state: 'na', score: null, label: 'Not applicable', sev: 'muted' };
  if (ans === 'no') return { state: 'no', score: 0, label: 'Gap', sev: 'crit' };
  if (ans === 'partly') return { state: 'partly', score: 0.5, label: 'Partly', sev: 'warn' };
  if (!q.check) return { state: 'yes', score: 1, label: 'Yes', sev: 'ok' };
  const opt = q.check.options.find(o => o.v === a.c);
  if (opt && optOk(opt)) return { state: 'verified', score: 1, label: 'Verified', sev: 'ok', opt };
  return { state: 'unverified', score: 0.5, label: 'Not evidenced', sev: 'warn', opt, pending: !opt };
}

function scoreBand(score) {
  if (score == null) return { sev: 'muted', label: 'Not assessed' };
  if (score >= 0.8) return { sev: 'ok', label: 'Largely in place' };
  if (score >= 0.5) return { sev: 'warn', label: 'Partly in place' };
  return { sev: 'crit', label: 'Major gaps' };
}
function fmtPct(score) { return score == null ? '—' : Math.round(score * 100) + '%'; }

// Area score is the mean of its scored questions; overall is the mean of the scored areas.
function qbSummary() {
  const areas = qbAreas().map(area => {
    const qs = qbQuestions().filter(q => q.area === area.id);
    const res = qs.map(q => ({ q, r: qbResult(q) }));
    const scored = res.filter(x => x.r.score != null);
    const score = scored.length ? scored.reduce((s, x) => s + x.r.score, 0) / scored.length : null;
    return { area, qs, res, answered: res.filter(x => x.r.state !== 'open').length, score };
  });
  const scoredAreas = areas.filter(a => a.score != null);
  const overall = scoredAreas.length ? scoredAreas.reduce((s, a) => s + a.score, 0) / scoredAreas.length : null;
  const all = areas.flatMap(a => a.res);
  const count = st => all.filter(x => x.r.state === st).length;
  return {
    areas, overall, all,
    total: qbQuestions().length,
    answered: all.filter(x => x.r.state !== 'open').length,
    yes: count('yes') + count('verified'), verified: count('verified'), unverified: count('unverified'),
    partly: count('partly'), no: count('no'), na: count('na'), open: count('open'),
    checksAsked: all.filter(x => x.q.check && (State.answers[x.q.id] || {}).a === 'yes').length
  };
}

// Gaps, largest first: No, then Yes not evidenced, then Partly. Key measures first within each group.
function qbGaps(sum) {
  const rank = { no: 0, unverified: 1, partly: 2 };
  const order = Object.fromEntries(QB_QUESTIONS.map((q, i) => [q.id, i]));
  return (sum || qbSummary()).all
    .filter(x => x.r.state in rank)
    .sort((a, b) => (rank[a.r.state] - rank[b.r.state]) || ((b.q.key ? 1 : 0) - (a.q.key ? 1 : 0)) || (order[a.q.id] - order[b.q.id]));
}

function guideText(q) {
  return q.guide && q.guide.length && QB_META.guideLabel ? QB_META.guideLabel + ' ' + q.guide.join(', ') : '';
}
function primarySource() { return QB_META.sources[0]; }
function sourceLine(src) {
  return [src.title, src.ref, src.date, src.version].filter(Boolean).join(', ');
}

// ---- Self-Assessment page ----
function renderAll() {
  renderAreas();
  renderSummary();
  renderResults();
  syncSetupFields();
}

function renderAreas() {
  const host = document.getElementById('areas');
  if (!host) return;
  const sel = document.getElementById('q-area');
  if (sel) {
    sel.innerHTML = '<option value="">All areas</option>' + qbAreas().map(a => `<option value="${escapeAttr(a.id)}">${escapeHtml(a.id)}. ${escapeHtml(a.title)}</option>`).join('');
  }
  host.innerHTML = qbAreas().map(area => `
    <div class="panel area${State.collapsed[area.id] ? ' collapsed' : ''}" id="area-${qid(area.id)}">
      <div class="area-head" onclick="toggleArea('${area.id}')">
        <div class="area-num">${escapeHtml(area.id)}</div>
        <div><div class="area-title">${escapeHtml(area.title)}</div><div class="area-art">${escapeHtml(refText(area.art))}</div></div>
        <div class="area-meta" id="area-meta-${qid(area.id)}"></div>
        <span class="area-chev"></span>
      </div>
      <div class="area-body">
        <div class="area-intro">${escapeHtml(area.intro)}</div>
        ${qbQuestions().filter(q => q.area === area.id).map(q => `<div class="q" id="q-${qid(q.id)}" data-qid="${q.id}">${questionHtml(q)}</div>`).join('')}
      </div>
    </div>`).join('');
  qbAreas().forEach(a => renderAreaMeta(a.id));
  const note = document.getElementById('level-note');
  if (note) { note.textContent = levelNote(); note.hidden = !QB_META.levelKey; note.classList.toggle('warn', levelAssumed()); }
  applyQuestionFilter();
}

function questionHtml(q) {
  const a = State.answers[q.id] || {};
  const r = qbResult(q);
  const k = qid(q.id);
  const tags = [`<span class="pill muted">${escapeHtml(refText(q.art))}</span>`];
  if (q.levels) tags.push(`<span class="pill muted" title="Facility levels at which this question applies">${escapeHtml(levelsText(q))}</span>`);
  if (q.key) tags.push('<span class="pill info">Key measure</span>');
  if (q.check) tags.push('<span class="pill muted">Check after Yes</span>');
  const seg = QB_ANSWERS.map(o => `<button type="button" class="a-${o.v}${a.a === o.v ? ' on' : ''}" aria-pressed="${a.a === o.v}" onclick="setAnswer('${q.id}','${o.v}')">${o.label}</button>`).join('');
  let check = '';
  if (q.check && a.a === 'yes') {
    const opts = q.check.options.map(o => `<button type="button" class="${a.c === o.v ? 'on' : ''}" aria-pressed="${a.c === o.v}" onclick="setCheck('${q.id}','${o.v}')">${escapeHtml(o.label)}</button>`).join('');
    const res = r.state === 'verified'
      ? '<span class="pill ok">Verified</span><span>The Yes counts in full.</span>'
      : r.pending
        ? '<span class="pill warn">Check not answered</span><span>Until it is answered, the Yes counts as Partly.</span>'
        : '<span class="pill warn">Not evidenced</span><span>The Yes counts as Partly.</span>';
    check = `<div class="q-check ${r.state === 'verified' ? 'ok' : r.pending ? '' : 'bad'}">
        <div class="q-check-k">Check</div>
        <div class="q-check-q">${escapeHtml(checkQ(q))}</div>
        <div class="q-opts">${opts}</div>
        <div class="q-check-res">${res}</div>
      </div>`;
  }
  const refs = [guideText(q), ...(q.iec || [])].filter(Boolean).join('  ·  ');
  return `
    <div class="q-id">${escapeHtml(q.id)}</div>
    <div>
      <div class="q-text">${escapeHtml(q.q)}</div>
      <div class="q-tags">${tags.join('')}</div>
      <div class="q-help">${escapeHtml(q.help)}</div>
      ${refs ? `<div class="q-refs">${escapeHtml(refs)}</div>` : ''}
      <div class="seg-group" role="group" aria-label="Answer to ${escapeAttr(q.id)}">${seg}</div>
      ${check}
      <div class="q-ev"><label for="ev-${k}">Evidence reference</label><input class="filter" id="ev-${k}" maxlength="200" placeholder="Optional, e.g. document name and date" value="${escapeAttr(a.e || '')}" oninput="setEvidence('${q.id}',this.value)"></div>
    </div>`;
}

function renderQuestion(id) {
  const q = Q_BY_ID[id];
  if (!q) return;
  const el = document.getElementById('q-' + qid(id));
  if (el) el.innerHTML = questionHtml(q);
  renderAreaMeta(q.area);
  renderSummary();
  renderResults();
  applyQuestionFilter();
}

function renderAreaMeta(areaId) {
  const el = document.getElementById('area-meta-' + qid(areaId));
  if (!el) return;
  const s = qbSummary().areas.find(a => a.area.id === areaId);
  if (!s) return;
  const band = scoreBand(s.score);
  el.innerHTML = `<span>${s.answered} of ${s.qs.length} answered</span><span class="pill ${band.sev}">${fmtPct(s.score)}</span>`;
}

function kpiHtml(sum) {
  const band = scoreBand(sum.overall);
  return `
    <div class="kpi ${band.sev === 'muted' ? '' : band.sev}"><div class="kpi-label">Overall Score</div><div class="kpi-value">${fmtPct(sum.overall)}</div><div class="kpi-meta">${band.label.toLowerCase()}</div></div>
    <div class="kpi"><div class="kpi-label">Answered</div><div class="kpi-value">${sum.answered}<span class="unit">/ ${sum.total}</span></div><div class="kpi-meta">${sum.na} not applicable</div></div>
    <div class="kpi ok"><div class="kpi-label">Yes</div><div class="kpi-value">${sum.yes}</div><div class="kpi-meta">${sum.verified} verified by a check</div></div>
    <div class="kpi warn"><div class="kpi-label">Not Evidenced or Partly</div><div class="kpi-value">${sum.unverified + sum.partly}</div><div class="kpi-meta">${sum.unverified} not evidenced, ${sum.partly} partly</div></div>
    <div class="kpi crit"><div class="kpi-label">Gaps</div><div class="kpi-value">${sum.no}</div><div class="kpi-meta">answered No</div></div>`;
}

function renderSummary() {
  const sum = qbSummary();
  ['kpis-assess', 'kpis-results'].forEach(id => { const el = document.getElementById(id); if (el) el.innerHTML = kpiHtml(sum); });
  const cnt = document.getElementById('cnt-answered'); if (cnt) cnt.textContent = `${sum.answered}/${sum.total}`;
}

function setAnswer(id, v) {
  const a = State.answers[id] || (State.answers[id] = {});
  a.a = a.a === v ? '' : v;
  if (a.a !== 'yes') delete a.c;
  markChanged();
  renderQuestion(id);
}
function setCheck(id, v) {
  const a = State.answers[id] || (State.answers[id] = {});
  a.c = a.c === v ? '' : v;
  markChanged();
  renderQuestion(id);
}
function setEvidence(id, v) {
  const a = State.answers[id] || (State.answers[id] = {});
  a.e = v.slice(0, 200);
  markChanged();
}

function toggleArea(id) {
  State.collapsed[id] = !State.collapsed[id];
  const el = document.getElementById('area-' + qid(id));
  if (el) el.classList.toggle('collapsed', !!State.collapsed[id]);
}
function setAllAreas(collapsed) {
  QB_AREAS.forEach(a => { State.collapsed[a.id] = collapsed; const el = document.getElementById('area-' + qid(a.id)); if (el) el.classList.toggle('collapsed', collapsed); });
}

// Filters hide questions and areas; a filtered area opens so its questions are visible.
function applyQuestionFilter() {
  const text = (document.getElementById('q-search')?.value || '').toLowerCase().trim();
  const fArea = document.getElementById('q-area')?.value || '';
  const fShow = document.getElementById('q-show')?.value || '';
  const filtering = !!(text || fArea || fShow);
  qbAreas().forEach(area => {
    let visible = 0;
    qbQuestions().filter(q => q.area === area.id).forEach(q => {
      const r = qbResult(q);
      let show = !fArea || fArea === area.id;
      if (show && text) show = [q.id, q.q, q.help, q.title, q.art].join(' ').toLowerCase().includes(text);
      if (show && fShow === 'open') show = r.state === 'open' || !!r.pending;
      if (show && fShow === 'gaps') show = ['no', 'partly', 'unverified'].includes(r.state);
      if (show && fShow === 'unverified') show = r.state === 'unverified';
      const el = document.getElementById('q-' + qid(q.id));
      if (el) el.classList.toggle('hidden', !show);
      if (show) visible++;
    });
    const ael = document.getElementById('area-' + qid(area.id));
    if (ael) {
      ael.style.display = visible ? '' : 'none';
      if (filtering && visible) ael.classList.remove('collapsed');
      else ael.classList.toggle('collapsed', !!State.collapsed[area.id]);
    }
  });
}

// ---- Results page ----
function renderResults() {
  const sum = qbSummary();
  const tb = document.getElementById('area-tbody');
  if (tb) tb.innerHTML = sum.areas.map(s => {
    const band = scoreBand(s.score);
    const w = s.score == null ? 0 : Math.round(s.score * 100);
    return `<tr>
      <td><strong>${escapeHtml(s.area.id)}. ${escapeHtml(s.area.title)}</strong></td>
      <td class="muted">${escapeHtml(s.area.short || s.area.art)}</td>
      <td>${s.answered} of ${s.qs.length}</td>
      <td style="white-space:nowrap"><span class="score-bar"><span class="${band.sev}" style="width:${w}%"></span></span>${fmtPct(s.score)}</td>
      <td><span class="pill ${band.sev}">${band.label}</span></td>
    </tr>`;
  }).join('');
  const gb = document.getElementById('gap-tbody');
  if (gb) {
    const gaps = qbGaps(sum);
    gb.innerHTML = gaps.length ? gaps.map(({ q, r }) => `<tr>
      <td><strong>${escapeHtml(q.id)}</strong></td>
      <td class="wrap"><strong>${escapeHtml(q.title)}</strong>${q.key ? ' <span class="pill info">Key measure</span>' : ''}<div class="muted" style="font-size:12px;margin-top:2px">${escapeHtml(refText(q.art))}${r.opt ? '  ·  Check: ' + escapeHtml(r.opt.label) : r.pending ? '  ·  Check not answered' : ''}</div></td>
      <td><span class="pill ${r.sev}">${r.state === 'no' ? 'No' : r.label}</span></td>
      <td class="wrap">${escapeHtml(q.action)}</td>
    </tr>`).join('')
      : `<tr><td class="empty" colspan="4" style="text-align:center;color:var(--text-muted);padding:22px">${sum.answered ? 'No gaps in the answered questions.' : 'No answers yet. Start on the Self-Assessment page.'}</td></tr>`;
  }
}

function csvCell(v) { const s = String(v == null ? '' : v); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
function exportAnswersCsv() {
  const head = ['No.', 'Area', QB_META.refHeader].concat(QB_META.levelKey ? ['Levels'] : [], ['Key measure', 'Question', 'Answer', 'Check question', 'Check answer', 'Result', 'Counts as', 'Evidence reference', 'What to do']);
  const rows = qbQuestions().map(q => {
    const a = State.answers[q.id] || {};
    const r = qbResult(q);
    const area = QB_AREAS.find(x => x.id === q.area);
    const ansLabel = (QB_ANSWERS.find(o => o.v === a.a) || {}).label || '';
    return [q.id, area.title, q.art].concat(QB_META.levelKey ? [levelsText(q)] : [], [q.key ? 'Yes' : '', q.q, ansLabel,
      q.check && a.a === 'yes' ? checkQ(q) : '', r.opt ? r.opt.label : '',
      r.label, r.score == null ? '' : Math.round(r.score * 100) + '%', a.e || '',
      ['no', 'partly', 'unverified'].includes(r.state) ? q.action : '']);
  });
  const src = primarySource();
  const foot = [[]].concat(QB_META.levelKey ? [['Facility level', levelAssumed() ? 'Not determined, assessed as ' + levelName(1) : levelName()]] : [],
    [['Source', sourceLine(src)], ['Link', src.url], ['Source last checked', src.checked]]);
  const csv = [head, ...rows, ...foot].map(r => r.map(csvCell).join(',')).join('\r\n');
  downloadText('﻿' + csv, `Plant_Defence_${QB_META.fileTag}_Self-Assessment_${fileSite()}_${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv');
  toast('ok', 'CSV exported');
}

// ---- Setup, scope fields, saving and browser storage ----
function scopeEmpty() { return Object.fromEntries(QB_META.scope.map(f => [f.key, ''])); }

function renderScopeFields() {
  const host = document.getElementById('scope-fields');
  if (!host || host.childElementCount) return;
  const LBL = 'style="display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600;color:var(--text-muted)"';
  host.innerHTML = QB_META.scope.map(f => {
    const id = 'sc-' + f.key;
    if (f.type === 'select') {
      return `<label ${LBL}>${escapeHtml(f.label)}<select class="filter" id="${id}" style="min-width:190px;font-family:var(--sans)" onchange="setScope('${f.key}',this.value)"><option value="">${escapeHtml(f.empty || 'Not selected')}</option>${f.options.map(o => `<option value="${escapeAttr(o)}">${escapeHtml(o)}</option>`).join('')}</select></label>`;
    }
    const list = f.suggestions ? `<datalist id="${id}-list">${f.suggestions.map(o => `<option value="${escapeAttr(o)}">`).join('')}</datalist>` : '';
    return `<label ${LBL}>${escapeHtml(f.label)}<input class="filter" id="${id}" ${f.suggestions ? `list="${id}-list"` : ''} placeholder="${escapeAttr(f.placeholder || '')}" style="min-width:190px;font-family:var(--sans)" oninput="setScope('${f.key}',this.value)">${list}</label>`;
  }).join('');
}

function setDetail(k, v) {
  if (k === 'classification') State.config.reportClassification = v; else State.report[k] = v;
  markChanged(); updateSetupSummary();
}
function setScope(k, v) {
  State.scope[k] = v;
  markChanged();
  if (k === QB_META.levelKey) renderAll();
}

function syncSetupFields() {
  renderScopeFields();
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
  set('rpt-org', State.report.org); set('rpt-site', State.report.site); set('rpt-reviewer', State.report.reviewer);
  set('rpt-class', State.config.reportClassification);
  QB_META.scope.forEach(f => set('sc-' + f.key, State.scope[f.key]));
  const kl = document.getElementById('keep-local'); if (kl) kl.checked = State.keepLocal;
  setRowState('keep', State.keepLocal, State.keepLocal ? '✓ On · answers are kept in this browser' : '');
  updateSetupSummary();
}
function updateSetupSummary() {
  const el = document.getElementById('setup-sum');
  if (!el) return;
  const parts = [State.report.org, State.report.site].map(s => (s || '').trim()).filter(Boolean);
  el.textContent = parts.length ? parts.join(', ') : 'not filled in';
}
function setRowState(zone, on, text) {
  const row = document.querySelector(`.src-row[data-zone="${zone}"]`);
  if (row) row.classList.toggle('loaded', !!on);
  const info = document.getElementById('info-' + zone);
  if (info) info.textContent = text || '';
}

function snapshot() {
  return {
    tool: SAVE_TOOL_ID, version: APP_VERSION, saved: new Date().toISOString(),
    report: { org: State.report.org, site: State.report.site, reviewer: State.report.reviewer, classification: State.config.reportClassification },
    scope: { ...State.scope },
    answers: JSON.parse(JSON.stringify(State.answers))
  };
}
// Only known questions, answers, check options and scope values are taken from a file.
function applySnapshot(data) {
  if (!data || data.tool !== SAVE_TOOL_ID || typeof data.answers !== 'object') throw new Error('Not a file saved by the ' + QB_META.name);
  const str = (v, n) => String(v == null ? '' : v).slice(0, n);
  const answers = {};
  Object.entries(data.answers).forEach(([id, a]) => {
    const q = Q_BY_ID[id];
    if (!q || !a || typeof a !== 'object') return;
    const out = {};
    if (QB_ANSWERS.some(o => o.v === a.a)) out.a = a.a;
    if (out.a === 'yes' && q.check && q.check.options.some(o => o.v === a.c)) out.c = a.c;
    if (a.e) out.e = str(a.e, 200);
    if (out.a || out.e) answers[id] = out;
  });
  State.answers = answers;
  const r = data.report || {}, s = data.scope || {};
  State.report = { org: str(r.org, 120), site: str(r.site, 120), reviewer: str(r.reviewer, 120) };
  State.config.reportClassification = str(r.classification, 120);
  State.scope = scopeEmpty();
  QB_META.scope.forEach(f => {
    const v = s[f.key];
    if (f.type === 'select') State.scope[f.key] = f.options.includes(v) ? v : '';
    else State.scope[f.key] = str(v, 80);
  });
}

function downloadText(text, name, mime) {
  const blob = new Blob([text], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function fileSite() { return ((State.report.site || '').trim() || 'Site').replace(/[^a-zA-Z0-9]+/g, '_'); }

function saveAnswersFile() {
  downloadText(JSON.stringify(snapshot(), null, 2), `Plant_Defence_${QB_META.fileTag}_answers_${fileSite()}_${new Date().toISOString().slice(0, 10)}.json`, 'application/json');
  State.dirty = false;
  setRowState('save', true, `✓ Saved ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} · keep the file confidential`);
  toast('ok', 'Answers saved to a file');
}
async function openAnswersFile(files) {
  if (!files || !files.length) return;
  const file = files[0];
  try {
    applySnapshot(JSON.parse(await file.text()));
    State.dirty = false;
    persistLocal();
    renderAll();
    const n = Object.values(State.answers).filter(a => a.a).length;
    setRowState('open', true, `✓ ${file.name} · ${n} answers`);
    toast('ok', `Opened ${n} answers`);
  } catch (err) {
    console.error(err);
    toast('crit', 'This file could not be opened. Choose a .json file saved by this module.');
  }
}
function clearAnswers() {
  if (Object.keys(State.answers).length && !confirmAction('Remove every answer, check and evidence reference?')) return;
  State.answers = {};
  markChanged();
  renderAll();
  ['demo', 'open'].forEach(z => setRowState(z, false, ''));
  toast('ok', 'All answers cleared');
}
// The confirmation can be switched off for automated tests.
function confirmAction(msg) { return window.PD_NO_CONFIRM ? true : window.confirm(msg); }

function setKeepLocal(on) {
  State.keepLocal = !!on;
  if (State.keepLocal) persistLocal();
  else { try { localStorage.removeItem(STORE_KEY); } catch (e) {} }
  syncSetupFields();
  toast('ok', on ? 'Answers are kept in this browser' : 'Answers removed from this browser');
}
function persistLocal() {
  if (!State.keepLocal) return;
  try { localStorage.setItem(STORE_KEY, JSON.stringify(snapshot())); } catch (e) {}
}
function restoreLocalAnswers() {
  let raw = null;
  try { raw = localStorage.getItem(STORE_KEY); } catch (e) {}
  if (!raw) return;
  try { applySnapshot(JSON.parse(raw)); State.keepLocal = true; }
  catch (e) { try { localStorage.removeItem(STORE_KEY); } catch (e2) {} }
}
function markChanged() {
  State.dirty = true;
  persistLocal();
}
window.addEventListener('beforeunload', e => {
  if (State.dirty && !State.keepLocal && Object.keys(State.answers).length) { e.preventDefault(); e.returnValue = ''; }
});
