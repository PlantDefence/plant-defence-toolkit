// GPO Review: reading Group Policy reports and comparing them with the baseline.

// The settings that can be in the baseline. dir: which way is stricter.
const GPO_SETTINGS = [
  { id: 'pw-minlen',     area: 'password', name: 'Minimum password length', type: 'num', unit: 'characters', dir: 'higher', def: 14,
    note: 'Higher is stricter. 0 means no password is required.' },
  { id: 'pw-maxage',     area: 'password', name: 'Maximum password age', type: 'num', unit: 'days', dir: 'lower', zero: 'weakest', def: 365,
    note: 'Lower is stricter. 0 means passwords never expire.' },
  { id: 'pw-minage',     area: 'password', name: 'Minimum password age', type: 'num', unit: 'days', dir: 'higher', def: 1,
    note: 'Higher is stricter. 0 lets users change a password straight back to an old one.' },
  { id: 'pw-complex',    area: 'password', name: 'Password must meet complexity requirements', type: 'bool', def: 'Enabled',
    note: 'Enabled is stricter.' },
  { id: 'lo-threshold',  area: 'lockout', name: 'Account lockout threshold', type: 'num', unit: 'invalid logon attempts', dir: 'lower', zero: 'weakest', def: 5,
    note: 'Lower is stricter. 0 means accounts never lock out.' },
  { id: 'lo-duration',   area: 'lockout', name: 'Account lockout duration', type: 'num', unit: 'minutes', dir: 'higher', zero: 'strictest', def: 15,
    note: 'Higher is stricter. 0 keeps an account locked until an administrator unlocks it.' },
  { id: 'lo-reset',      area: 'lockout', name: 'Reset account lockout counter after', type: 'num', unit: 'minutes', dir: 'higher', def: 15,
    note: 'Higher is stricter.' },
  { id: 'au-acctlogon',  area: 'audit', name: 'Audit account logon events',     type: 'audit', def: 'Success, Failure', adv: 'account logon' },
  { id: 'au-acctmgmt',   area: 'audit', name: 'Audit account management',       type: 'audit', def: 'Success, Failure', adv: 'account management' },
  { id: 'au-object',     area: 'audit', name: 'Audit object access',            type: 'audit', def: 'Failure',          adv: 'object access' },
  { id: 'au-system',     area: 'audit', name: 'Audit system events',            type: 'audit', def: 'Success, Failure', adv: 'system' },
  { id: 'au-ds',         area: 'audit', name: 'Audit directory service access', type: 'audit', def: 'Failure',          adv: 'ds access' },
  { id: 'au-process',    area: 'audit', name: 'Audit process tracking',         type: 'audit', def: 'No auditing',      adv: 'detailed tracking' },
  { id: 'au-policy',     area: 'audit', name: 'Audit policy change',            type: 'audit', def: 'Success, Failure', adv: 'policy change' },
  { id: 'au-logon',      area: 'audit', name: 'Audit logon events',             type: 'audit', def: 'Success, Failure', adv: 'logon/logoff' },
  { id: 'au-privilege',  area: 'audit', name: 'Audit privilege use',            type: 'audit', def: 'Success, Failure', adv: 'privilege use' }
];
GPO_SETTINGS.forEach(s => { if (s.type === 'audit') s.note = 'Auditing more events than the baseline counts as stricter.'; });

const GPO_AREAS = { password: 'Password policy', lockout: 'Account lockout policy', audit: 'Audit policy' };
const GPO_AREA_SEVERITY = { password: 'crit', lockout: 'crit', audit: 'warn' };

