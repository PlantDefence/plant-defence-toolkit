// Rule parsers for FortiGate, Cisco ASA and Cisco IOS, and object resolution for all vendors.
// A network of /16 or wider, or 1,000 or more ports on one protocol, counts as broad.
const PDT_WIDE_ADDR = 65536;
const PDT_WIDE_PORTS = 1000;

const PdtIp = {
  isV4(s) { return typeof s === 'string' && /^\d{1,3}(\.\d{1,3}){3}$/.test(s) && s.split('.').every(x => +x <= 255); },
  toInt(s) { return PdtIp.isV4(s) ? s.split('.').reduce((a, x) => a * 256 + (+x), 0) : null; },
  fromInt(n) { return [3, 2, 1, 0].map(i => Math.floor(n / Math.pow(256, i)) % 256).join('.'); },
  ones(n) { let c = 0; for (let i = 0; i < 32; i++) if (Math.floor(n / Math.pow(2, i)) % 2) c++; return c; },
  prefixOfMask(m) {
    const n = PdtIp.toInt(m); if (n === null) return null;
    let bits = 0, zero = false;
    for (let i = 31; i >= 0; i--) {
      const b = Math.floor(n / Math.pow(2, i)) % 2;
      if (b) { if (zero) return null; bits++; } else zero = true;
    }
    return bits;
  },
  prefixOfWildcard(w) { const n = PdtIp.toInt(w); return n === null ? null : PdtIp.prefixOfMask(PdtIp.fromInt(4294967295 - n)); }
};
function pdtNum(n) { return Number(n).toLocaleString('en-US'); }

function pdtAddrAny(label, desc) { return { kind: 'any', label: label || 'any', desc: desc || 'any', size: 4294967296 }; }
function pdtAddrPrefix(label, ip, prefix) {
  const v6 = String(ip).includes(':');
  if (prefix === 0) return pdtAddrAny(label, v6 ? '::/0' : '0.0.0.0/0');
  const full = v6 ? 128 : 32;
  const size = v6 ? (prefix <= 48 ? PDT_WIDE_ADDR * 256 : 1) : Math.pow(2, 32 - prefix);
  return { kind: prefix === full ? 'host' : 'net', label, desc: prefix === full ? ip : ip + '/' + prefix, size };
}
function pdtAddrMask(label, ip, mask, wildcard) {
  if (!PdtIp.isV4(ip) || !PdtIp.isV4(mask)) return { kind: 'other', label, desc: ip + ' ' + mask, size: 1 };
  const prefix = wildcard ? PdtIp.prefixOfWildcard(mask) : PdtIp.prefixOfMask(mask);
  if (prefix === null) {
    const free = wildcard ? PdtIp.ones(PdtIp.toInt(mask)) : 32 - PdtIp.ones(PdtIp.toInt(mask));
    const size = Math.pow(2, free);
    return size >= 4294967296 ? pdtAddrAny(label, ip + ' ' + mask) : { kind: 'range', label, desc: ip + ' ' + mask, size };
  }
  return pdtAddrPrefix(label, ip, prefix);
}
function pdtAddrRange(label, a, b) {
  const x = PdtIp.toInt(a), y = PdtIp.toInt(b);
  if (x === null || y === null) return { kind: 'other', label, desc: a + '-' + b, size: 1 };
  const size = Math.abs(y - x) + 1;
  return size >= 4294967296 ? pdtAddrAny(label, a + '-' + b) : { kind: 'range', label, desc: a + '-' + b, size };
}
function pdtAddrLiteral(label, s) {
  s = String(s || '').trim();
  let m;
  if ((m = /^([\d.]+)-([\d.]+)$/.exec(s))) return pdtAddrRange(label, m[1], m[2]);
  if ((m = /^([0-9a-f:.]+)\/(\d{1,3})$/i.exec(s))) return pdtAddrPrefix(label, m[1], Number(m[2]));
  if (PdtIp.isV4(s)) return pdtAddrPrefix(label, s, 32);
  if (/^[0-9a-f:]+$/i.test(s) && s.includes(':')) return pdtAddrPrefix(label, s, 128);
  return null;
}
function pdtUnresolved(label) { return { kind: 'unresolved', label, desc: 'not defined in this file', size: null }; }
function pdtVia(atoms, via) { return atoms.map(a => (a.via ? a : Object.assign({}, a, { via }))); }

function pdtSvcAny(label, desc) { return { kind: 'any', label: label || 'any', desc: desc || 'any protocol', span: 65535 }; }
function pdtSvcPorts(label, proto, ranges) {
  let span = 0;
  const parts = ranges.map(([lo, hi]) => { span += Math.abs(hi - lo) + 1; return lo === hi ? String(lo) : lo + '-' + hi; });
  span = Math.min(span, 65535);
  return { kind: 'ports', label, desc: proto + ' ' + (span >= 65535 ? 'all ports' : parts.join(',')), span };
}

function pdtAtomName(a) {
  const lbl = a.label && a.label !== a.desc ? `"${a.label}"` : '';
  return (a.via && a.via !== a.label ? `group "${a.via}" contains ` : '') + (lbl ? lbl + ' = ' : '') + a.desc;
}
function pdtSummAddr(atoms) {
  const unresolved = atoms.filter(a => a.kind === 'unresolved').map(a => a.label);
  const any = atoms.find(a => a.kind === 'any');
  if (any) {
    const literal = /^(any4?6?|all)$/i.test(any.label || '') && !any.via;
    return { any: true, wide: false, size: 4294967296, note: literal ? '' : pdtAtomName(any), unresolved };
  }
  let widest = null;
  atoms.forEach(a => { if (a.size != null && (!widest || a.size > widest.size)) widest = a; });
  const wide = !!widest && widest.size >= PDT_WIDE_ADDR;
  return { any: false, wide, size: widest ? widest.size : null,
           note: wide ? `${pdtAtomName(widest)} (${widest.size >= PDT_WIDE_ADDR * 256 && String(widest.desc).includes(':') ? 'IPv6 /48 or wider' : pdtNum(widest.size) + ' addresses'})` : '', unresolved };
}
function pdtSummSvc(atoms) {
  const unresolved = atoms.filter(a => a.kind === 'unresolved').map(a => a.label);
  const any = atoms.find(a => a.kind === 'any');
  if (any) return { any: true, wide: false, span: 65535, note: /^(any|all|ip)$/i.test(any.label || '') && !any.via ? '' : pdtAtomName(any), unresolved };
  let widest = null;
  atoms.forEach(a => { if (a.kind === 'ports' && (!widest || a.span > widest.span)) widest = a; });
  const span = widest ? widest.span : 0;
  const wide = span >= PDT_WIDE_PORTS;
  return { any: false, wide, span, note: wide ? `${pdtAtomName(widest)} (${pdtNum(span)} ports)` : '', unresolved };
}
function pdtApplySides(r, srcAtoms, dstAtoms, svcAtoms) {
  const s = pdtSummAddr(srcAtoms), d = pdtSummAddr(dstAtoms), v = pdtSummSvc(svcAtoms);
  r.srcAny = s.any; r.dstAny = d.any; r.svcAny = v.any;
  r.srcWide = s.wide; r.dstWide = d.wide; r.svcWide = v.wide; r.svcSpan = v.span;
  r.srcNote = s.note; r.dstNote = d.note; r.svcNote = v.note;
  r.unresolved = [...new Set([...s.unresolved, ...d.unresolved, ...v.unresolved])];
  if (r.srcAny) r.src = 'any';
  if (r.dstAny) r.dst = 'any';
  if (r.svcAny) r.service = 'any';
  return r;
}

