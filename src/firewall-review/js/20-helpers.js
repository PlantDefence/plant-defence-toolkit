// Page helpers: theme, upload progress, paging, messages, navigation, help and table sorting.
const THEME_KEY = 'pd-theme';
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme === 'dark' ? 'dark' : 'light');
  updateThemeToggle();
}
function updateThemeToggle() {
  const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  document.querySelectorAll('.theme-toggle .seg').forEach(seg => {
    seg.classList.toggle('active', seg.dataset.mode === cur);
  });
}
function loadTheme() {
  let theme = 'light';
  try { theme = localStorage.getItem(THEME_KEY) || 'light'; } catch (e) {}
  applyTheme(theme);
}
function setTheme(mode) {
  if (mode !== 'light' && mode !== 'dark') return;
  applyTheme(mode);
  try { localStorage.setItem(THEME_KEY, mode); } catch (e) {}
}

function showUploadProgress(kind, label, pct) {
  const info = document.getElementById(`info-${kind}`);
  if (!info) return;
  const indeterminate = pct == null;
  const p = indeterminate ? 0 : Math.max(0, Math.min(100, Math.round(pct)));
  info.innerHTML = `
    <div class="upload-progress">
      <div class="upload-progress-label"><span>${escapeHtml(label)}</span>${indeterminate ? '' : `<span class="upload-progress-pct">${p}%</span>`}</div>
      <div class="upload-progress-bar"><div class="upload-progress-fill${indeterminate ? ' indeterminate' : ''}" style="${indeterminate ? '' : `width:${p}%`}"></div></div>
    </div>`;
}
function clearUploadProgress(kind) {
  const info = document.getElementById(`info-${kind}`);
  if (info) info.innerHTML = '';
}
const yieldToBrowser = () => new Promise(resolve => setTimeout(resolve, 0));

function paginate(key, rows, filterSig, renderFn, noun) {
  const pageKey = key + 'Page', sizeKey = key + 'PageSize', sigKey = '_' + key + 'FilterSig';
  if (State[sigKey] !== filterSig) { State[pageKey] = 1; State[sigKey] = filterSig; }
  const pageSize = State[sizeKey] || 50;
  const totalRows = rows.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / pageSize));
  if (State[pageKey] > totalPages) State[pageKey] = totalPages;
  if (!State[pageKey] || State[pageKey] < 1) State[pageKey] = 1;
  const pageStart = (State[pageKey] - 1) * pageSize;
  const pageRows = rows.slice(pageStart, pageStart + pageSize);
  const renderPager = (pagerId) => {
    const pager = document.getElementById(pagerId);
    if (!pager) return;
    if (totalRows === 0) { pager.innerHTML = ''; return; }
    const from = pageStart + 1, to = Math.min(pageStart + pageSize, totalRows), p = State[pageKey];
    const btn = (label, target, disabled) =>
      `<button class="btn sm" ${disabled ? 'disabled style="opacity:.4;cursor:default"' : `onclick="gotoTablePage('${key}',${target},'${renderFn}')"`}>${label}</button>`;
    pager.innerHTML = `
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 4px;font-size:12.5px;color:var(--text-muted)">
        <span>Showing <strong style="color:var(--text)">${from.toLocaleString()}–${to.toLocaleString()}</strong> of <strong style="color:var(--text)">${totalRows.toLocaleString()}</strong> ${noun}</span>
        <span style="margin-left:auto;display:flex;align-items:center;gap:6px">
          ${btn('« First', 1, p === 1)}
          ${btn('‹ Prev', p - 1, p === 1)}
          <span style="padding:0 6px">Page <strong style="color:var(--text)">${p}</strong> of ${totalPages}</span>
          ${btn('Next ›', p + 1, p === totalPages)}
          ${btn('Last »', totalPages, p === totalPages)}
        </span>
        <label style="display:flex;align-items:center;gap:6px;margin-left:8px">
          <span>Per page</span>
          <select class="filter" style="padding:3px 6px;font-size:12px" onchange="setTablePageSize('${key}',this.value,'${renderFn}')">
            ${[25, 50, 100, 200].map(n => `<option value="${n}"${pageSize === n ? ' selected' : ''}>${n}</option>`).join('')}
          </select>
        </label>
      </div>`;
  };
  return { pageRows, renderPager };
}
function gotoTablePage(key, n, renderFn) {
  State[key + 'Page'] = n;
  if (typeof window[renderFn] === 'function') window[renderFn]();
}
function setTablePageSize(key, n, renderFn) {
  State[key + 'PageSize'] = parseInt(n) || 50;
  State[key + 'Page'] = 1;
  if (typeof window[renderFn] === 'function') window[renderFn]();
}