// Advanced audit subcategories and the basic category each belongs to.
const GPO_ADVANCED = {
  'account logon': ['Credential Validation', 'Kerberos Authentication Service', 'Kerberos Service Ticket Operations', 'Other Account Logon Events'],
  'account management': ['Application Group Management', 'Computer Account Management', 'Distribution Group Management', 'Other Account Management Events', 'Security Group Management', 'User Account Management'],
  'ds access': ['Detailed Directory Service Replication', 'Directory Service Access', 'Directory Service Changes', 'Directory Service Replication'],
  'logon/logoff': ['Account Lockout', 'User / Device Claims', 'Group Membership', 'IPsec Extended Mode', 'IPsec Main Mode', 'IPsec Quick Mode', 'Logoff', 'Logon', 'Network Policy Server', 'Other Logon/Logoff Events', 'Special Logon'],
  'object access': ['Application Generated', 'Central Access Policy Staging', 'Certification Services', 'Detailed File Share', 'File Share', 'File System', 'Filtering Platform Connection', 'Filtering Platform Packet Drop', 'Handle Manipulation', 'Kernel Object', 'Other Object Access Events', 'Registry', 'Removable Storage', 'SAM'],
  'policy change': ['Audit Policy Change', 'Authentication Policy Change', 'Authorization Policy Change', 'Filtering Platform Policy Change', 'MPSSVC Rule-Level Policy Change', 'Other Policy Change Events'],
  'privilege use': ['Non Sensitive Privilege Use', 'Other Privilege Use Events', 'Sensitive Privilege Use'],
  'detailed tracking': ['DPAPI Activity', 'Plug and Play Events', 'Process Creation', 'Process Termination', 'RPC Events', 'Token Right Adjusted Events'],
  'system': ['IPsec Driver', 'Other System Events', 'Security State Change', 'Security System Extension', 'System Integrity']
};
const gpoKey = s => String(s || '').toLowerCase().replace(/^audit\s+/, '').replace(/[^a-z0-9]/g, '');
const GPO_ADV_LOOKUP = {};
Object.entries(GPO_ADVANCED).forEach(([cat, subs]) => subs.forEach(n => {
  GPO_ADV_LOOKUP[gpoKey(n)] = GPO_ADV_LOOKUP[gpoKey('Audit ' + n)] = { cat, name: n };
}));

// gpresult and GPMC save reports as UTF-16, so the encoding is read from the bytes.
function gpoDecode(buf) {
  const b = new Uint8Array(buf);
  const dec = (enc, from) => new TextDecoder(enc).decode(b.subarray(from));
  if (b[0] === 0xFF && b[1] === 0xFE) return dec('utf-16le', 2);
  if (b[0] === 0xFE && b[1] === 0xFF) return dec('utf-16be', 2);
  if (b[0] === 0xEF && b[1] === 0xBB && b[2] === 0xBF) return dec('utf-8', 3);
  let odd = 0, even = 0;
  const n = Math.min(b.length, 4000);
  for (let i = 0; i < n; i++) if (b[i] === 0) { if (i % 2) odd++; else even++; }
  if (odd > n * 0.3) return dec('utf-16le', 0);
  if (even > n * 0.3) return dec('utf-16be', 0);
  return dec('utf-8', 0);
}

const GPO_KNOWN = {
  password: ['Enforce password history', 'Maximum password age', 'Minimum password age', 'Minimum password length', 'Password must meet complexity requirements', 'Store passwords using reversible encryption'],
  lockout: ['Account lockout duration', 'Account lockout threshold', 'Reset account lockout counter after'],
  audit: GPO_SETTINGS.filter(s => s.area === 'audit').map(s => s.name)
};
function gpoSectionOf(title) {
  const t = title.toLowerCase();
  if (/advanced audit/.test(t)) return 'advanced';
  if (/password policy/.test(t)) return 'password';
  if (/account lockout policy/.test(t)) return 'lockout';
  if (/audit policy/.test(t)) return 'audit';
  if (/security options/.test(t)) return 'secopt';
  return null;
}