function pdtRuleRef(r) {
  if (!r) return '';
  if (r.acl === 'policy') return `${r.vdom && r.multiVdom ? '[' + r.vdom + '] ' : ''}policy ${r.line}${r.name ? ` "${r.name}"` : ''}`;
  if (r.from !== undefined && r.name) return `rule "${r.name}"`;
  return `ACL ${r.acl}${r.line != null ? (r.seq ? ' seq ' : ' line ') + r.line : ''}`;
}
function pdtRuleWhy(r, sides) {
  const n = [];
  if (sides.includes('src') && r.srcNote) n.push('source ' + r.srcNote);
  if (sides.includes('dst') && r.dstNote) n.push('destination ' + r.dstNote);
  if (sides.includes('svc') && r.svcNote) n.push('service ' + r.svcNote);
  return n.length ? ' (' + n.join('; ') + ')' : '';
}

function pdtTokens(str) {
  const out = []; let i = 0; const s = str || '';
  while (i < s.length) {
    while (i < s.length && /\s/.test(s[i])) i++;
    if (i >= s.length) break;
    if (s[i] === '"') {
      let j = i + 1, buf = '';
      while (j < s.length) {
        if (s[j] === '\\' && j + 1 < s.length) { buf += s[j + 1]; j += 2; continue; }
        if (s[j] === '"') break;
        buf += s[j]; j++;
      }
      out.push(buf); i = j + 1;
    } else {
      let j = i; while (j < s.length && !/\s/.test(s[j])) j++;
      const t = s.slice(i, j);
      out.push(t === "''" ? '' : t); i = j;
    }
  }
  return out;
}
function pdtQuotesBalanced(s) {
  let n = 0;
  for (let i = 0; i < s.length; i++) { if (s[i] === '\\') { i++; continue; } if (s[i] === '"') n++; }
  return n % 2 === 0;
}
// FortiOS config is a tree of config, edit, set, next and end. Reading it as a tree
// keeps nested blocks (VDOMs, interface ipv6, admin dashboards) intact.
function pdtFortiTree(text) {
  const root = { kind: 'root', name: '', sets: {}, configs: [], edits: [] };
  const stack = [root];
  let top = root, pending = null;
  const applySet = (node, line) => {
    const m = /^set\s+(\S+)(?:\s+([\s\S]*))?$/.exec(line);
    if (m) node.sets[m[1].toLowerCase()] = pdtTokens(m[2] || '');
  };
  for (const raw of text.split(/\r?\n/)) {
    if (pending) {
      pending.buf += '\n' + raw;
      if (pdtQuotesBalanced(pending.buf)) { applySet(pending.node, pending.buf); pending = null; }
      continue;
    }
    const t = raw.trim();
    if (!t || t[0] === '#') continue;
    let m;
    if ((m = /^config\s+(.+)$/.exec(t))) {
      const n = { kind: 'config', name: m[1].trim().toLowerCase(), sets: {}, configs: [], edits: [] };
      top.configs.push(n); stack.push(n); top = n; continue;
    }
    if ((m = /^edit\s+(.+)$/.exec(t))) {
      const id = m[1].trim().replace(/^"([\s\S]*)"$/, '$1');
      const n = { kind: 'edit', id, sets: {}, configs: [], edits: [] };
      top.edits.push(n); stack.push(n); top = n; continue;
    }
    if (t === 'next') { if (top.kind === 'edit') { stack.pop(); top = stack[stack.length - 1]; } continue; }
    if (t === 'end') {
      if (top.kind === 'edit') { stack.pop(); top = stack[stack.length - 1]; }
      if (top.kind === 'config') { stack.pop(); top = stack[stack.length - 1]; }
      continue;
    }
    if (/^set\s/.test(t)) {
      if (!pdtQuotesBalanced(t)) { pending = { node: top, buf: t }; continue; }
      applySet(top, t); continue;
    }
    if ((m = /^unset\s+(\S+)/.exec(t))) delete top.sets[m[1].toLowerCase()];
  }
  return root;
}
function pdtForti(text) {
  if (pdtForti._text === text) return pdtForti._idx;
  const root = pdtFortiTree(text);
  const all = []; const vdoms = new Set();
  const walkConfig = (c, vdom) => {
    all.push({ node: c, vdom });
    if (c.name === 'vdom') { for (const e of c.edits) { vdoms.add(e.id); walkChildren(e, e.id); } }
    else { for (const sub of c.configs) walkConfig(sub, vdom); for (const e of c.edits) walkChildren(e, vdom); }
  };
  const walkChildren = (node, vdom) => { for (const c of node.configs) walkConfig(c, (vdom == null && c.name === 'global') ? 'global' : vdom); };
  walkChildren(root, null);
  const idx = {
    all, vdoms: [...vdoms],
    get: name => all.filter(x => x.node.name === name),
    first: name => (all.find(x => x.node.name === name) || {}).node || null,
    edits: name => all.filter(x => x.node.name === name).flatMap(x => x.node.edits.map(e => ({ e, vdom: x.vdom })))
  };
  pdtForti._text = text; pdtForti._idx = idx;
  return idx;
}
function pdtV(sets, key, def) { const v = sets && sets[key]; return v && v.length && v[0] !== '' ? v[0] : def; }
function pdtVs(sets, key) { return ((sets && sets[key]) || []).filter(x => x !== ''); }

