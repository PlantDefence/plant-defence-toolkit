// Baseline page: the values every report is compared with. Saved in this browser.
const GPO_BASELINE_KEY = 'pdt-gpo-review-baseline';
const GPO_AUDIT_CHOICES = ['No auditing', 'Success', 'Failure', 'Success, Failure'];

function gpoDefaultBaseline() {
  const b = {};
  GPO_SETTINGS.forEach(s => { b[s.id] = { value: s.def, check: true }; });
  return b;
}

// Accepts only valid values; anything else keeps the default.
function gpoValidValue(s, v) {
  if (s.type === 'num') {
    const n = Number(v);
    return Number.isInteger(n) && n >= 0 && n <= 999 ? n : null;
  }
  if (s.type === 'bool') return /^enabled$/i.test(v) ? 'Enabled' : /^disabled$/i.test(v) ? 'Disabled' : null;
  const set = gpoAuditSet(v);
  return /no auditing/i.test(v) || set.size ? gpoAuditText(set) : null;
}
function gpoCleanBaseline(obj) {
  const b = gpoDefaultBaseline();
  if (!obj || typeof obj !== 'object') return b;
  GPO_SETTINGS.forEach(s => {
    const e = obj[s.id];
    if (!e || typeof e !== 'object') return;
    const v = gpoValidValue(s, e.value);
    if (v !== null) b[s.id].value = v;
    if (typeof e.check === 'boolean') b[s.id].check = e.check;
  });
  return b;
}
function gpoLoadBaseline() {
  try {
    const raw = localStorage.getItem(GPO_BASELINE_KEY);
    if (raw) return gpoCleanBaseline(JSON.parse(raw));
  } catch (e) {
    // Browser storage is blocked or the saved value is damaged: use the defaults.
  }
  return gpoDefaultBaseline();
}
function gpoSaveBaseline() {
  try {
    localStorage.setItem(GPO_BASELINE_KEY, JSON.stringify(State.baseline));
  } catch (e) {
    // Browser storage is blocked: the baseline then lasts until the page is closed.
  }
}
State.baseline = gpoLoadBaseline();

function gpoBaselineChanges() {
  let changed = 0, off = 0;
  GPO_SETTINGS.forEach(s => {
    const b = State.baseline[s.id];
    if (!b.check) off++;
    else if (String(b.value) !== String(s.def)) changed++;
  });
  return { changed, off };
}
function gpoBaselineSummary() {
  const { changed, off } = gpoBaselineChanges();
  const parts = [];
  if (!changed && !off) return 'default values';
  if (changed) parts.push(`${changed} setting${changed === 1 ? '' : 's'} changed from the default`);
  if (off) parts.push(`${off} setting${off === 1 ? '' : 's'} switched off`);
  return parts.join(', ');
}

function updateGpoBaseline(id, field, value) {
  const s = GPO_SETTINGS.find(x => x.id === id);
  if (!s) return;
  if (field === 'check') State.baseline[id].check = !!value;
  else {
    const v = gpoValidValue(s, value);
    if (v === null) { toast('warn', `${s.name}: enter a whole number from 0 to 999`); renderGpoBaselineEditor(); return; }
    State.baseline[id].value = v;
  }
  gpoSaveBaseline();
  renderGpoBaselineEditor();
  renderGpoAudit();
}
function resetGpoBaseline() {
  const { changed, off } = gpoBaselineChanges();
  if (!changed && !off) { toast('ok', 'The baseline already has the default values'); return; }
  State.baseline = gpoDefaultBaseline();
  gpoSaveBaseline();
  renderGpoBaselineEditor();
  renderGpoAudit();
  toast('ok', 'Baseline reset to the default values');
}
function exportGpoBaseline() {
  const data = {
    tool: 'Plant Defence Toolkit: GPO Review',
    version: APP_VERSION,
    exported: new Date().toISOString().slice(0, 10),
    baseline: GPO_SETTINGS.map(s => ({ setting: s.name, value: State.baseline[s.id].value, check: State.baseline[s.id].check }))
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'gpo_baseline.json';
  a.click();
  URL.revokeObjectURL(a.href);
}
async function importGpoBaseline(fileList) {
  const f = fileList && fileList[0];
  if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    const list = Array.isArray(data.baseline) ? data.baseline : [];
    const obj = {};
    list.forEach(e => {
      const s = GPO_SETTINGS.find(x => gpoKey(x.name) === gpoKey(e.setting));
      if (s) obj[s.id] = { value: e.value, check: e.check };
    });
    if (!Object.keys(obj).length) throw new Error('no settings');
    State.baseline = gpoCleanBaseline(obj);
    gpoSaveBaseline();
    renderGpoBaselineEditor();
    renderGpoAudit();
    toast('ok', `Baseline imported: ${Object.keys(obj).length} settings`);
  } catch (e) {
    toast('crit', 'This file is not a baseline exported from GPO Review.');
  }
}

function renderGpoBaselineEditor() {
  const host = document.getElementById('bl-editor');
  if (!host) return;
  const sum = document.getElementById('bl-summary'); if (sum) sum.textContent = gpoBaselineSummary();
  host.innerHTML = Object.entries(GPO_AREAS).map(([area, label]) => {
    const rows = GPO_SETTINGS.filter(s => s.area === area).map(s => {
      const b = State.baseline[s.id];
      const changed = String(b.value) !== String(s.def);
      let input;
      if (s.type === 'num') {
        input = `<input class="filter bl-num" type="number" min="0" max="999" step="1" value="${escapeAttr(String(b.value))}" aria-label="${escapeAttr(s.name)}" onchange="updateGpoBaseline('${s.id}','value',this.value)"${b.check ? '' : ' disabled'}> <span class="bl-unit">${escapeHtml(s.unit)}</span>`;
      } else {
        const opts = s.type === 'bool' ? ['Enabled', 'Disabled'] : GPO_AUDIT_CHOICES;
        input = `<select class="filter bl-sel" aria-label="${escapeAttr(s.name)}" onchange="updateGpoBaseline('${s.id}','value',this.value)"${b.check ? '' : ' disabled'}>${opts.map(o => `<option${o === String(b.value) ? ' selected' : ''}>${escapeHtml(o)}</option>`).join('')}</select>`;
      }
      return `<tr class="${b.check ? '' : 'bl-off'}">
        <td class="bl-chk"><input type="checkbox" ${b.check ? 'checked' : ''} aria-label="Check ${escapeAttr(s.name)}" onchange="updateGpoBaseline('${s.id}','check',this.checked)"></td>
        <td><strong>${escapeHtml(s.name)}</strong>${changed && b.check ? ' <span class="pill warn">CHANGED</span>' : ''}${b.check ? '' : ' <span class="pill muted">OFF</span>'}</td>
        <td class="bl-val">${input}</td>
        <td class="bl-def">${escapeHtml(gpoBaselineText(s, s.def))}</td>
        <td class="bl-note">${escapeHtml(s.note)}</td>
      </tr>`;
    }).join('');
    return `<div class="panel" style="margin-bottom:16px"><div class="panel-head"><h3>${escapeHtml(label)}</h3></div>
      <div class="panel-body flush"><div class="table-scroll"><table class="data bl-table">
        <thead><tr><th data-sort="" style="width:56px">Check</th><th data-sort="">Setting</th><th data-sort="">Baseline</th><th data-sort="">Default</th><th data-sort="">Meaning</th></tr></thead>
        <tbody>${rows}</tbody></table></div></div></div>`;
  }).join('');
}
