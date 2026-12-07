// Scoring, the Self-Assessment and Results pages, Setup, saving and CSV export.

const STORE_KEY = 'pd-nis2-answers-v1';
const SAVE_TOOL_ID = 'plant-defence-nis2-self-assessment';
const Q_BY_ID = Object.fromEntries(NIS2_QUESTIONS.map(q => [q.id, q]));

// The result of one question: what it counts as and how it is shown.
function nis2Result(q) {
  const a = State.answers[q.id] || {};
  const ans = a.a || '';
  if (!ans) return { state: 'open', score: null, label: 'Not answered', sev: 'muted' };
  if (ans === 'na') return { state: 'na', score: null, label: 'Not applicable', sev: 'muted' };
  if (ans === 'no') return { state: 'no', score: 0, label: 'Gap', sev: 'crit' };
  if (ans === 'partly') return { state: 'partly', score: 0.5, label: 'Partly', sev: 'warn' };
  if (!q.check) return { state: 'yes', score: 1, label: 'Yes', sev: 'ok' };
  const opt = q.check.options.find(o => o.v === a.c);
  if (opt && opt.ok) return { state: 'verified', score: 1, label: 'Verified', sev: 'ok', opt };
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
function nis2Summary() {
  const areas = NIS2_AREAS.map(area => {
    const qs = NIS2_QUESTIONS.filter(q => q.area === area.id);
    const res = qs.map(q => ({ q, r: nis2Result(q) }));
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
    total: NIS2_QUESTIONS.length,
    answered: all.filter(x => x.r.state !== 'open').length,
    yes: count('yes') + count('verified'), verified: count('verified'), unverified: count('unverified'),
    partly: count('partly'), no: count('no'), na: count('na'), open: count('open'),
    checksAsked: all.filter(x => x.q.check && (State.answers[x.q.id] || {}).a === 'yes').length
  };
}

// Gaps, largest first: No, then Yes not evidenced, then Partly. Key measures first within each group.
function nis2Gaps(sum) {
  const rank = { no: 0, unverified: 1, partly: 2 };
  const order = Object.fromEntries(NIS2_QUESTIONS.map((q, i) => [q.id, i]));
  return (sum || nis2Summary()).all
    .filter(x => x.r.state in rank)
    .sort((a, b) => (rank[a.r.state] - rank[b.r.state]) || ((b.q.key ? 1 : 0) - (a.q.key ? 1 : 0)) || (order[a.q.id] - order[b.q.id]));
}

function guideText(q) {
  return q.guide && q.guide.length ? 'Regulation 2024/2690 Annex ' + q.guide.join(', ') : '';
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
  if (sel && sel.options.length <= 1) {
    sel.innerHTML = '<option value="">All areas</option>' + NIS2_AREAS.map(a => `<option value="${a.id}">${a.id}. ${escapeHtml(a.title)}</option>`).join('');
  }
  host.innerHTML = NIS2_AREAS.map(area => `
    <div class="panel area${State.collapsed[area.id] ? ' collapsed' : ''}" id="area-${area.id}">
      <div class="area-head" onclick="toggleArea('${area.id}')">
        <div class="area-num">${area.id}</div>
        <div><div class="area-title">${escapeHtml(area.title)}</div><div class="area-art">NIS2 ${escapeHtml(area.art)}</div></div>
        <div class="area-meta" id="area-meta-${area.id}"></div>
        <span class="area-chev"></span>
      </div>
      <div class="area-body">
        <div class="area-intro">${escapeHtml(area.intro)}</div>
        ${NIS2_QUESTIONS.filter(q => q.area === area.id).map(q => `<div class="q" id="q-${q.id.replace('.', '-')}" data-qid="${q.id}">${questionHtml(q)}</div>`).join('')}
      </div>
    </div>`).join('');
  NIS2_AREAS.forEach(a => renderAreaMeta(a.id));
  applyQuestionFilter();
}

function questionHtml(q) {
  const a = State.answers[q.id] || {};
  const r = nis2Result(q);
  const tags = [`<span class="pill muted">NIS2 ${escapeHtml(q.art)}</span>`];
  if (q.key) tags.push('<span class="pill info">Key measure</span>');
  if (q.check) tags.push('<span class="pill muted">Check after Yes</span>');
  const seg = NIS2_ANSWERS.map(o => `<button type="button" class="a-${o.v}${a.a === o.v ? ' on' : ''}" aria-pressed="${a.a === o.v}" onclick="setAnswer('${q.id}','${o.v}')">${o.label}</button>`).join('');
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
        <div class="q-check-q">${escapeHtml(q.check.q)}</div>
        <div class="q-opts">${opts}</div>
        <div class="q-check-res">${res}</div>
      </div>`;
  }
  const refs = [guideText(q), ...(q.iec || [])].filter(Boolean).join('  ·  ');
  return `
    <div class="q-id">${q.id}</div>
    <div>
      <div class="q-text">${escapeHtml(q.q)}</div>
      <div class="q-tags">${tags.join('')}</div>
      <div class="q-help">${escapeHtml(q.help)}</div>
      ${refs ? `<div class="q-refs">${escapeHtml(refs)}</div>` : ''}
      <div class="seg-group" role="group" aria-label="Answer to ${q.id}">${seg}</div>
      ${check}
      <div class="q-ev"><label for="ev-${q.id.replace('.', '-')}">Evidence reference</label><input class="filter" id="ev-${q.id.replace('.', '-')}" maxlength="200" placeholder="Optional, e.g. document name and date" value="${escapeAttr(a.e || '')}" oninput="setEvidence('${q.id}',this.value)"></div>
    </div>`;
}

function renderQuestion(id) {
  const q = Q_BY_ID[id];
  const el = document.getElementById('q-' + id.replace('.', '-'));
  if (q && el) el.innerHTML = questionHtml(q);
  renderAreaMeta(q.area);
  renderSummary();
  renderResults();
  applyQuestionFilter();
}

function renderAreaMeta(areaId) {
  const el = document.getElementById('area-meta-' + areaId);
  if (!el) return;
  const s = nis2Summary().areas.find(a => a.area.id === areaId);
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
  const sum = nis2Summary();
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
  const el = document.getElementById('area-' + id);
  if (el) el.classList.toggle('collapsed', !!State.collapsed[id]);
}
function setAllAreas(collapsed) {
  NIS2_AREAS.forEach(a => { State.collapsed[a.id] = collapsed; const el = document.getElementById('area-' + a.id); if (el) el.classList.toggle('collapsed', collapsed); });
}

// Filters hide questions and areas; a filtered area opens so its questions are visible.
function applyQuestionFilter() {
  const text = (document.getElementById('q-search')?.value || '').toLowerCase().trim();
  const fArea = document.getElementById('q-area')?.value || '';
  const fShow = document.getElementById('q-show')?.value || '';
  const filtering = !!(text || fArea || fShow);
  NIS2_AREAS.forEach(area => {
    let visible = 0;
    NIS2_QUESTIONS.filter(q => q.area === area.id).forEach(q => {
      const r = nis2Result(q);
      let show = !fArea || fArea === area.id;
      if (show && text) show = [q.id, q.q, q.help, q.title, q.art].join(' ').toLowerCase().includes(text);
      if (show && fShow === 'open') show = r.state === 'open' || !!r.pending;
      if (show && fShow === 'gaps') show = ['no', 'partly', 'unverified'].includes(r.state);
      if (show && fShow === 'unverified') show = r.state === 'unverified';
      const el = document.getElementById('q-' + q.id.replace('.', '-'));
      if (el) el.classList.toggle('hidden', !show);
      if (show) visible++;
    });
    const ael = document.getElementById('area-' + area.id);
    if (ael) {
      ael.style.display = visible ? '' : 'none';
      if (filtering && visible) ael.classList.remove('collapsed');
      else ael.classList.toggle('collapsed', !!State.collapsed[area.id]);
    }
  });
}

// ---- Results page ----
function renderResults() {
  const sum = nis2Summary();
  const tb = document.getElementById('area-tbody');
  if (tb) tb.innerHTML = sum.areas.map(s => {
    const band = scoreBand(s.score);
    const w = s.score == null ? 0 : Math.round(s.score * 100);
    return `<tr>
      <td><strong>${s.area.id}. ${escapeHtml(s.area.title)}</strong></td>
      <td class="muted">${escapeHtml(s.area.art)}</td>
      <td>${s.answered} of ${s.qs.length}</td>
      <td style="white-space:nowrap"><span class="score-bar"><span class="${band.sev}" style="width:${w}%"></span></span>${fmtPct(s.score)}</td>
      <td><span class="pill ${band.sev}">${band.label}</span></td>
    </tr>`;
  }).join('');
  const gb = document.getElementById('gap-tbody');
  if (gb) {
    const gaps = nis2Gaps(sum);
    gb.innerHTML = gaps.length ? gaps.map(({ q, r }) => `<tr>
      <td><strong>${q.id}</strong></td>
      <td class="wrap"><strong>${escapeHtml(q.title)}</strong>${q.key ? ' <span class="pill info">Key measure</span>' : ''}<div class="muted" style="font-size:12px;margin-top:2px">NIS2 ${escapeHtml(q.art)}${r.opt ? '  ·  Check: ' + escapeHtml(r.opt.label) : r.pending ? '  ·  Check not answered' : ''}</div></td>
      <td><span class="pill ${r.sev}">${r.state === 'no' ? 'No' : r.label}</span></td>
      <td class="wrap">${escapeHtml(q.action)}</td>
    </tr>`).join('')
      : `<tr><td class="empty" colspan="4" style="text-align:center;color:var(--text-muted);padding:22px">${sum.answered ? 'No gaps in the answered questions.' : 'No answers yet. Start on the Self-Assessment page.'}</td></tr>`;
  }
}

function csvCell(v) { const s = String(v == null ? '' : v); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
function exportAnswersCsv() {
  const head = ['No.', 'Area', 'NIS2 article', 'Key measure', 'Question', 'Answer', 'Check question', 'Check answer', 'Result', 'Counts as', 'Evidence reference', 'What to do'];
  const rows = NIS2_QUESTIONS.map(q => {
    const a = State.answers[q.id] || {};
    const r = nis2Result(q);
    const area = NIS2_AREAS.find(x => x.id === q.area);
    const ansLabel = (NIS2_ANSWERS.find(o => o.v === a.a) || {}).label || '';
    return [q.id, area.title, q.art, q.key ? 'Yes' : '', q.q, ansLabel,
      q.check && a.a === 'yes' ? q.check.q : '', r.opt ? r.opt.label : '',
      r.label, r.score == null ? '' : Math.round(r.score * 100) + '%', a.e || '',
      ['no', 'partly', 'unverified'].includes(r.state) ? q.action : ''];
  });
  const csv = [head, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n');
  downloadText('﻿' + csv, `Plant_Defence_NIS2_Self-Assessment_${fileSite()}_${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv');
  toast('ok', 'CSV exported');
}

// ---- Setup, saving and browser storage ----
function setDetail(k, v) {
  if (k === 'classification') State.config.reportClassification = v; else State.report[k] = v;
  markChanged(); updateSetupSummary();
}
function setScope(k, v) { State.scope[k] = v; markChanged(); }

function syncSetupFields() {
  const ms = document.getElementById('sc-ms');
  if (ms && ms.options.length <= 1) ms.innerHTML = '<option value="">Not selected</option>' + EU_MEMBER_STATES.map(m => `<option>${m}</option>`).join('');
  const dl = document.getElementById('sector-list');
  if (dl && !dl.options.length) dl.innerHTML = NIS2_SECTORS.map(s => `<option value="${escapeAttr(s)}">`).join('');
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
  set('rpt-org', State.report.org); set('rpt-site', State.report.site); set('rpt-reviewer', State.report.reviewer);
  set('rpt-class', State.config.reportClassification);
  set('sc-type', State.scope.entityType); set('sc-ms', State.scope.memberState); set('sc-sector', State.scope.sector);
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
// Only known questions, answers and check options are taken from a file.
function applySnapshot(data) {
  if (!data || data.tool !== SAVE_TOOL_ID || typeof data.answers !== 'object') throw new Error('Not a file saved by the NIS2 Self-Assessment');
  const str = (v, n) => String(v == null ? '' : v).slice(0, n);
  const answers = {};
  Object.entries(data.answers).forEach(([id, a]) => {
    const q = Q_BY_ID[id];
    if (!q || !a || typeof a !== 'object') return;
    const out = {};
    if (NIS2_ANSWERS.some(o => o.v === a.a)) out.a = a.a;
    if (out.a === 'yes' && q.check && q.check.options.some(o => o.v === a.c)) out.c = a.c;
    if (a.e) out.e = str(a.e, 200);
    if (out.a || out.e) answers[id] = out;
  });
  State.answers = answers;
  const r = data.report || {}, s = data.scope || {};
  State.report = { org: str(r.org, 120), site: str(r.site, 120), reviewer: str(r.reviewer, 120) };
  State.config.reportClassification = str(r.classification, 120);
  State.scope = {
    entityType: ['Essential entity', 'Important entity'].includes(s.entityType) ? s.entityType : '',
    memberState: EU_MEMBER_STATES.includes(s.memberState) ? s.memberState : '',
    sector: str(s.sector, 80)
  };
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
  downloadText(JSON.stringify(snapshot(), null, 2), `Plant_Defence_NIS2_answers_${fileSite()}_${new Date().toISOString().slice(0, 10)}.json`, 'application/json');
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