// Hit counts from 'diagnose firewall iprope show 100004'. Older builds leave out
// 'hit count' when it is zero, so the packet count is used then.
function pdtFortiHits(text) {
  const out = {};
  const segs = [];
  const cmdRe = /\biprope6?\s+(?:show|list)\s+(0*[0-9a-f]+)\b/gi;
  const cmds = []; let m;
  while ((m = cmdRe.exec(text))) cmds.push({ grp: m[1].replace(/^0+/, ''), start: m.index + m[0].length, at: m.index });
  if (!cmds.length) segs.push(text);
  else cmds.forEach((c, i) => { if (c.grp === '100004') segs.push(text.slice(c.start, i + 1 < cmds.length ? cmds[i + 1].at : undefined)); });
  for (const seg of segs) {
    const marks = []; const idxRe = /(?:^|\s)idx[=:](\d+)/gm; let mm;
    while ((mm = idxRe.exec(seg))) marks.push({ id: mm[1], pos: mm.index });
    marks.forEach((k, i) => {
      const chunk = seg.slice(k.pos, i + 1 < marks.length ? marks[i + 1].pos : undefined);
      const hit = /hit count[:=]\s*(\d+)/i.exec(chunk);
      const pkts = /\bpkts(?:\/bytes)?[:=]\s*(\d+)/i.exec(chunk);
      if (!hit && !pkts) return;
      out[k.id] = (out[k.id] || 0) + Number(hit ? hit[1] : pkts[1]);
    });
  }
  return out;
}

const PDT_FG_UTM_KEYS = ['av-profile', 'webfilter-profile', 'dnsfilter-profile', 'emailfilter-profile', 'ips-sensor',
  'application-list', 'file-filter-profile', 'dlp-profile', 'dlp-sensor', 'voip-profile', 'waf-profile', 'icap-profile',
  'ssh-filter-profile', 'videofilter-profile', 'casb-profile', 'sctp-filter-profile', 'virtual-patch-profile', 'profile-group'];