function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function escapeAttr(s) { return escapeHtml(s).replace(/'/g, '&#39;'); }

function toast(kind, msg) {
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.textContent = msg;
  document.getElementById('toasts').appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

const NAV_COLLAPSE_KEY = 'pd-nav-collapsed-v1';

function navGroupItems(header) {
  const items = [];
  let el = header.nextElementSibling;
  while (el && !el.classList.contains('nav-section')) {
    if (el.classList.contains('nav-item')) items.push(el);
    el = el.nextElementSibling;
  }
  return items;
}

function setNavGroup(header, collapsed) {
  header.classList.toggle('collapsed', collapsed);
  navGroupItems(header).forEach(it => it.classList.toggle('nav-hidden', collapsed));
}

function getCollapsedGroups() {
  try { return JSON.parse(localStorage.getItem(NAV_COLLAPSE_KEY) || '[]'); }
  catch { return []; }
}
function saveCollapsedGroups(arr) {
  try { localStorage.setItem(NAV_COLLAPSE_KEY, JSON.stringify(arr)); } catch {}
}

function toggleNavGroup(header) {
  const collapsed = !header.classList.contains('collapsed');
  setNavGroup(header, collapsed);
  const set = new Set(getCollapsedGroups());
  if (collapsed) set.add(header.dataset.group); else set.delete(header.dataset.group);
  saveCollapsedGroups([...set]);
}

function initNavGroups() {
  const collapsed = new Set(getCollapsedGroups());
  document.querySelectorAll('.nav-section[data-group]').forEach(h => {
    setNavGroup(h, collapsed.has(h.dataset.group));
  });
}

function openHelp() {
  const o = document.getElementById('help-overlay');
  if (!o) return;
  o.classList.add('show');
  document.body.style.overflow = 'hidden';
  const body = o.querySelector('.help-panel-body'); if (body) body.scrollTop = 0;
  const btn = o.querySelector('.help-close'); if (btn) btn.focus();
}
function closeHelp() {
  const o = document.getElementById('help-overlay');
  if (o) { o.classList.remove('show'); document.body.style.overflow = ''; }
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeHelp(); });

function switchTab(name) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('tab-' + name).classList.add('active');
  const navItem = document.querySelector(`.nav-item[data-tab="${name}"]`);
  if (navItem) navItem.classList.add('active');
  if (name === 'scope' && typeof renderScope === 'function') renderScope();
  if (name === 'audit' && typeof renderAuditLog === 'function') renderAuditLog();
  if (name === 'config' && typeof renderControlMappings === 'function') renderControlMappings();
  if (name === 'mgmt' && typeof renderMgmt === 'function') renderMgmt();
  if (name === 'history' && typeof renderHistory === 'function') renderHistory();
  window.scrollTo(0, 0);
}

function attachUniversalTableSort() {
  document.querySelectorAll('table.data thead th').forEach(th => {
    if (th.dataset.sortAttached === '1') return;
    if (th.hasAttribute('data-sort')) return;
    th.dataset.sortAttached = '1';
    th.addEventListener('click', () => domSortTableByColumn(th));
  });
}

function domSortTableByColumn(th) {
  const tr = th.parentElement;
  const table = th.closest('table');
  const tbody = table && table.querySelector('tbody');
  if (!tbody) return;
  const colIndex = Array.from(tr.children).indexOf(th);
  const wasAsc = th.classList.contains('sort-asc');
  const wasDesc = th.classList.contains('sort-desc');
  tr.querySelectorAll('th').forEach(other => other.classList.remove('sort-asc', 'sort-desc'));
  const newDir = wasAsc ? 'desc' : 'asc';
  th.classList.add(newDir === 'asc' ? 'sort-asc' : 'sort-desc');
  const rows = Array.from(tbody.querySelectorAll(':scope > tr')).filter(r => {
    if (!r.children[colIndex]) return false;
    const only = r.children[0];
    if (only && only.classList.contains('empty')) return false;
    return true;
  });
  if (!rows.length) return;
  const cellText = (r) => (r.children[colIndex]?.textContent || '').trim();
  let numericCount = 0, dateCount = 0, sampled = 0;
  for (const r of rows.slice(0, 12)) {
    const v = cellText(r);
    if (!v || v === '—' || v === '-') continue;
    sampled++;
    const numCandidate = v.replace(/[\s,%×x]/g, '').replace(/^[$£€¥]/, '');
    if (/^-?\d+(\.\d+)?$/.test(numCandidate) || /^\d+\s*(days?|d|%)\b/i.test(v)) numericCount++;
    if (/^\d{4}-\d{2}-\d{2}$/.test(v) || /^\d{1,2}[\s\/-][a-z]{3}[\s\/-]\d{2,4}$/i.test(v)) dateCount++;
  }
  const isNumeric = sampled > 0 && numericCount / sampled >= 0.6;
  const isDate = !isNumeric && sampled > 0 && dateCount / sampled >= 0.6;
  const dirMult = newDir === 'asc' ? 1 : -1;
  rows.sort((a, b) => {
    const va = cellText(a), vb = cellText(b);
    const aEmpty = !va || va === '—' || va === '-';
    const bEmpty = !vb || vb === '—' || vb === '-';
    if (aEmpty && bEmpty) return 0;
    if (aEmpty) return 1;
    if (bEmpty) return -1;
    if (isNumeric) {
      const an = parseFloat(va.replace(/[^0-9.-]/g, '')) || 0;
      const bn = parseFloat(vb.replace(/[^0-9.-]/g, '')) || 0;
      return (an - bn) * dirMult;
    }
    if (isDate) {
      const ad = Date.parse(va) || 0;
      const bd = Date.parse(vb) || 0;
      return (ad - bd) * dirMult;
    }
    return va.localeCompare(vb, undefined, { numeric: true, sensitivity: 'base' }) * dirMult;
  });
  rows.forEach(r => tbody.appendChild(r));
}