function parseGpoReport(html, filename) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const text = (doc.body ? doc.body.textContent : html) || '';
  const r = {
    filename, kind: 'unknown', system: '', domain: '', gpoName: '',
    password: {}, lockout: {}, audit: {}, advanced: {}, forceSubcategory: null,
    hasComputer: false, hasUser: false, computerDisabled: false, gpoStatus: '', links: [], linksSeen: false, settingCount: 0
  };
  if (/Group Policy Results|Winning GPO/i.test(text)) r.kind = 'rsop';
  else if (/Computer Configuration \((Enabled|Disabled)\)|Security Filtering|GPO Status/i.test(text)) r.kind = 'gpo';

  let section = null, scope = null, inAdvanced = false, inDetails = false, inLinks = false;
  const add = (bucket, name, value, gpo) => {
    if (!(name in r[bucket])) { r[bucket][name] = { value, gpo }; r.settingCount++; }
  };
  for (const el of doc.querySelectorAll('*')) {
    const tag = el.tagName.toLowerCase();
    if (!el.closest('tr') && /^(h1|h2|h3|h4|h5|h6|span|div|b|strong|caption|summary|p)$/.test(tag)
        && el.children.length === 0) {
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!t || t.length > 90) continue;
      if (/^(computer details|computer configuration)\b/i.test(t)) { scope = 'computer'; r.hasComputer = true; if (/\(disabled\)/i.test(t)) r.computerDisabled = true; section = null; inAdvanced = false; continue; }
      if (/^(user details|user configuration)\b/i.test(t)) { scope = 'user'; r.hasUser = true; section = null; inAdvanced = false; continue; }
      if (/^details$/i.test(t)) { inDetails = true; inLinks = false; continue; }
      if (/^links$/i.test(t)) { inLinks = true; inDetails = false; r.linksSeen = true; continue; }
      const sec = gpoSectionOf(t);
      if (sec) { section = sec; inAdvanced = sec === 'advanced'; continue; }
      if (inAdvanced && /^(account logon|account management|detailed tracking|ds access|logon\/logoff|object access|policy change|privilege use|system|global object access auditing)$/i.test(t)) continue;
      if (/^(general|summary|settings|policies|windows settings|security settings|administrative templates|component status|group policy objects|applied gpos|denied gpos|account policies.*|local policies.*|event log|restricted groups|system services|registry|file system|kerberos policy|user rights assignment|public key policies.*|software restriction policies|windows firewall.*|.* configuration|preferences|extra registry settings|security group membership.*|wmi filters|delegation|security filtering)$/i.test(t)) {
        section = null; inAdvanced = false; inDetails = false; inLinks = false;
      }
      continue;
    }
    if (tag !== 'tr') continue;
    const cells = [...el.children].filter(c => /^td$/i.test(c.tagName)).map(c => (c.textContent || '').replace(/\s+/g, ' ').trim());
    if (cells.length < 2 || !cells[0]) continue;
    const name = cells[0].replace(/[.:]+$/, ''), value = cells[1], gpo = cells[2] || '';
    if (r.kind === 'rsop' && scope === 'computer' && !section && /^name$/i.test(name) && !r.system) { r.system = value; continue; }
    if (/^domain$/i.test(name) && !r.domain) { r.domain = value; continue; }
    if (r.kind === 'gpo' && inDetails && /^gpo status$/i.test(name)) { r.gpoStatus = value; continue; }
    if (r.kind === 'gpo' && inLinks && cells.length >= 3 && !/^location$/i.test(name)) {
      r.links.push({ location: name, status: cells.find(c => /^(enabled|disabled)$/i.test(c)) || '' }); continue;
    }
    if (scope === 'user') continue;
    let bucket = section;
    if (!bucket) {
      bucket = Object.keys(GPO_KNOWN).find(k => GPO_KNOWN[k].some(n => gpoKey(n) === gpoKey(name))) || null;
    }
    if (bucket === 'secopt') {
      if (/force audit policy subcategory settings/i.test(name)) r.forceSubcategory = { value, gpo };
      continue;
    }
    if (bucket === 'advanced') { if (GPO_ADV_LOOKUP[gpoKey(name)]) add('advanced', GPO_ADV_LOOKUP[gpoKey(name)].name, value, gpo); continue; }
    if (bucket && r[bucket] && !/^(policy|setting)$/i.test(name)) add(bucket, name, value, gpo);
  }
  if (r.kind === 'gpo') {
    const title = (doc.querySelector('title') || {}).textContent || '';
    r.gpoName = title.trim() || filename.replace(/\.html?$/i, '');
  }
  if (r.system) r.system = r.system.replace(/^.*\\/, '');
  if (!r.system) {
    const t = ((doc.querySelector('title') || {}).textContent || '').match(/ on (?:[^\\\s]+\\)?(\S+)\s*$/);
    r.system = t ? t[1] : '';
  }
  if (!r.system) r.system = r.kind === 'gpo' ? r.gpoName : filename.replace(/(_RSOP)?\.html?$/i, '');
  return r;
}