function pdtFortiPolicies(text) {
  const F = pdtForti(text);
  const T = {};
  const load = (cfg, key) => F.get(cfg).forEach(({ node, vdom }) => node.edits.forEach(e => {
    const b = (T[vdom || '_'] = T[vdom || '_'] || {}); (b[key] = b[key] || {})[e.id] = e.sets;
  }));
  load('firewall address', 'addr'); load('firewall addrgrp', 'addrgrp');
  load('firewall address6', 'addr6'); load('firewall addrgrp6', 'addrgrp6');
  load('firewall vip', 'vip'); load('firewall vipgrp', 'vipgrp'); load('firewall vip6', 'vip6');
  load('firewall service custom', 'svc'); load('firewall service group', 'svcgrp');
  const look = (key, name, vdom) => {
    const b = T[vdom || '_']; if (b && b[key] && b[key][name]) return b[key][name];
    if (T.global && T.global[key] && T.global[key][name]) return T.global[key][name];
    for (const k in T) if (T[k][key] && T[k][key][name]) return T[k][key][name];
    return null;
  };
  const unresolved = new Set();

  const addrAtom = (name, s, v6) => {
    const type = pdtV(s, 'type', v6 ? 'ipprefix' : 'ipmask').toLowerCase();
    if (v6) {
      if (type === 'ipprefix') return pdtAddrLiteral(name, pdtV(s, 'ip6', '::/0')) || { kind: 'other', label: name, desc: 'IPv6', size: 1 };
      if (type === 'iprange') return { kind: 'range', label: name, desc: pdtV(s, 'start-ip', '') + '-' + pdtV(s, 'end-ip', ''), size: 1 };
      if (type === 'fqdn') return { kind: 'other', label: name, desc: 'FQDN ' + pdtV(s, 'fqdn', ''), size: 1 };
      return { kind: 'other', label: name, desc: type, size: 1 };
    }
    if (type === 'ipmask' || type === 'interface-subnet') {
      const sub = pdtVs(s, 'subnet');
      if (!sub.length) return pdtAddrAny(name, '0.0.0.0/0');
      if (sub.length >= 2) return pdtAddrMask(name, sub[0], sub[1], false);
      return pdtAddrLiteral(name, sub[0]) || { kind: 'other', label: name, desc: sub.join(' '), size: 1 };
    }
    if (type === 'iprange') return pdtAddrRange(name, pdtV(s, 'start-ip', '0.0.0.0'), pdtV(s, 'end-ip', '0.0.0.0'));
    if (type === 'wildcard') { const w = pdtVs(s, 'wildcard'); return w.length >= 2 ? pdtAddrMask(name, w[0], w[1], false) : { kind: 'other', label: name, desc: 'wildcard', size: 1 }; }
    if (type === 'fqdn') return { kind: 'other', label: name, desc: 'FQDN ' + pdtV(s, 'fqdn', ''), size: 1 };
    if (type === 'geography') return { kind: 'range', label: name, desc: 'all addresses in country ' + pdtV(s, 'country', '?'), size: PDT_WIDE_ADDR * 16 };
    return { kind: 'other', label: name, desc: type, size: 1 };
  };
  const resolveAddr = (name, vdom, depth) => {
    depth = depth || 0;
    if (depth > 12) return [];
    let o;
    if ((o = look('addr', name, vdom))) return [addrAtom(name, o, false)];
    if ((o = look('addr6', name, vdom))) return [addrAtom(name, o, true)];
    if ((o = look('addrgrp', name, vdom) || look('addrgrp6', name, vdom))) return pdtVia(pdtVs(o, 'member').flatMap(m => resolveAddr(m, vdom, depth + 1)), name);
    if ((o = look('vip', name, vdom) || look('vip6', name, vdom))) return [{ kind: 'host', label: name, desc: 'VIP ' + pdtV(o, 'extip', ''), size: 1 }];
    if ((o = look('vipgrp', name, vdom))) return pdtVia(pdtVs(o, 'member').flatMap(m => resolveAddr(m, vdom, depth + 1)), name);
    if (/^all$/i.test(name)) return [pdtAddrAny(name, '0.0.0.0/0')];
    if (/^none$/i.test(name)) return [{ kind: 'none', label: name, desc: 'no address', size: 0 }];
    unresolved.add(name);
    return [pdtUnresolved(name)];
  };
  const svcAtom = (name, s) => {
    const proto = pdtV(s, 'protocol', 'TCP/UDP/SCTP').toUpperCase();
    if (proto === 'IP') {
      const num = Number(pdtV(s, 'protocol-number', '0'));
      return num === 0 ? pdtSvcAny(name, 'any IP protocol') : { kind: 'proto', label: name, desc: 'IP protocol ' + num, span: 0 };
    }
    if (proto === 'ALL') return pdtSvcAny(name, 'all protocols');
    if (proto.startsWith('ICMP')) return { kind: 'icmp', label: name, desc: proto.toLowerCase(), span: 0 };
    if (!/TCP|UDP|SCTP/.test(proto)) return { kind: 'named', label: name, desc: proto.toLowerCase(), span: 1 };
    let best = null;
    for (const key of ['tcp-portrange', 'udp-portrange', 'sctp-portrange']) {
      const ranges = pdtVs(s, key).map(r => String(r).split(':')[0]).map(d => {
        const [lo, hi] = d.split('-').map(Number); return isNaN(lo) ? null : [lo, isNaN(hi) ? lo : hi];
      }).filter(Boolean);
      if (!ranges.length) continue;
      const a = pdtSvcPorts(name, key.split('-')[0], ranges);
      if (!best || a.span > best.span) best = a;
    }
    return best || { kind: 'named', label: name, desc: 'no port range listed', span: 1 };
  };
  const resolveSvc = (name, vdom, depth) => {
    depth = depth || 0;
    if (depth > 12) return [];
    let o;
    if ((o = look('svc', name, vdom))) return [svcAtom(name, o)];
    if ((o = look('svcgrp', name, vdom))) return pdtVia(pdtVs(o, 'member').flatMap(m => resolveSvc(m, vdom, depth + 1)), name);
    const up = name.toUpperCase();
    if (up === 'ALL') return [pdtSvcAny(name, 'all protocols and ports')];
    if (up === 'ALL_TCP' || up === 'ALL_UDP') return [pdtSvcPorts(name, up.slice(4).toLowerCase(), [[1, 65535]])];
    if (/^ALL_ICMP6?$/.test(up)) return [{ kind: 'icmp', label: name, desc: 'icmp', span: 0 }];
    unresolved.add(name);
    return [Object.assign(pdtUnresolved(name), { span: 1 })];
  };

  const hits = pdtFortiHits(text);
  const hasAnnotations = /#\s*(?:hits?|pkts)\s*[:=]\s*\d/i.test(text);
  const policyNodes = [...F.get('firewall policy'), ...F.get('firewall policy6')];
  const idCount = {};
  policyNodes.forEach(({ node }) => node.edits.forEach(e => { idCount[e.id] = (idCount[e.id] || 0) + 1; }));
  const multiVdom = F.vdoms.length > 1;
  const rules = [];
  for (const { node, vdom } of policyNodes) {
    for (const e of node.edits) {
      const s = e.sets;
      const id = parseInt(e.id, 10);
      // FortiOS default action is deny, so a policy without 'set action' is a deny.
      const actionRaw = pdtV(s, 'action', 'deny').toLowerCase();
      const status = pdtV(s, 'status', 'enable').toLowerCase();
      const name = pdtV(s, 'name', '');
      const srcNames = [...pdtVs(s, 'srcaddr'), ...pdtVs(s, 'srcaddr6')];
      const dstNames = [...pdtVs(s, 'dstaddr'), ...pdtVs(s, 'dstaddr6')];
      const svcNames = pdtVs(s, 'service');
      const isdbDst = pdtV(s, 'internet-service', 'disable') === 'enable';
      const isdbSrc = pdtV(s, 'internet-service-src', 'disable') === 'enable';
      const isdbNames = k => [...pdtVs(s, k + '-name'), ...pdtVs(s, k + '-group'), ...pdtVs(s, k + '-custom'), ...pdtVs(s, k + '-id')];
      const srcNeg = pdtV(s, 'srcaddr-negate', 'disable') === 'enable';
      const dstNeg = pdtV(s, 'dstaddr-negate', 'disable') === 'enable';
      const svcNeg = pdtV(s, 'service-negate', 'disable') === 'enable';
      // Default logtraffic is utm. It only logs security events, so allowed traffic
      // is not logged unless a security profile is attached.
      const logtraffic = pdtV(s, 'logtraffic', 'utm').toLowerCase();
      const utm = PDT_FG_UTM_KEYS.filter(k => pdtV(s, k, ''));
      const comments = pdtV(s, 'comments', '');
      const srcintf = pdtVs(s, 'srcintf').join(','), dstintf = pdtVs(s, 'dstintf').join(',');

      let hitcnt = null, hitFrom = null;
      if (hits[e.id] != null && idCount[e.id] === 1) { hitcnt = hits[e.id]; hitFrom = 'iprope'; }
      if (hitcnt == null) { const hm = comments.match(/hits?\s*[:=]\s*(\d+)/i); if (hm) { hitcnt = parseInt(hm[1], 10); hitFrom = 'comments'; } }
      if (hitcnt == null && hasAnnotations) {
        const am = text.match(new RegExp(`#\\s*(?:hits?|pkts)\\s*[:=]\\s*(\\d+)\\s*[\\r\\n]+\\s*edit\\s+${id}\\b`, 'i'));
        if (am) { hitcnt = parseInt(am[1], 10); hitFrom = 'annotation'; }
      }
      const srcShow = isdbSrc ? 'ISDB:' + isdbNames('internet-service-src').join(',') : srcNames.join(',');
      const dstShow = isdbDst ? 'ISDB:' + isdbNames('internet-service').join(',') : dstNames.join(',');
      const svcShow = isdbDst ? '(Internet Service ports)' : svcNames.join(',');
      const r = {
        acl: 'policy', vdom: vdom || '', multiVdom, line: id, name,
        action: actionRaw === 'deny' ? 'deny' : 'permit',
        src: srcShow || '(not set)', dst: dstShow || '(not set)', service: svcShow || '(not set)',
        log: logtraffic === 'all' || (logtraffic === 'utm' && utm.length > 0),
        logtraffic, utm,
        hitcnt, hitFrom, status, disabled: status === 'disable',
        nat: pdtV(s, 'nat', 'disable') === 'enable',
        srcNegate: srcNeg, dstNegate: dstNeg,
        srcintf, dstintf, comments,
        raw: `${multiVdom && vdom ? '[' + vdom + '] ' : ''}policy ${id}${name ? ` "${name}"` : ''}: ${srcintf}→${dstintf}, src=${srcShow || '-'}, dst=${dstShow || '-'}, svc=${svcShow || '-'}, action=${actionRaw}${status === 'disable' ? ' [DISABLED]' : ''}`.slice(0, 240)
      };
      let srcAtoms = isdbSrc ? [{ kind: 'other', label: 'ISDB', desc: 'Internet Service', size: 1 }]
        : srcNames.length ? srcNames.flatMap(n => resolveAddr(n, vdom)) : [pdtUnresolved('(not set)')];
      let dstAtoms = isdbDst ? [{ kind: 'other', label: 'ISDB', desc: 'Internet Service', size: 1 }]
        : dstNames.length ? dstNames.flatMap(n => resolveAddr(n, vdom)) : [pdtUnresolved('(not set)')];
      let svcAtoms = isdbDst ? [{ kind: 'named', label: 'ISDB', desc: 'Internet Service ports', span: 1 }]
        : svcNames.length ? svcNames.flatMap(n => resolveSvc(n, vdom)) : [Object.assign(pdtUnresolved('(not set)'), { span: 1 })];
      if (srcNeg) srcAtoms = [pdtAddrAny('negated', 'all addresses except ' + srcNames.join(', '))];
      if (dstNeg) dstAtoms = [pdtAddrAny('negated', 'all addresses except ' + dstNames.join(', '))];
      if (svcNeg) svcAtoms = [pdtSvcAny('negated', 'all services except ' + svcNames.join(', '))];
      rules.push(pdtApplySides(r, srcAtoms, dstAtoms, svcAtoms));
    }
  }
  rules.meta = {
    unresolved: [...unresolved],
    hitSource: Object.keys(hits).length ? 'iprope' : (rules.some(r => r.hitcnt != null) ? 'comments' : null),
    vdoms: F.vdoms
  };
  return rules;
}

const PDT_CISCO_PORTS = {
  echo: 7, discard: 9, daytime: 13, chargen: 19, 'ftp-data': 20, ftp: 21, ssh: 22, telnet: 23, smtp: 25, time: 37, whois: 43,
  tacacs: 49, domain: 53, bootps: 67, bootpc: 68, tftp: 69, gopher: 70, finger: 79, www: 80, http: 80, kerberos: 88, hostname: 101,
  pop2: 109, pop3: 110, sunrpc: 111, ident: 113, nntp: 119, ntp: 123, 'netbios-ns': 137, 'netbios-dgm': 138, 'netbios-ss': 139,
  'netbios-ssn': 139, imap4: 143, snmp: 161, snmptrap: 162, xdmcp: 177, bgp: 179, irc: 194, dnsix: 195, ldap: 389, 'mobile-ip': 434,
  https: 443, 'pim-auto-rp': 496, isakmp: 500, exec: 512, biff: 512, login: 513, who: 513, cmd: 514, rsh: 514, syslog: 514, lpd: 515,
  talk: 517, rip: 520, uucp: 540, klogin: 543, kshell: 544, rtsp: 554, ldaps: 636, radius: 1645, 'radius-acct': 1646, lotusnotes: 1352,
  'citrix-ica': 1494, sqlnet: 1521, h323: 1720, pptp: 1723, nfs: 2049, ctiqbe: 2748, cifs: 3020, 'non500-isakmp': 4500, sip: 5060,
  aol: 5190, 'secureid-udp': 5510, 'pcanywhere-data': 5631
};
const PDT_PORT_OPS = new Set(['eq', 'neq', 'lt', 'gt', 'range']);
function pdtCiscoPort(tok) {
  if (tok == null) return null;
  if (/^\d+$/.test(tok)) return Number(tok);
  const v = PDT_CISCO_PORTS[String(tok).toLowerCase()];
  return v == null ? null : v;
}
function pdtReadPorts(T, i, multiEq) {
  const op = String(T[i] || '').toLowerCase();
  if (!PDT_PORT_OPS.has(op)) return null;
  const P = tok => { const v = pdtCiscoPort(tok); return v == null ? 1 : v; };
  if (op === 'eq') {
    let j = i + 1; const vals = [T[j++]];
    if (multiEq) while (j < T.length && pdtCiscoPort(T[j]) !== null) vals.push(T[j++]);
    return { ranges: vals.map(v => [P(v), P(v)]), desc: 'eq ' + vals.join(' '), i: j };
  }
  if (op === 'neq') { const p = P(T[i + 1]); return { ranges: [[1, p - 1], [p + 1, 65535]].filter(r => r[0] <= r[1]), desc: 'neq ' + T[i + 1], i: i + 2 }; }
  if (op === 'lt') { const p = P(T[i + 1]); return { ranges: p > 1 ? [[1, p - 1]] : [], desc: 'lt ' + T[i + 1], i: i + 2 }; }
  if (op === 'gt') { const p = P(T[i + 1]); return { ranges: p < 65535 ? [[p + 1, 65535]] : [], desc: 'gt ' + T[i + 1], i: i + 2 }; }
  const a = P(T[i + 1]), b = P(T[i + 2]);
  return { ranges: [[Math.min(a, b), Math.max(a, b)]], desc: 'range ' + T[i + 1] + ' ' + T[i + 2], i: i + 3 };
}
function pdtCiscoSvc(proto, ports, label) {
  const p = String(proto || '').toLowerCase();
  if (p === 'ip' || p === 'ipv4' || p === 'ipv6') return pdtSvcAny(label || p, 'any IP protocol');
  if (['tcp', 'udp', 'sctp', 'tcp-udp'].includes(p)) {
    if (!ports || !ports.ranges.length) return pdtSvcPorts(label || p, p, [[1, 65535]]);
    return pdtSvcPorts(label || p + ' ' + ports.desc, p, ports.ranges);
  }
  if (p.startsWith('icmp')) return { kind: 'icmp', label: label || p, desc: p, span: 0 };
  return { kind: 'proto', label: label || p, desc: 'protocol ' + p, span: 0 };
}

function pdtCiscoObjects(lines) {
  const O = { net: {}, netGrp: {}, svcObj: {}, svcGrp: {}, protoGrp: {}, names: {} };
  let cur = null, m;
  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '');
    if (!line.trim()) continue;
    if (/^\S/.test(line)) cur = null;
    if ((m = /^object network (\S+)/.exec(line))) { cur = O.net[m[1]] = O.net[m[1]] || []; continue; }
    if ((m = /^object-group network (\S+)/.exec(line))) { cur = O.netGrp[m[1]] = O.netGrp[m[1]] || []; continue; }
    if ((m = /^object service (\S+)/.exec(line))) { cur = O.svcObj[m[1]] = O.svcObj[m[1]] || []; continue; }
    if ((m = /^object-group service (\S+)(?:\s+(tcp-udp|tcp|udp))?\s*$/.exec(line))) {
      O.svcGrp[m[1]] = O.svcGrp[m[1]] || { proto: m[2] || null, items: [] }; cur = O.svcGrp[m[1]].items; continue;
    }
    if ((m = /^object-group protocol (\S+)/.exec(line))) { cur = O.protoGrp[m[1]] = O.protoGrp[m[1]] || []; continue; }
    if ((m = /^name\s+(\d+\.\d+\.\d+\.\d+)\s+(\S+)/.exec(line))) { O.names[m[2]] = m[1]; continue; }
    if (cur && /^\s+\S/.test(line)) {
      const t = line.trim();
      if (/^(description|nat)\b/.test(t)) continue;
      cur.push(t.split(/\s+/));
    }
  }
  return O;
}