function gpoNumber(setting, value) {
  const v = String(value).trim();
  if (/^not applicable$/i.test(v)) return { na: true };
  if (setting.id === 'pw-maxage' && /never expire|will not expire/i.test(v)) return { n: 0 };
  if (setting.id === 'pw-minage' && /changed immediately/i.test(v)) return { n: 0 };
  if (setting.id === 'lo-threshold' && /never lock|will not lock|not lock out/i.test(v)) return { n: 0 };
  if (setting.id === 'pw-minlen' && /no password required/i.test(v)) return { n: 0 };
  const m = v.match(/-?\d+/);
  return m ? { n: parseInt(m[0], 10) } : null;
}
function gpoAuditSet(value) {
  const v = String(value).toLowerCase();
  if (/no auditing|not defined|not configured|^none$/.test(v)) return new Set();
  const s = new Set();
  if (/success/.test(v)) s.add('Success');
  if (/failure/.test(v)) s.add('Failure');
  return s;
}
const gpoAuditText = s => s.size ? [...s].sort((a, b) => (a === 'Success' ? -1 : 1)).join(', ') : 'No auditing';
function gpoBaselineText(setting, value) {
  if (setting.type === 'num') return `${value} ${Number(value) === 1 ? setting.unit.replace(/s$/, '') : setting.unit}`;
  return String(value);
}

// pass when equal or stricter, fail when weaker, na when the report cannot tell.
function gpoCompare(setting, want, found) {
  const by = found.gpo ? ` Set by ${found.gpo}.` : '';
  const base = gpoBaselineText(setting, want);
  if (setting.type === 'num') {
    const got = gpoNumber(setting, found.value);
    if (!got) return { status: 'na', detail: `The value "${found.value}" could not be read.` };
    if (got.na) return { status: 'na', detail: `Not applicable, because accounts never lock out (lockout threshold 0).${by}` };
    const n = got.n, w = Number(want);
    let rank = x => x;
    if (setting.zero === 'weakest') rank = x => (x === 0 ? (setting.dir === 'lower' ? Infinity : -Infinity) : x);
    if (setting.zero === 'strictest') rank = x => (x === 0 ? (setting.dir === 'higher' ? Infinity : -Infinity) : x);
    const a = rank(n), b = rank(w);
    const zeroNote = n === 0 ? ({ 'pw-maxage': ' 0 means passwords never expire.', 'lo-threshold': ' 0 means accounts never lock out.', 'lo-duration': ' 0 keeps an account locked until an administrator unlocks it.', 'pw-minlen': ' 0 means no password is required.', 'pw-minage': ' 0 lets users change a password straight back to an old one.' }[setting.id] || '') : '';
    if (a === b) return { status: 'pass', detail: `Matches the baseline.${zeroNote}${by}` };
    const stricter = setting.dir === 'higher' ? a > b : a < b;
    return stricter
      ? { status: 'pass', detail: `Stricter than the baseline (${base}).${zeroNote}${by}` }
      : { status: 'fail', detail: `Weaker than the baseline (${base}).${zeroNote}${by}` };
  }
  if (setting.type === 'bool') {
    const on = /^(enabled|yes|true|on)$/i.test(found.value.trim()), off = /^(disabled|no|false|off)$/i.test(found.value.trim());
    if (!on && !off) return { status: 'na', detail: `The value "${found.value}" could not be read.` };
    const wantOn = /^enabled$/i.test(want);
    if (on === wantOn) return { status: 'pass', detail: `Matches the baseline.${by}` };
    return on ? { status: 'pass', detail: `Stricter than the baseline (${base}).${by}` }
              : { status: 'fail', detail: `Weaker than the baseline (${base}).${by}` };
  }
  const got = gpoAuditSet(found.value), exp = gpoAuditSet(want);
  const covers = [...exp].every(x => got.has(x));
  if (covers && got.size === exp.size) return { status: 'pass', detail: `Matches the baseline.${by}` };
  if (covers) return { status: 'pass', detail: `Stricter than the baseline (${base}).${by}` };
  const missing = [...exp].filter(x => !got.has(x));
  return { status: 'fail', detail: `Weaker than the baseline (${base}): ${missing.join(' and ').toLowerCase()} events are not audited.${by}` };
}