// Reads extended ACLs from running-config and from show access-list(s) output.
// An ACL found in both is read once, from the show output, which has the hit counts.
function pdtCiscoParse(text, vendor) {
  const isAsa = vendor === 'Cisco ASA';
  const lines = text.split(/\r?\n/);
  const O = pdtCiscoObjects(lines);
  const unresolved = new Set();

  const netMember = (T0, label, depth) => {
    let T = T0[0] === 'network-object' ? T0.slice(1) : T0;
    const k = T[0];
    if (k === 'group-object') return resolveNet('object-group', T[1], depth + 1);
    if (k === 'object') return resolveNet('object', T[1], depth + 1);
    if (k === 'host') return [pdtAddrPrefix(label, O.names[T[1]] || T[1], String(T[1]).includes(':') ? 128 : 32)];
    if (k === 'subnet') return [String(T[1]).includes('/') ? (pdtAddrLiteral(label, T[1]) || pdtUnresolved(label)) : pdtAddrMask(label, T[1], T[2], false)];
    if (k === 'range') return [pdtAddrRange(label, T[1], T[2])];
    if (k === 'fqdn') return [{ kind: 'other', label, desc: 'FQDN ' + T[T.length - 1], size: 1 }];
    if (k === 'any' || k === 'any4' || k === 'any6') return [pdtAddrAny(label)];
    const ip = O.names[k] || k;
    if (PdtIp.isV4(ip) && PdtIp.isV4(T[1] || '')) return [pdtAddrMask(label, ip, T[1], false)];
    const lit = pdtAddrLiteral(label, ip); if (lit) return [lit];
    return [{ kind: 'other', label, desc: T.join(' '), size: 1 }];
  };
  const resolveNet = (kind, name, depth) => {
    depth = depth || 0;
    const items = kind === 'object' ? O.net[name] : O.netGrp[name];
    if (!items || depth > 12) { unresolved.add(name); return [pdtUnresolved(name)]; }
    const out = items.flatMap(T => netMember(T, name, depth));
    return kind === 'object-group' ? pdtVia(out, name) : out;
  };
  const svcItem = (T0, groupProto, label, depth) => {
    let T = T0;
    if (T[0] === 'group-object') return svcGroup(T[1], null, depth + 1);
    if (T[0] === 'port-object') return [pdtCiscoSvc(groupProto || 'tcp', pdtReadPorts(T, 1, false), label)];
    if (T[0] === 'service-object' || T[0] === 'service') T = T.slice(1);
    if (T[0] === 'object') return svcObject(T[1], depth + 1);
    const proto = T[0]; let i = 1, dst = null;
    while (i < T.length) {
      if (T[i] === 'source') { const r = pdtReadPorts(T, i + 1, !isAsa); i = r ? r.i : i + 1; continue; }
      if (T[i] === 'destination') { const r = pdtReadPorts(T, i + 1, !isAsa); if (r) { dst = r; i = r.i; } else i++; continue; }
      const r = pdtReadPorts(T, i, !isAsa);
      if (r) { dst = r; i = r.i; continue; }
      i++;
    }
    return [pdtCiscoSvc(proto, dst, label)];
  };
  const svcObject = (name, depth) => {
    const items = O.svcObj[name];
    if (!items || depth > 12) { unresolved.add(name); return [Object.assign(pdtUnresolved(name), { span: 1 })]; }
    return items.flatMap(T => svcItem(T, null, name, depth));
  };
  const svcGroup = (name, aceProto, depth) => {
    const g = O.svcGrp[name];
    if (!g || depth > 12) { unresolved.add(name); return [Object.assign(pdtUnresolved(name), { span: 1 })]; }
    return pdtVia(g.items.flatMap(T => svcItem(T, g.proto || aceProto, name, depth)), name);
  };

  const readAddr = (T, i) => {
    let t = String(T[i] || '').toLowerCase();
    while (['user', 'user-group', 'object-group-user', 'security-group', 'object-group-security'].includes(t)) {
      i += (t === 'security-group') ? 3 : 2; t = String(T[i] || '').toLowerCase();
    }
    if (t === 'any' || t === 'any4' || t === 'any6') return { atoms: [pdtAddrAny('any')], text: 'any', i: i + 1 };
    if (t === 'host') {
      const ip = O.names[T[i + 1]] || T[i + 1];
      return { atoms: [pdtAddrPrefix('host ' + T[i + 1], ip, String(ip).includes(':') ? 128 : 32)], text: 'host ' + T[i + 1], i: i + 2 };
    }
    if (t === 'object') return { atoms: resolveNet('object', T[i + 1]), text: 'object ' + T[i + 1], i: i + 2 };
    if (t === 'object-group' || t === 'addrgroup') return { atoms: resolveNet('object-group', T[i + 1]), text: 'object-group ' + T[i + 1], i: i + 2 };
    if (t === 'interface') return { atoms: [{ kind: 'host', label: 'interface ' + T[i + 1], desc: 'interface address', size: 1 }], text: 'interface ' + T[i + 1], i: i + 2 };
    const tok = T[i] || '';
    const ip = O.names[tok] || tok;
    if (PdtIp.isV4(ip) && PdtIp.isV4(T[i + 1] || '')) {
      const a = pdtAddrMask(tok + ' ' + T[i + 1], ip, T[i + 1], !isAsa);
      return { atoms: [a], text: tok + ' ' + T[i + 1], i: i + 2 };
    }
    const lit = pdtAddrLiteral(tok, ip);
    if (lit) return { atoms: [lit], text: tok, i: i + 1 };
    return { atoms: [{ kind: 'other', label: tok, desc: tok, size: 1 }], text: tok, i: i + 1 };
  };
  const parseAce = (T) => {
    let i = 0;
    const action = String(T[i++]).toLowerCase();
    let proto = String(T[i++] || '').toLowerCase(), svcAtoms = null, protoList = null, protoText = proto;
    if (proto === 'object-group' || proto === 'object') {
      const n = T[i++]; protoText = proto + ' ' + n;
      if (proto === 'object') svcAtoms = svcObject(n, 0);
      else if (O.protoGrp[n]) protoList = O.protoGrp[n].map(x => x[x.length - 1]);
      else svcAtoms = svcGroup(n, null, 0);
      proto = '';
    }
    const portProto = ['tcp', 'udp', 'sctp', 'tcp-udp'].includes(proto) || (protoList || []).some(p => ['tcp', 'udp'].includes(p));
    const s = readAddr(T, i); i = s.i;
    if (portProto) {
      if (T[i] === 'object-group' && O.svcGrp[T[i + 1]]) i += 2;
      else { const r = pdtReadPorts(T, i, !isAsa); if (r) i = r.i; }
    }
    const d = readAddr(T, i); i = d.i;
    let svcText = protoText, dstPorts = null;
    if (!svcAtoms) {
      if (portProto && T[i] === 'object-group' && O.svcGrp[T[i + 1]]) {
        svcAtoms = svcGroup(T[i + 1], proto || 'tcp', 0); svcText = protoText + ' object-group ' + T[i + 1]; i += 2;
      } else {
        if (portProto) { dstPorts = pdtReadPorts(T, i, !isAsa); if (dstPorts) i = dstPorts.i; }
        svcAtoms = (protoList || [proto]).map(p => pdtCiscoSvc(p, dstPorts));
        if (dstPorts) svcText = protoText + ' ' + dstPorts.desc;
      }
    }
    const rest = T.slice(i).map(x => String(x).toLowerCase());
    const li = rest.findIndex(x => x === 'log' || x === 'log-input');
    return {
      action, srcText: s.text, dstText: d.text, service: svcText,
      srcAtoms: s.atoms, dstAtoms: d.atoms, svcAtoms,
      log: li >= 0 && rest[li + 1] !== 'disable',
      inactive: rest.includes('inactive')
    };
  };
  const strip = (s) => {
    let hit = null, inactive = false;
    s = s.replace(/\s+0x[0-9a-f]+\s*$/i, '');
    s = s.replace(/\(hitcnt=(\d+)\)/i, (_, n) => { hit = Number(n); return ''; });
    s = s.replace(/\((\d+)\s+match(?:es)?\)/i, (_, n) => { hit = Number(n); return ''; });
    if (/\(inactive\)/i.test(s)) { inactive = true; s = s.replace(/\(inactive\)/ig, ''); }
    return { s: s.replace(/\s+/g, ' ').trim(), hit, inactive };
  };

  const fromShow = new Set();
  for (const l of lines) {
    let m;
    if ((m = /^access-list\s+(\S+)\s+line\s+\d+\s/.exec(l))) fromShow.add(m[1]);
    if ((m = /^(?:Extended IP|IPv6) access list\s+(\S+)/.exec(l))) fromShow.add(m[1]);
  }
  const rules = [];
  const counters = {};
  const pushAce = (acl, lineNo, body, rawLine, viaShow, hitFromLine, inactiveFlag) => {
    const T = body.split(/\s+/).filter(Boolean);
    if (!/^(permit|deny)$/i.test(T[0] || '')) return null;
    const a = parseAce(T);
    const r = {
      acl, line: lineNo, action: a.action,
      src: a.srcText, dst: a.dstText, service: a.service,
      log: a.log, hitcnt: hitFromLine, hitFrom: hitFromLine != null ? 'show' : null,
      disabled: a.inactive || inactiveFlag,
      seq: !isAsa,
      raw: rawLine.slice(0, 240)
    };
    pdtApplySides(r, a.srcAtoms, a.dstAtoms, a.svcAtoms);
    rules.push(r);
    return r;
  };
  let block = null;
  let lastAsaParent = null;
  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '');
    let m;
    if (!line.trim()) continue;
    if (/^\S/.test(line)) block = null;

    // ASA expands object groups into indented lines. They are not extra rules;
    // their hit counts are added to the parent line.
    if ((m = /^\s+access-list\s+(\S+)\s+line\s+(\d+)\s+extended\s/.exec(line))) {
      const c = strip(line);
      if (lastAsaParent && lastAsaParent.acl === m[1] && lastAsaParent.line === Number(m[2]) && lastAsaParent.hitFromChildren && c.hit != null)
        lastAsaParent.hitcnt = (lastAsaParent.hitcnt || 0) + c.hit;
      continue;
    }
    if ((m = /^access-list\s+(\S+)\s+line\s+(\d+)\s+extended\s+(.*)$/i.exec(line))) {
      const c = strip(m[3]);
      const r = pushAce(m[1], Number(m[2]), c.s, strip(line).s, true, c.hit, c.inactive);
      if (r && c.hit == null) { r.hitFromChildren = true; r.hitFrom = 'show'; }
      lastAsaParent = r;
      continue;
    }
    if ((m = /^access-list\s+(\S+)\s+extended\s+(.*)$/i.exec(line))) {
      const acl = m[1];
      counters[acl] = (counters[acl] || 0) + 1;
      if (fromShow.has(acl)) continue;
      const c = strip(m[2]);
      pushAce(acl, counters[acl], c.s, c.s ? strip(line).s : line, false, c.hit, c.inactive);
      continue;
    }
    if ((m = /^access-list\s+(\S+)\s+(?:line\s+\d+\s+)?remark\b/i.exec(line))) { counters[m[1]] = (counters[m[1]] || 0) + 1; continue; }
    if ((m = /^access-list\s+(\d+)\s+(?:dynamic\s+\S+\s+(?:timeout\s+\d+\s+)?)?((?:permit|deny)\s+.*)$/i.exec(line))) {
      const n = Number(m[1]);
      if (!((n >= 100 && n <= 199) || (n >= 2000 && n <= 2699))) continue;
      counters[m[1]] = (counters[m[1]] || 0) + 10;
      const c = strip(m[2]);
      pushAce(m[1], counters[m[1]], c.s, strip(line).s, false, c.hit, c.inactive);
      continue;
    }
    if ((m = /^ip access-list\s+extended\s+(\S+)/i.exec(line))) { block = fromShow.has(m[1]) ? { skip: true } : { acl: m[1], n: 0 }; continue; }
    if ((m = /^ipv6 access-list\s+(\S+)/i.exec(line))) { block = fromShow.has(m[1]) ? { skip: true } : { acl: m[1], n: 0 }; continue; }
    if ((m = /^(?:Extended IP|IPv6) access list\s+(\S+)/.exec(line))) { block = { acl: m[1], n: 0, show: true }; continue; }
    if (block && !block.skip && /^\s+/.test(line)) {
      const lm = /^\s+(?:(\d+)\s+)?(permit|deny)\s+(.*)$/i.exec(line);
      if (!lm) continue;
      block.n += 10;
      const c = strip(lm[2] + ' ' + lm[3]);
      // IOS prints no match count for an entry that was never hit.
      pushAce(block.acl, lm[1] ? Number(lm[1]) : block.n, c.s, strip(line).s, false, c.hit != null ? c.hit : (block.show ? 0 : null), c.inactive);
    }
  }

  // Only ACLs applied to traffic are assessed. VPN, NAT and capture ACLs are
  // traffic selectors, not firewall rules.
  const bound = new Set();
  for (const l of lines) {
    let m;
    if ((m = /^access-group\s+(\S+)\s+(?:in|out|global)\b/i.exec(l))) bound.add(m[1]);
    if ((m = /^\s+ip access-group\s+(\S+)\s+(?:in|out)\b/i.exec(l))) bound.add(m[1]);
    if ((m = /^\s+ipv6 traffic-filter\s+(\S+)\s+(?:in|out)\b/i.exec(l))) bound.add(m[1]);
  }
  if (bound.size) rules.forEach(r => { if (!bound.has(r.acl)) r.unbound = true; });
  rules.meta = {
    unresolved: [...unresolved],
    hitSource: rules.some(r => r.hitcnt != null) ? 'show' : null,
    bound: [...bound],
    unboundAcls: [...new Set(rules.filter(r => r.unbound).map(r => r.acl))]
  };
  return rules;
}