// Returns one row per baseline setting that is switched on.
function gpoEvaluate(rep, baseline) {
  const rows = [];
  const kindText = rep.kind === 'rsop' ? 'Effective policy' : rep.kind === 'gpo' ? 'GPO report' : 'Unknown';
  let whole = null;
  if (rep.kind === 'unknown') whole = 'Not a Group Policy report this tool can read. Use an English report from gpresult /h or a GPMC report saved as HTML.';
  else if (rep.kind === 'rsop' && !rep.hasComputer) whole = 'This report has no computer settings, which happens when gpresult runs without administrator rights. Run gpresult /h <file> /scope computer from an elevated command prompt.';
  else if (rep.kind === 'gpo' && (rep.computerDisabled || /all settings disabled|computer configuration settings disabled/i.test(rep.gpoStatus))) whole = 'The computer settings of this GPO are disabled, so they do not apply to any system.';
  else if (rep.kind === 'gpo' && rep.links.length && !rep.links.some(l => /enabled/i.test(l.status))) whole = 'All links of this GPO are disabled, so its settings do not apply to any system.';
  else if (rep.kind === 'gpo' && rep.linksSeen && !rep.links.length) whole = 'This GPO is not linked, so its settings do not apply to any system.';

  const advOn = Object.keys(rep.advanced).length > 0 && !(rep.forceSubcategory && /disabled/i.test(rep.forceSubcategory.value));
  GPO_SETTINGS.forEach(s => {
    const b = baseline[s.id];
    if (!b || !b.check) return;
    const row = { id: s.id, name: s.name, area: s.area, areaLabel: GPO_AREAS[s.area], severity: GPO_AREA_SEVERITY[s.area],
                  baseline: gpoBaselineText(s, b.value), actual: '', gpo: '', system: rep.system, kind: kindText };
    if (whole) { rows.push({ ...row, status: 'na', detail: whole }); return; }
    if (s.area === 'audit' && advOn) {
      const subs = Object.entries(rep.advanced).filter(([n]) => (GPO_ADV_LOOKUP[gpoKey(n)] || {}).cat === s.adv);
      rows.push({ ...row, status: 'na', actual: rep[s.area][s.name] ? rep[s.area][s.name].value : '',
        detail: 'Advanced audit policy is in use, so Windows does not apply this basic setting. ' +
          (subs.length ? `Advanced settings for this category: ${subs.map(([n, v]) => `${n}: ${v.value}`).join('; ')}.`
                       : 'No advanced settings for this category are in the report.') });
      return;
    }
    const found = rep[s.area][Object.keys(rep[s.area]).find(n => gpoKey(n) === gpoKey(s.name))];
    if (!found) {
      const how = s.area === 'audit' ? 'auditpol /get /category:*' : 'net accounts';
      rows.push({ ...row, status: 'na', detail: rep.kind === 'rsop'
        ? `Not set by Group Policy, so the system uses its local setting, which this report does not show. Check it on the system with ${how}.`
        : 'Not set in this GPO.' });
      return;
    }
    const res = gpoCompare(s, b.value, found);
    rows.push({ ...row, actual: found.value, gpo: found.gpo, status: res.status, detail: res.detail });
  });
  return rows;
}