function pdtCiscoBlocks(text, headRe) {
  const out = []; let cur = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\s+$/, '');
    if (/^\S/.test(line)) {
      cur = null;
      const m = headRe.exec(line);
      if (m) { cur = { head: line, m, body: [] }; out.push(cur); }
      continue;
    }
    if (cur && line.trim()) cur.body.push(line.trim());
  }
  return out;
}

function pdtPanosDoc(text) {
  if (pdtPanosDoc._text === text) return pdtPanosDoc._doc;
  let doc = null;
  try { doc = new DOMParser().parseFromString(text, 'application/xml'); if (doc.querySelector('parsererror')) doc = null; } catch (e) { doc = null; }
  pdtPanosDoc._text = text; pdtPanosDoc._doc = doc;
  return doc;
}
function pdtPanosEnrich(text, rules) {
  const doc = pdtPanosDoc(text);
  const unresolved = new Set();
  rules.meta = { unresolved: [], hitSource: null };
  if (!doc) return rules;
  const byName = sel => { const o = {}; doc.querySelectorAll(sel).forEach(e => { const n = e.getAttribute('name'); if (n) o[n] = e; }); return o; };
  const addr = byName('address > entry'), addrGrp = byName('address-group > entry');
  const svc = byName('service > entry'), svcGrp = byName('service-group > entry');
  const kid = (e, sel) => { const n = e.querySelector(':scope > ' + sel); return n ? (n.textContent || '').trim() : ''; };
  const resolveAddr = (name, depth) => {
    depth = depth || 0;
    if (/^any$/i.test(name)) return [pdtAddrAny('any')];
    const lit = pdtAddrLiteral(name, name); if (lit) return [lit];
    if (depth > 12) return [];
    let e;
    if ((e = addr[name])) {
      const nm = kid(e, 'ip-netmask'), rg = kid(e, 'ip-range'), wc = kid(e, 'ip-wildcard'), fq = kid(e, 'fqdn');
      if (nm) return [pdtAddrLiteral(name, nm) || { kind: 'other', label: name, desc: nm, size: 1 }];
      if (rg) return [pdtAddrLiteral(name, rg) || { kind: 'other', label: name, desc: rg, size: 1 }];
      if (wc) return [{ kind: 'other', label: name, desc: 'wildcard ' + wc, size: 1 }];
      return [{ kind: 'other', label: name, desc: fq ? 'FQDN ' + fq : 'object', size: 1 }];
    }
    if ((e = addrGrp[name])) {
      const st = e.querySelector(':scope > static');
      if (!st) return [{ kind: 'other', label: name, desc: 'dynamic group', size: 1 }];
      return pdtVia([...st.querySelectorAll(':scope > member')].flatMap(m => resolveAddr((m.textContent || '').trim(), depth + 1)), name);
    }
    if (/^[A-Z]{2}$/.test(name)) return [{ kind: 'range', label: name, desc: 'all addresses in region ' + name, size: PDT_WIDE_ADDR * 16 }];
    unresolved.add(name);
    return [pdtUnresolved(name)];
  };
  const resolveSvc = (name, depth) => {
    depth = depth || 0;
    if (/^any$/i.test(name)) return [pdtSvcAny('any', 'any service')];
    if (name === 'application-default') return [{ kind: 'named', label: name, desc: "the application's standard ports", span: 1 }];
    if (name === 'service-http') return [pdtSvcPorts(name, 'tcp', [[80, 80], [8080, 8080]])];
    if (name === 'service-https') return [pdtSvcPorts(name, 'tcp', [[443, 443]])];
    if (depth > 12) return [];
    let e;
    if ((e = svc[name])) {
      for (const p of ['tcp', 'udp', 'sctp']) {
        const port = e.querySelector(`:scope > protocol > ${p} > port`);
        if (!port) continue;
        const ranges = (port.textContent || '').split(',').map(x => x.trim()).filter(Boolean).map(x => {
          const [lo, hi] = x.split('-').map(Number); return [lo, isNaN(hi) ? lo : hi];
        }).filter(r => !isNaN(r[0]));
        return [pdtSvcPorts(name, p, ranges.length ? ranges : [[1, 65535]])];
      }
      return [{ kind: 'named', label: name, desc: 'service object', span: 1 }];
    }
    if ((e = svcGrp[name])) return pdtVia([...e.querySelectorAll(':scope > members > member')].flatMap(m => resolveSvc((m.textContent || '').trim(), depth + 1)), name);
    unresolved.add(name);
    return [Object.assign(pdtUnresolved(name), { span: 1 })];
  };
  rules.forEach(r => {
    let srcAtoms = (r.srcMembers || []).length ? r.srcMembers.flatMap(n => resolveAddr(n)) : [pdtAddrAny('any')];
    let dstAtoms = (r.dstMembers || []).length ? r.dstMembers.flatMap(n => resolveAddr(n)) : [pdtAddrAny('any')];
    if (r.negSrc && !srcAtoms.some(a => a.kind === 'any')) srcAtoms = [pdtAddrAny('negated', 'all addresses except ' + r.srcMembers.join(', '))];
    if (r.negDst && !dstAtoms.some(a => a.kind === 'any')) dstAtoms = [pdtAddrAny('negated', 'all addresses except ' + r.dstMembers.join(', '))];
    const svcMembers = (r.svcMembers || []).length ? r.svcMembers : ['any'];
    const appAny = !(r.appMembers || []).length || r.appMembers.some(a => /^any$/i.test(a));
    let svcAtoms = svcMembers.flatMap(n => resolveSvc(n));
    // Service any with a named application is limited by App-ID, so it is not any service.
    if (!appAny && svcAtoms.some(a => a.kind === 'any')) svcAtoms = [{ kind: 'named', label: 'app', desc: 'application ' + r.appMembers.join(', '), span: 1 }];
    const keepService = r.service;
    pdtApplySides(r, srcAtoms, dstAtoms, svcAtoms);
    if (!r.svcAny) r.service = keepService;
  });
  rules.meta.unresolved = [...unresolved];
  return rules;
}
