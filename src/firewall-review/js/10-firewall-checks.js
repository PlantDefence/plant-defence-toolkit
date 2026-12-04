// Vendor detection, PAN-OS rule reading and the 14 firewall checks.
const FW_VENDOR_PATTERNS = [
  { re: /^#\s*config-version\s*=\s*(?:FGT|FGR|FWF|FG\d)/im, name: 'Fortinet' },
  { re: /^config system global[\s\S]*?config firewall policy/im, name: 'Fortinet' },
  { re: /<config[^>]*>[\s\S]*<(?:rulebase|devices)[\s>]/im, name: 'Palo Alto' },
  { re: /<config[^>]*\bversion\s*=\s*"1[01]\.\d/im, name: 'Palo Alto' },
  { re: /^ASA Version\s/im,                   name: 'Cisco ASA' },
  { re: /^!\s*Cisco IOS|version 1[2-9]\./im,  name: 'Cisco IOS' },
  { re: /set deviceconfig system hostname/im, name: 'Palo Alto' },
  { re: /^#\s*Check Point|fw ctl/im,          name: 'Check Point' }
];
// FortiGate exports start with #config-version, PAN-OS exports are XML and ASA has 'ASA Version'.
function detectFirewallVendor(text) {
  for (const v of FW_VENDOR_PATTERNS) if (v.re.test(text)) return v.name;
  if (/^\s*config firewall policy\s*$/im.test(text)) return 'Fortinet';
  if (/access-list .* extended (permit|deny)/i.test(text)) return 'Cisco ASA';
  if (/ip access-list extended/i.test(text)) return 'Cisco IOS';
  return 'Unknown';
}

function extractFirewallHostname(text) {
  const panXml = text.match(/<hostname>\s*([^<\s]+)\s*<\/hostname>/i);
  if (panXml) return panXml[1].trim();
  const m = text.match(/^\s*hostname\s+(\S+)/im)
       || text.match(/^set deviceconfig system hostname\s+(\S+)/im)
       || text.match(/^\s*set hostname\s+"?([^"\s]+)"?/im);
  return m ? m[1].replace(/[",]+$/, '') : '';
}

function extractFirewallModel(text) {
  const fgMatch = text.match(/config-version=([A-Za-z]{3,4})(\d+[A-Za-z]*)/);
  if (fgMatch) {
    const family = fgMatch[1].toUpperCase();
    const num = fgMatch[2].toUpperCase();
    const familyName = { FGT: 'FortiGate', FGR: 'FortiGate-Rugged', FWF: 'FortiWiFi' }[family] || family;
    return `${familyName}-${num}`;
  }
  const panModel = text.match(/<model>\s*(PA-[\w-]+)\s*<\/model>/i)
       || text.match(/<platform[^>]*>\s*<model>\s*([\w-]+)/i);
  if (panModel) return panModel[1].trim();
  const m = text.match(/Hardware:\s*([A-Z]+[\w-]+)/i)
       || text.match(/Model\s*[:=]\s*"?([\w-]+)/i)
       || text.match(/cisco\s+(ASA\s*\S+|FPR\s*\S+)/i)
       || text.match(/set deviceconfig system model\s+(\S+)/im)
       || text.match(/PAN-OS.*?(PA-\d+)/i);
  return m ? m[1].trim() : '';
}

function extractFirewallVersion(text) {
  const fg = text.match(/config-version=[A-Za-z]+\d+[A-Za-z]*-([\d.]+)-FW-build(\d+)/);
  if (fg) return `${fg[1]} build${fg[2]}`;
  const panXml = text.match(/<config[^>]*\bversion\s*=\s*"([\d.]+)"/i)
       || text.match(/<(?:sw-version|detail-version|version)>\s*([\d.]+)/i);
  if (panXml) return panXml[1].trim();
  const m = text.match(/^\s*ASA Version\s+([\d.()]+)/im)
       || text.match(/^\s*version\s+([\d.()]+)/im)
       || text.match(/PAN-OS\s+([\d.]+)/i)
       || text.match(/FortiOS\s+v?([\d.]+)/i);
  return m ? m[1].trim() : '';
}

function panosMembers(entry, sel) {
  if (!entry) return [];
  const node = entry.querySelector(':scope > ' + sel);
  if (!node) return [];
  const members = [...node.querySelectorAll(':scope > member')].map(m => (m.textContent || '').trim()).filter(Boolean);
  if (members.length) return members;
  const t = (node.textContent || '').trim();
  return t ? [t] : [];
}
function panosJoin(arr) {
  if (!arr || !arr.length) return '';
  const low = arr.map(x => x.toLowerCase());
  if (low.includes('any')) return 'any';
  return arr.join(', ');
}

function parsePanosRules(xmlText) {
  const rules = [];
  let doc;
  try { doc = new DOMParser().parseFromString(xmlText, 'application/xml'); } catch (e) { return rules; }
  if (!doc || doc.querySelector('parsererror')) {
    return rules;
  }
  const ruleEntries = [...doc.querySelectorAll('rulebase > security > rules > entry, pre-rulebase > security > rules > entry, post-rulebase > security > rules > entry')];
  let line = 0;
  ruleEntries.forEach(entry => {
    line++;
    const name = entry.getAttribute('name') || ('rule ' + line);
    const actionRaw = (entry.querySelector(':scope > action')?.textContent || '').trim().toLowerCase();
    const action = actionRaw === 'allow' ? 'permit'
      : (actionRaw === 'deny' || actionRaw === 'drop' || /^reset/.test(actionRaw)) ? 'deny'
      : (actionRaw || 'permit');
    const from = panosMembers(entry, 'from');
    const to = panosMembers(entry, 'to');
    const src = panosMembers(entry, 'source');
    const dst = panosMembers(entry, 'destination');
    const svc = panosMembers(entry, 'service');
    const app = panosMembers(entry, 'application');
    const disabled = /^(yes|true)$/i.test((entry.querySelector(':scope > disabled')?.textContent || '').trim());
    const logEnd = /^(yes|true)$/i.test((entry.querySelector(':scope > log-end')?.textContent || '').trim());
    const logStart = /^(yes|true)$/i.test((entry.querySelector(':scope > log-start')?.textContent || '').trim());
    const logSetting = (entry.querySelector(':scope > log-setting')?.textContent || '').trim();
    const log = logEnd || logStart || !!logSetting;
    const profGroup = panosMembers(entry.querySelector(':scope > profile-setting > group') ? entry.querySelector(':scope > profile-setting') : null, 'group');
    const hasProfiles = !!(entry.querySelector(':scope > profile-setting') && (entry.querySelector(':scope > profile-setting').textContent || '').trim());

    const svcStr = panosJoin(svc) || 'any';
    const appStr = panosJoin(app);
    const service = appStr && appStr !== 'any' ? (svcStr === 'any' ? 'app: ' + appStr : svcStr + ' / app: ' + appStr) : svcStr;

    rules.push({
      line, name,
      action,
      srcMembers: src, dstMembers: dst, svcMembers: svc, appMembers: app,
      negSrc: /^yes$/i.test((entry.querySelector(':scope > negate-source')?.textContent || '').trim()),
      negDst: /^yes$/i.test((entry.querySelector(':scope > negate-destination')?.textContent || '').trim()),
      src: panosJoin(src) || 'any',
      dst: panosJoin(dst) || 'any',
      service,
      from: panosJoin(from) || 'any',
      to: panosJoin(to) || 'any',
      app: appStr,
      log,
      disabled,
      hitcnt: null,
      profiles: hasProfiles ? (profGroup.join(', ') || 'set') : '',
      raw: `rule "${name}": ${panosJoin(from) || 'any'}→${panosJoin(to) || 'any'}, src=${panosJoin(src) || 'any'}, dst=${panosJoin(dst) || 'any'}, svc=${svcStr}${appStr ? ', app=' + appStr : ''}, action=${actionRaw || '?'}${disabled ? ' [DISABLED]' : ''}`.slice(0, 240)
    });
  });
  return rules;
}

function parseFirewallRules(text, vendor) {
  vendor = vendor || detectFirewallVendor(text);
  if (/^\s*<\?xml/i.test(text) || /<config[^>]*>[\s\S]*<(?:rulebase|devices)[\s>]/i.test(text)) {
    return pdtPanosEnrich(text, parsePanosRules(text));
  }
  if (vendor === 'Fortinet') return pdtFortiPolicies(text);
  if (vendor === 'Cisco ASA' || vendor === 'Cisco IOS') return pdtCiscoParse(text, vendor);
  return [];
}

function activeRules(rules) {
  return (rules || []).filter(r => !r.disabled && !r.unbound);
}

function pdtXmlText(node, sel) {
  const n = node && node.querySelector(sel);
  return n ? (n.textContent || '').trim() : '';
}
function pdtList(arr, max) {
  max = max || 5;
  return arr.length <= max ? arr.join(', ') : arr.slice(0, max).join(', ') + ` and ${arr.length - max} more`;
}

// FortiGate and PAN-OS deny unmatched traffic by default. Cisco ACLs end in an
// implicit deny too, but it does not log.
function fwCheckDefaultDeny(rules, text, vendor) {
  if (vendor === 'Fortinet') {
    const explicitDeny = activeRules(rules).some(r => r.action === 'deny' && r.src === 'any' && r.dst === 'any');
    return {
      status: 'pass',
      detail: explicitDeny
        ? 'Explicit deny-all policy present plus FortiGate\'s built-in implicit deny.'
        : 'FortiGate has a built-in implicit deny at the end of every policy table, so implicit deny is in effect.'
    };
  }
  if (vendor === 'Palo Alto') {
    const explicitDeny = activeRules(rules).some(r => r.action === 'deny' && r.src === 'any' && r.dst === 'any');
    return {
      status: 'pass',
      detail: explicitDeny
        ? 'Explicit deny-all rule present plus PAN-OS built-in interzone-default deny.'
        : 'PAN-OS enforces a built-in interzone-default deny for unmatched inter-zone traffic.'
    };
  }
  const active = activeRules(rules);
  const byAcl = {};
  active.forEach(r => { (byAcl[r.acl] = byAcl[r.acl] || []).push(r); });
  const aclNames = Object.keys(byAcl);
  if (!aclNames.length) return { status: 'na', detail: 'No access-list rules parsed.' };
  const offenders = [];
  for (const acl of aclNames) {
    const last = byAcl[acl][byAcl[acl].length - 1];
    if (!last) continue;
    if (last.action !== 'deny' || last.src !== 'any' || last.dst !== 'any') offenders.push(acl);
  }
  if (!offenders.length) return { status: 'pass', detail: `All ${aclNames.length} ACL(s) end with an explicit deny.` };
  return { status: 'warn', detail: `${offenders.length} of ${aclNames.length} ACL(s) lack an explicit terminal deny: ${offenders.slice(0, 5).join(', ')}. The implicit deny still drops traffic but does not log it. End each ACL with "deny ip any any log".` };
}

// Any source to any destination with any service, after groups and objects are resolved.
function fwCheckAllowAny(rules) {
  const active = activeRules(rules);
  if (!active.length) return { status: 'na', detail: 'No rules parsed.' };
  const hits = active.filter(r => r.action === 'permit' && r.src === 'any' && r.dst === 'any' &&
    (r.svcAny || (r.svcSpan || 0) >= 65535 || /^ip\b|^any\b|^tcp$|^udp$/i.test(r.service)));
  if (!hits.length) return { status: 'pass', detail: 'No permit-any-any rules.' };
  return { status: 'fail', detail: `${hits.length} rule(s) permit any source to any destination with any/IP service. First: "${hits[0].raw}"${pdtRuleWhy(hits[0], ['src', 'dst', 'svc'])}` };
}

// A NAT outbound rule may use destination any, but never source any.
function fwCheckWideSrcDst(rules) {
  const active = activeRules(rules);
  if (!active.length) return { status: 'na', detail: 'No rules parsed.' };
  const permits = active.filter(r => r.action === 'permit');
  const isAny = r => r.src === 'any' || (r.dst === 'any' && !r.nat) || /0\.0\.0\.0\/0|0\.0\.0\.0 0\.0\.0\.0/.test(r.src + ' ' + r.dst);
  const hits = permits.filter(isAny);
  const broad = permits.filter(r => !isAny(r) && (r.srcWide || (r.dstWide && !r.nat)));
  if (!hits.length && !broad.length)
    return { status: 'pass', detail: 'No permit rules use a wildcard or a /16-or-wider source/destination (NAT-outbound destinations excluded).' };
  const bothAny = hits.filter(r => r.src === 'any' && r.dst === 'any');
  const parts = [];
  if (hits.length) parts.push(`${hits.length} permit rule(s) use any as source or destination${bothAny.length ? ` (${bothAny.length} have both = any)` : ''}`);
  if (broad.length) parts.push(`${broad.length}${hits.length ? '' : ' permit rule(s)'} use a /16 or wider network`);
  const first = hits[0] || broad[0];
  return { status: bothAny.length ? 'fail' : 'warn', detail: `${parts.join('; ')}. First: ${pdtRuleRef(first)}${pdtRuleWhy(first, ['src', 'dst'])}.` };
}

// Any protocol, or a port range of 1,000 or more.
function fwCheckAnyService(rules) {
  const active = activeRules(rules);
  if (!active.length) return { status: 'na', detail: 'No rules parsed.' };
  const permits = active.filter(r => r.action === 'permit');
  const hits = permits.filter(r => r.svcAny || /^(ip|any)\b/i.test(r.service));
  const broad = permits.filter(r => !hits.includes(r) && r.svcWide);
  if (!hits.length && !broad.length) return { status: 'pass', detail: 'No permit rules use IP/any service or a range of 1,000+ ports.' };
  const parts = [];
  if (hits.length) parts.push(`${hits.length} permit rule(s) allow IP/any-protocol (should specify TCP/UDP + port)`);
  if (broad.length) parts.push(`${broad.length}${hits.length ? '' : ' permit rule(s)'} allow a range of 1,000+ ports`);
  const first = hits[0] || broad[0];
  return { status: 'warn', detail: `${parts.join('; ')}. First: ${pdtRuleRef(first)}${pdtRuleWhy(first, ['svc'])}.` };
}

// Any source or any service fails. A broad but named value only warns.
function fwCheckLeastPrivilege(rules) {
  const active = activeRules(rules);
  if (!active.length) return { status: 'na', detail: 'No rules parsed.' };
  const permits = active.filter(r => r.action === 'permit');
  if (!permits.length) return { status: 'na', detail: 'No permit rules to evaluate.' };

  const isWildAddr = v => !v || /^any$/i.test(v) || /^all$/i.test(v) || /0\.0\.0\.0\/0|0\.0\.0\.0\s+0\.0\.0\.0/.test(v);
  const isWildSvc  = r => !r.service || /^(any|all|ip)\b/i.test(r.service) || r.svcAny || (r.svcSpan || 0) >= 65535;

  const offenders = [];
  for (const r of permits) {
    const missing = [], broad = [];
    const srcWild = isWildAddr(r.src);
    const dstWild = isWildAddr(r.dst);
    const svcWild = isWildSvc(r);
    if (srcWild) missing.push('source');
    if (dstWild && !r.nat) missing.push('destination');
    if (svcWild) missing.push('service/port');
    if (!srcWild && r.srcWide) broad.push('source');
    if (!dstWild && r.dstWide && !r.nat) broad.push('destination');
    if (!svcWild && r.svcWide) broad.push('port range');
    if (missing.length || broad.length) offenders.push({ r, missing, broad, natOutbound: dstWild && r.nat });
  }

  const fully = permits.length - offenders.length;
  if (!offenders.length) {
    return { status: 'pass', detail: `All ${permits.length} permit rule(s) explicitly specify source, destination, and service/port. Least privilege is enforced.` };
  }
  const hardOffenders = offenders.filter(o => o.missing.includes('source') || o.missing.includes('service/port'));
  const first = hardOffenders[0] || offenders[0];
  const gaps = [];
  if (first.missing.length) gaps.push('unspecified ' + first.missing.join(' + '));
  if (first.broad.length) gaps.push('broad ' + first.broad.join(' + '));
  const firstDesc = `${pdtRuleRef(first.r)}: ${gaps.join('; ')}${pdtRuleWhy(first.r, ['src', 'dst', 'svc'])}`;
  const natNote = offenders.some(o => o.natOutbound) ? ' (NAT-outbound rules with wide destination were not counted against this.)' : '';
  const summary = `${fully}/${permits.length} permit rule(s) fully specified. ${offenders.length} allow broader-than-required traffic. First: ${firstDesc}.${natNote}`;
  return { status: hardOffenders.length ? 'fail' : 'warn', detail: summary };
}

// FortiGate src-check is on by default, and strict-src-check disable is the normal default.
// ASA uRPF is off by default. PAN-OS zone protection must be applied to the zones.
function fwCheckAntiSpoofing(text, vendor) {
  if (vendor === 'Palo Alto') {
    const doc = pdtPanosDoc(text);
    if (!doc) return { status: 'na', detail: 'The PAN-OS XML could not be read.' };
    const spoof = [...doc.querySelectorAll('zone-protection-profile > entry')]
      .filter(e => /^yes$/i.test(pdtXmlText(e, ':scope > discard-ip-spoof')))
      .map(e => e.getAttribute('name'));
    const zones = [...doc.querySelectorAll('zone > entry')];
    if (!zones.length) {
      return spoof.length
        ? { status: 'warn', detail: `Zone protection profile ${pdtList(spoof.map(n => `"${n}"`))} discards spoofed IPs, but the file has no zones to show it is applied.` }
        : { status: 'na', detail: 'No zones or zone protection profiles in this file.' };
    }
    const zp = z => pdtXmlText(z, ':scope > network > zone-protection-profile');
    const covered = zones.filter(z => spoof.includes(zp(z)));
    const missing = zones.filter(z => !spoof.includes(zp(z))).map(z => z.getAttribute('name'));
    if (!spoof.length) return { status: 'fail', detail: `No zone protection profile discards spoofed IPs (discard-ip-spoof), so forged source addresses are not dropped on any of the ${zones.length} zone(s).` };
    if (!covered.length) return { status: 'fail', detail: `Profile ${pdtList(spoof.map(n => `"${n}"`))} discards spoofed IPs but is not applied to any zone.` };
    if (!missing.length) return { status: 'pass', detail: `Spoofed source IPs are discarded on all ${zones.length} zone(s) (zone protection: ${pdtList([...new Set(covered.map(zp))])}).` };
    return { status: 'warn', detail: `Spoofed source IPs are discarded on ${covered.length} of ${zones.length} zone(s); not on ${pdtList(missing)}.` };
  }
  if (vendor === 'Cisco ASA' || vendor === 'Cisco IOS') {
    const asa = vendor === 'Cisco ASA';
    const ifs = pdtCiscoBlocks(text, /^interface\s+(\S+)/).map(b => {
      const nameif = (b.body.find(l => /^nameif\s+/.test(l)) || '').split(/\s+/)[1] || '';
      return {
        name: asa ? nameif : b.m[1],
        up: !b.body.includes('shutdown'),
        ip: b.body.some(l => /^ip(?:v6)? address\s+(?:\d|dhcp|[0-9a-f]*:)/i.test(l)),
        mgmt: b.body.includes('management-only') || b.body.some(l => /^vrf forwarding Mgmt-intf/i.test(l)),
        urpf: b.body.some(l => /^ip verify unicast (?:source )?reachable-via\b/i.test(l))
      };
    }).filter(i => i.name && i.up && i.ip && !i.mgmt && !/^(Loopback|Null)/i.test(i.name));
    const asaUrpf = new Set([...text.matchAll(/^ip verify reverse-path interface\s+(\S+)/gim)].map(m => m[1]));
    const has = i => (asa ? asaUrpf.has(i.name) : i.urpf);
    const cmd = asa ? '"ip verify reverse-path interface"' : '"ip verify unicast source reachable-via"';
    if (!ifs.length) {
      if (asa && asaUrpf.size) return { status: 'pass', detail: `uRPF enabled on ${pdtList([...asaUrpf])}.` };
      return { status: 'na', detail: 'No addressed interfaces in this file. Include the full running-config to assess anti-spoofing.' };
    }
    const missing = ifs.filter(i => !has(i)).map(i => i.name);
    if (!missing.length) return { status: 'pass', detail: `uRPF (${cmd}) enabled on all ${ifs.length} data interface(s), so spoofed source packets are dropped.` };
    if (missing.length === ifs.length) return { status: 'fail', detail: `uRPF (${cmd}) is not enabled on any of the ${ifs.length} data interface(s). It is off by default, so packets with forged source addresses are forwarded.` };
    return { status: 'warn', detail: `uRPF enabled on ${ifs.length - missing.length} of ${ifs.length} data interface(s); not on ${pdtList(missing)}.` };
  }

  const F = pdtForti(text);
  const ifs = F.edits('system interface');
  if (!ifs.length) return { status: 'na', detail: 'No interface section in this file. Export with "show full-configuration" to assess anti-spoofing.' };
  const SKIP_TYPES = /^(tunnel|loopback|vdom-link|ssl|vap-switch|wl-mesh|fext-wan|emac-vlan)$/i;
  let enabled = 0, defaulted = 0, skipped = 0;
  const disabled = [];
  for (const { e } of ifs) {
    const s = e.sets;
    const type = pdtV(s, 'type', 'physical');
    const down = pdtV(s, 'status', 'up') === 'down';
    const ip = pdtVs(s, 'ip');
    const noIp = pdtV(s, 'mode', 'static') === 'static' && (!ip.length || ip[0] === '0.0.0.0' || /^0\.0\.0\.0\//.test(ip[0]));
    if (SKIP_TYPES.test(type) || down || noIp) { skipped++; continue; }
    const sc = pdtV(s, 'src-check', null);
    if (sc === 'disable') disabled.push(e.id);
    else { enabled++; if (sc == null) defaulted++; }
  }
  const settings = F.get('system settings').map(x => x.node.sets);
  const strict = settings.some(s => pdtV(s, 'strict-src-check', 'disable') === 'enable');
  const asym = F.get('system settings').filter(x => pdtV(x.node.sets, 'asymroute', 'disable') === 'enable' || pdtV(x.node.sets, 'asymroute6', 'disable') === 'enable').map(x => x.vdom || 'root');
  const notes = [];
  if (skipped) notes.push(`${skipped} tunnel/loopback/down/unaddressed interface(s) not assessed`);
  if (!enabled && !disabled.length) return { status: 'na', detail: `No routed interfaces with an IP address found${notes.length ? ' (' + notes[0] + ')' : ''}.` };
  if (disabled.length)
    return { status: 'fail', detail: `Anti-spoofing weakened: src-check (reverse-path forwarding) disabled on ${disabled.length} routed interface(s): ${pdtList(disabled)}. Spoofed source IPs arriving there are not dropped.${notes.length ? ' ' + notes.join('; ') + '.' : ''}` };
  if (asym.length)
    return { status: 'warn', detail: `src-check is on for ${enabled} interface(s), but asymroute is enabled (${asym.join(', ')}), which relaxes reverse-path and stateful checks.` };
  return { status: 'pass', detail: `Reverse-path forwarding (src-check) on all ${enabled} routed interface(s)${defaulted ? ` (${defaulted} by FortiOS default)` : ''}${strict ? ', strict mode' : ''}. Forged source IPs are dropped.${notes.length ? ' ' + notes.join('; ') + '.' : ''}` };
}

// Only permit rules count. A deny-all with zero hits is expected.
function fwCheckUnusedRules(rules) {
  const active = activeRules(rules);
  const permits = active.filter(r => r.action === 'permit');
  const withHits = permits.filter(r => r.hitcnt != null);
  if (!withHits.length) return { status: 'na', detail: 'No hit-count data in the uploaded config (Cisco: include `show access-list` output; FortiGate: append `diagnose firewall iprope show 100004` or annotate policies with hits=N).' };
  const zero = withHits.filter(r => r.hitcnt === 0);
  const cover = withHits.length < permits.length ? ` Hit counts found for ${withHits.length} of ${permits.length} permit rules.` : '';
  if (!zero.length) return { status: 'pass', detail: `All ${withHits.length} permit rule(s) with hit-count data have been hit at least once.${cover}` };
  return { status: 'warn', detail: `${zero.length} of ${withHits.length} permit rule(s) have zero hits since the counters were last reset. Review them for removal. First: ${pdtRuleRef(zero[0])}.${cover}` };
}

// ASA 'http server enable' is ASDM over HTTPS, so it is not plain HTTP.
function fwCheckInsecureProtocols(text, vendor) {
  const issues = [], warns = [];
  if (vendor === 'Palo Alto') {
    const doc = pdtPanosDoc(text);
    if (doc) {
      doc.querySelectorAll('interface-management-profile > entry').forEach(e => {
        const n = e.getAttribute('name');
        if (/^yes$/i.test(pdtXmlText(e, ':scope > telnet'))) issues.push(`Telnet on interface management profile "${n}"`);
        if (/^yes$/i.test(pdtXmlText(e, ':scope > http'))) issues.push(`HTTP (non-TLS) on interface management profile "${n}"`);
      });
      const svc = doc.querySelector('deviceconfig > system > service');
      if (svc && /^no$/i.test(pdtXmlText(svc, ':scope > disable-telnet'))) issues.push('Telnet enabled on the management port');
      if (svc && /^no$/i.test(pdtXmlText(svc, ':scope > disable-http'))) issues.push('HTTP enabled on the management port');
      if (doc.querySelector('snmp-setting access-setting version v2c')) issues.push('SNMPv2c on the management port');
    }
    return issues.length
      ? { status: 'fail', detail: issues.join(' · ') + '.' }
      : { status: 'pass', detail: 'No Telnet/HTTP on the management port or interface management profiles. Only HTTPS and SSH are used.' };
  }
  if (vendor === 'Fortinet') {
    const F = pdtForti(text);
    const g = F.first('system global');
    const redirect = pdtV(g && g.sets, 'admin-https-redirect', 'enable') === 'enable';
    const telnet = [], http = [];
    for (const { e } of F.edits('system interface')) {
      const v6 = (e.configs.find(c => c.name === 'ipv6') || {}).sets;
      const aa = [...pdtVs(e.sets, 'allowaccess'), ...pdtVs(v6, 'ip6-allowaccess')].map(x => x.toLowerCase());
      if (aa.includes('telnet')) telnet.push(e.id);
      if (aa.includes('http')) http.push(e.id);
    }
    if (telnet.length) issues.push(`Telnet allowed on ${pdtList(telnet)}`);
    if (http.length) (redirect ? warns : issues).push(`HTTP allowed on ${pdtList(http)}${redirect ? ' (redirected to HTTPS)' : ', not redirected to HTTPS'}`);
    const comms = F.edits('system snmp community').filter(({ e }) => pdtV(e.sets, 'status', 'enable') === 'enable');
    if (comms.length) issues.push(`SNMP v1/v2c community ${pdtList(comms.map(({ e }) => `"${pdtV(e.sets, 'name', e.id)}"`))} enabled (community strings travel in clear text)`);
    if (issues.length) return { status: 'fail', detail: issues.concat(warns).join(' · ') + '.' };
    if (warns.length) return { status: 'warn', detail: warns.join(' · ') + '. Remove HTTP from allowaccess.' };
    return { status: 'pass', detail: 'No insecure management protocols detected.' };
  }
  if (vendor === 'Cisco ASA') {
    const tn = [...text.matchAll(/^telnet\s+(\S+)\s+(\S+)\s+(\S+)\s*$/gim)].filter(m => !/^timeout$/i.test(m[1]));
    if (tn.length) issues.push(`Telnet management allowed from ${tn.length} source(s) (${pdtList(tn.map(m => m[1] + ' ' + m[2] + ' ' + m[3]), 3)})`);
    if (/^ssh version 1\b/im.test(text)) issues.push('SSH version 1 allowed');
    if (/^snmp-server (?:community\s+\S+|host\s+.*\bcommunity\b)/im.test(text)) issues.push('SNMP v1/v2c community configured');
    if (!issues.length) return { status: 'pass', detail: 'No Telnet, SSHv1 or SNMP v1/v2c management. ("http server enable" is ASDM, which runs over HTTPS.)' };
    return { status: 'fail', detail: issues.join(' · ') + '.' };
  }
  if (/^ip http server\b/im.test(text)) issues.push('HTTP server enabled (ip http server)');
  const vty = pdtCiscoBlocks(text, /^line vty\b/);
  const telnetVty = vty.filter(b => b.body.some(l => /^transport input\b.*\b(telnet|all)\b/i.test(l))).map(b => b.head.trim());
  if (telnetVty.length) issues.push(`Telnet allowed on ${pdtList(telnetVty)}`);
  if (/^snmp-server community\s+\S+/im.test(text)) issues.push('SNMP v1/v2c community configured');
  if (!issues.length) return { status: 'pass', detail: 'No insecure management protocols detected.' };
  return { status: 'fail', detail: issues.join(' · ') + '.' };
}

// show full-configuration always prints a disabled syslog block, so every syslog
// and FortiAnalyzer slot is checked.
function fwCheckSyslog(text, vendor) {
  if (vendor === 'Palo Alto') {
    if (/<syslog>[\s\S]*?<server>/i.test(text) || /<log-settings>[\s\S]*<syslog>/i.test(text))
      return { status: 'pass', detail: 'PAN-OS syslog server profile configured.' };
    if (/<log-collector|<panorama>/i.test(text))
      return { status: 'pass', detail: 'Logs forwarded to Panorama / log collector.' };
    return { status: 'warn', detail: 'No syslog server profile found in the PAN-OS config.' };
  }
  if (vendor === 'Fortinet') {
    const F = pdtForti(text);
    const targets = [], noServer = [];
    let cloud = false, anyBlock = false;
    const slot = (cfg, label) => F.get(cfg).forEach(({ node }) => {
      anyBlock = true;
      if (pdtV(node.sets, 'status', 'disable') !== 'enable') return;
      const srv = pdtV(node.sets, 'server', '');
      if (srv) targets.push(`${label} ${srv}`); else noServer.push(label);
    });
    ['', '2', '3', '4'].forEach(n => slot(`log syslogd${n} setting`, 'syslog'));
    ['', '2', '3'].forEach(n => slot(`log fortianalyzer${n} setting`, 'FortiAnalyzer'));
    F.get('log fortianalyzer-cloud setting').forEach(({ node }) => { anyBlock = true; if (pdtV(node.sets, 'status', 'disable') === 'enable') targets.push('FortiAnalyzer Cloud'); });
    F.get('log fortiguard setting').forEach(({ node }) => { anyBlock = true; if (pdtV(node.sets, 'status', 'disable') === 'enable') cloud = true; });
    if (targets.length) return { status: 'pass', detail: `Logs sent off-box → ${pdtList(targets)}.` };
    if (noServer.length) return { status: 'warn', detail: `${pdtList([...new Set(noServer)])} logging enabled but no server address set.` };
    if (cloud) return { status: 'warn', detail: 'Only FortiGate Cloud logging is enabled. Confirm cloud logging is approved for this site, or add syslog / FortiAnalyzer.' };
    if (!anyBlock && !F.first('system global')) return { status: 'na', detail: 'No logging or system section in this file.' };
    return { status: 'fail', detail: 'No syslog or FortiAnalyzer logging enabled, so events are kept only on the firewall.' };
  }
  if (vendor === 'Cisco ASA') {
    const hosts = [...text.matchAll(/^logging host\s+\S+\s+(\S+)/gim)].map(m => m[1]);
    const on = /^logging enable\b/im.test(text);
    if (hosts.length && on) return { status: 'pass', detail: `Syslog enabled → ${pdtList(hosts)}.` };
    if (hosts.length) return { status: 'warn', detail: `logging host ${pdtList(hosts)} is set, but "logging enable" is missing, so no syslog is sent.` };
    return { status: 'fail', detail: 'No syslog server (logging host) configured, so events are kept only on the firewall.' };
  }
  if (/^no logging on\b/im.test(text)) return { status: 'fail', detail: 'Logging explicitly disabled (no logging on).' };
  const hosts = [...text.matchAll(/^logging\s+(?:host\s+(?:ipv6\s+)?)?(\d+\.\d+\.\d+\.\d+|[0-9a-f]*:[0-9a-f:]+)/gim)].map(m => m[1]);
  if (hosts.length) return { status: 'pass', detail: `Syslog target configured → ${pdtList(hosts)}.` };
  return { status: 'fail', detail: 'No syslog host configured, so events are kept only on the device.' };
}

// Defaults: FortiOS admintimeout 5 min, ASA ssh timeout 5 min, IOS vty 10 min.
// IOS exec-timeout 0 0 means sessions never time out.
function fwCheckAdminTimeout(text, vendor) {
  if (vendor === 'Palo Alto') {
    const m = text.match(/<idle-timeout>\s*(\d+)\s*<\/idle-timeout>/i);
    if (m) {
      const mins = parseInt(m[1], 10);
      if (mins === 0) return { status: 'fail', detail: 'idle-timeout is 0, so admin sessions never expire.' };
      if (mins > 15) return { status: 'warn', detail: `idle-timeout is ${mins} min, longer than the 15-min guideline.` };
      return { status: 'pass', detail: `idle-timeout ${mins} min.` };
    }
    return { status: 'warn', detail: 'No management idle-timeout set, so the PAN-OS default of 60 min applies.' };
  }
  if (vendor === 'Fortinet') {
    const g = pdtForti(text).first('system global');
    if (!g) return { status: 'na', detail: 'No system global block found.' };
    const v = pdtV(g.sets, 'admintimeout', null);
    if (v == null) return { status: 'pass', detail: 'admintimeout not set, so the FortiOS default of 5 min applies.' };
    const mins = parseInt(v, 10);
    if (mins <= 5)  return { status: 'pass', detail: `admintimeout = ${mins} min (best-practice ≤5).` };
    if (mins <= 10) return { status: 'pass', detail: `admintimeout = ${mins} min (industry baseline ≤10).` };
    if (mins <= 30) return { status: 'warn', detail: `admintimeout = ${mins} min. Recommended: 10 min or less.` };
    return { status: 'fail', detail: `admintimeout = ${mins} min, far above a safe threshold.` };
  }
  if (vendor === 'Cisco ASA') {
    const m = text.match(/^ssh timeout\s+(\d+)/im);
    const mins = m ? parseInt(m[1], 10) : 5;
    const how = m ? `ssh timeout = ${mins} min` : 'ssh timeout not set, so the ASA default of 5 min applies';
    if (mins <= 10) return { status: 'pass', detail: how + '.' };
    return { status: 'warn', detail: `${how}. Recommended: 10 min or less.` };
  }
  const vty = pdtCiscoBlocks(text, /^line vty\b/);
  if (!vty.length) {
    const m = text.match(/^\s*exec-timeout\s+(\d+)\s+(\d+)/im);
    if (!m) return { status: 'na', detail: 'No "line vty" section in this file.' };
    vty.push({ head: 'line', body: [m[0].trim()] });
  }
  let worst = 0, never = [], defaulted = 0;
  for (const b of vty) {
    const e = b.body.find(l => /^exec-timeout\s+\d+/.test(l));
    if (!e) { defaulted++; worst = Math.max(worst, 10); continue; }
    const [, mm, ss] = e.match(/^exec-timeout\s+(\d+)(?:\s+(\d+))?/);
    const mins = Number(mm) + Number(ss || 0) / 60;
    if (mins === 0) never.push(b.head.trim()); else worst = Math.max(worst, mins);
  }
  if (never.length) return { status: 'fail', detail: `exec-timeout 0 0 on ${pdtList(never)}, so sessions never time out.` };
  if (worst <= 10) return { status: 'pass', detail: `vty exec-timeout ≤ ${Math.round(worst)} min${defaulted ? ` (${defaulted} vty range(s) on the 10-min IOS default)` : ''}.` };
  return { status: 'warn', detail: `vty exec-timeout = ${Math.round(worst)} min. Recommended: 10 min or less.` };
}

// strong-crypto defaults to enable from FortiOS 6.4. The ASA default SSH cipher
// level (medium) still allows CBC.
function fwCheckStrongCrypto(text, vendor) {
  if (vendor === 'Palo Alto') {
    if (/<min-version>\s*(tls1-2|tls1-3)\s*<\/min-version>/i.test(text))
      return { status: 'pass', detail: 'TLS min-version 1.2+ enforced on SSL/TLS service profile.' };
    if (/<min-version>\s*(tls1-0|sslv3)\s*<\/min-version>/i.test(text))
      return { status: 'warn', detail: 'TLS min-version permits TLS 1.0 / SSLv3. Raise it to TLS 1.2 or higher.' };
    return { status: 'na', detail: 'No SSL/TLS service profile min-version found to evaluate.' };
  }
  if (vendor === 'Fortinet') {
    const g = pdtForti(text).first('system global');
    if (!g) return { status: 'na', detail: 'No system global block found.' };
    const sc = pdtV(g.sets, 'strong-crypto', null);
    const weakTls = pdtVs(g.sets, 'admin-https-ssl-versions').filter(v => /^(tlsv1-0|tlsv1-1|sslv3)$/i.test(v));
    const tlsNote = weakTls.length ? ` Admin HTTPS also accepts ${weakTls.join(', ')}.` : '';
    if (sc != null && !/enable/i.test(sc)) return { status: 'fail', detail: `strong-crypto = ${sc}, so weak ciphers are permitted.${tlsNote}` };
    let note = '';
    if (sc == null) {
      const vm = (extractFirewallVersion(text) || '').match(/^(\d+)\.(\d+)/);
      if (!vm) return { status: 'warn', detail: 'strong-crypto not explicitly set (default in 6.4+ is enable, but explicit is best practice).' };
      const [maj, min] = [Number(vm[1]), Number(vm[2])];
      if (maj < 6 || (maj === 6 && min < 4)) return { status: 'warn', detail: `strong-crypto not set. FortiOS ${vm[0]} may default to disable, so set it explicitly.` };
      note = ' (FortiOS default)';
    }
    if (weakTls.length) return { status: 'warn', detail: `strong-crypto enabled${note}, but admin-https-ssl-versions still lists ${weakTls.join(', ')}. Keep tlsv1-2 and tlsv1-3 only.` };
    return { status: 'pass', detail: `strong-crypto enable${note}, so weak SSL/SSH ciphers are blocked.` };
  }
  if (vendor === 'Cisco ASA') {
    const weak = [];
    if (/^ssh version 1\b/im.test(text)) weak.push('SSH version 1');
    const cipher = (text.match(/^ssh cipher encryption\s+(\S+)/im) || [])[1];
    if (cipher && /^(all|low)$/i.test(cipher)) weak.push(`ssh cipher encryption ${cipher}`);
    const sslVer = (text.match(/^ssl server-version\s+(\S+)/im) || [])[1];
    if (sslVer && /^(any|sslv3|tlsv1|tlsv1\.1)$/i.test(sslVer)) weak.push(`ssl server-version ${sslVer}`);
    if (weak.length) return { status: 'fail', detail: `Weak management crypto: ${weak.join(' · ')}.` };
    if (cipher && /^(high|fips)$/i.test(cipher)) return { status: 'pass', detail: `ssh cipher encryption ${cipher}${sslVer ? `, ssl server-version ${sslVer}` : ''}.` };
    return { status: 'warn', detail: 'SSH cipher level not set. The ASA default ("medium") still allows CBC ciphers. Set "ssh cipher encryption high".' };
  }
  if (/^ip ssh version 1\b/im.test(text)) return { status: 'fail', detail: 'SSH version 1 allowed (ip ssh version 1).' };
  const alg = text.match(/^ip ssh server algorithm encryption\s+(.+)$/im);
  if (alg) {
    const weak = alg[1].trim().split(/\s+/).filter(a => /cbc|3des/i.test(a));
    if (weak.length) return { status: 'warn', detail: `SSH still offers ${weak.join(', ')}. Keep AES-CTR/GCM only.` };
    return { status: 'pass', detail: 'SSH server algorithm explicitly restricted to AES.' };
  }
  if (/ip ssh version 2/i.test(text)) {
    return { status: 'warn', detail: 'SSH v2 enforced but no explicit cipher restriction.' };
  }
  return { status: 'na', detail: 'No crypto enforcement directive recognised.' };
}

// A trusthost of 0.0.0.0 0.0.0.0 is no restriction. FortiOS ignores it once a real one is set.
function fwCheckAdminTrustedHosts(text, vendor) {
  if (vendor === 'Palo Alto') {
    const doc = pdtPanosDoc(text);
    const ents = doc ? [...doc.querySelectorAll('deviceconfig > system > permitted-ip > entry')].map(e => e.getAttribute('name')) : [];
    const open = ents.filter(n => /^(0\.0\.0\.0\/0|::\/0)$/.test(n));
    const loose = doc ? [...doc.querySelectorAll('interface-management-profile > entry')].filter(e =>
      ['https', 'ssh', 'http', 'telnet'].some(k => /^yes$/i.test(pdtXmlText(e, ':scope > ' + k))) &&
      !e.querySelector(':scope > permitted-ip > entry')).map(e => `"${e.getAttribute('name')}"`) : [];
    if (open.length) return { status: 'fail', detail: `permitted-ip includes ${open.join(', ')}, so the management port is reachable from any source.` };
    if (!ents.length) return { status: 'fail', detail: 'No permitted-ip management ACL, so management is reachable from any source.' };
    if (loose.length) return { status: 'warn', detail: `Management port restricted to ${pdtList(ents, 3)}, but interface management profile ${pdtList(loose)} allows admin access without a permitted-ip list.` };
    return { status: 'pass', detail: `Management access restricted via permitted-ip list (${pdtList(ents, 3)}).` };
  }
  if (vendor === 'Fortinet') {
    const admins = pdtForti(text).edits('system admin');
    if (!admins.length) return { status: 'na', detail: 'No admin accounts defined in this config slice.' };
    const without = [];
    for (const { e } of admins) {
      const vals = Object.keys(e.sets).filter(k => /^(ip6-)?trusthost\d+$/.test(k)).map(k => pdtVs(e.sets, k).join(' '));
      const real = vals.some(v => v && !/^0\.0\.0\.0\s+0\.0\.0\.0$/.test(v) && !/^0\.0\.0\.0\/0$/.test(v) && !/^::\/0$/.test(v));
      if (!real) without.push(e.id);
    }
    const withTrust = admins.length - without.length;
    if (!without.length) return { status: 'pass', detail: `All ${admins.length} admin account(s) have trusted hosts configured.` };
    if (withTrust > 0) return { status: 'warn', detail: `${withTrust} of ${admins.length} admin(s) have trusted hosts. ${pdtList(without.map(n => `"${n}"`))} can be reached from anywhere.` };
    return { status: 'fail', detail: `None of the ${admins.length} admin account(s) have trusted hosts configured, so the management plane is reachable from any address.` };
  }
  if (vendor === 'Cisco ASA') {
    const src = [...text.matchAll(/^(ssh|http|telnet)\s+(\d+\.\d+\.\d+\.\d+)\s+(\d+\.\d+\.\d+\.\d+)\s+(\S+)/gim)]
      .map(m => ({ proto: m[1].toLowerCase(), net: m[2] + ' ' + m[3], ifc: m[4], prefix: PdtIp.prefixOfMask(m[3]) }));
    if (!src.length) return { status: 'pass', detail: 'No SSH, ASDM or Telnet management sources configured, so remote management is not reachable.' };
    const open = src.filter(s => s.prefix === 0);
    if (open.length) return { status: 'fail', detail: `Management allowed from any address: ${pdtList(open.map(s => `${s.proto} 0.0.0.0 0.0.0.0 on ${s.ifc}`), 3)}.` };
    const wide = src.filter(s => s.prefix != null && s.prefix <= 16);
    if (wide.length) return { status: 'warn', detail: `Management allowed from broad networks: ${pdtList(wide.map(s => `${s.proto} ${s.net} on ${s.ifc}`), 3)}.` };
    return { status: 'pass', detail: `Management access limited to ${src.length} source network(s): ${pdtList(src.map(s => `${s.proto} ${s.net} (${s.ifc})`), 3)}.` };
  }
  const vty = pdtCiscoBlocks(text, /^line vty\b/);
  if (!vty.length) {
    if (/^\s*access-class\s+\S+\s+in/im.test(text)) return { status: 'pass', detail: 'VTY lines have an access-class, so the management plane is ACL-restricted.' };
    return { status: 'na', detail: 'No "line vty" section in this file.' };
  }
  const missing = vty.filter(b => !b.body.some(l => /^(?:ipv6 )?access-class\s+\S+\s+in\b/i.test(l))).map(b => b.head.trim());
  if (missing.length === vty.length) return { status: 'fail', detail: 'No access-class on VTY lines, so management may be reachable from any source.' };
  if (missing.length) return { status: 'warn', detail: `${pdtList(missing)} ha${missing.length === 1 ? 's' : 've'} no access-class and can be reached from any source.` };
  return { status: 'pass', detail: 'VTY lines have an access-class, so the management plane is ACL-restricted.' };
}

// A server definition is not enough: an admin account has to log in through it.
// show full-configuration prints empty radius and tacacs+ blocks.
function fwCheckAuthentication(text, vendor) {
  if (vendor === 'Palo Alto') {
    const doc = pdtPanosDoc(text);
    if (doc) {
      const kinds = { radius: 'RADIUS', tacplus: 'TACACS+', ldap: 'LDAP', kerberos: 'Kerberos', 'saml-idp': 'SAML' };
      const labels = [...new Set(Object.keys(kinds).filter(k => doc.querySelector(`server-profile > ${k} > entry`)).map(k => kinds[k]))];
      const used = [pdtXmlText(doc, 'deviceconfig > system > authentication-profile'),
        ...[...doc.querySelectorAll('mgt-config > users > entry > authentication-profile')].map(n => (n.textContent || '').trim())].filter(Boolean);
      if (labels.length && used.length) return { status: 'pass', detail: `Administrators authenticate via ${labels.join(', ')} (authentication profile ${pdtList([...new Set(used)].map(n => `"${n}"`))}).` };
      if (labels.length) return { status: 'warn', detail: `${labels.join(', ')} server profile configured, but neither the management authentication setting nor any admin account uses it. Admins log in with local accounts.` };
      return { status: 'fail', detail: 'No external AAA server profile found. Admins are local only.' };
    }
    if (/<tacplus>|<radius>|<ldap>|<kerberos>|<saml-idp>/i.test(text) || /<authentication-profile>/i.test(text))
      return { status: 'pass', detail: 'PAN-OS external authentication (RADIUS/TACACS+/LDAP/SAML) configured.' };
    return { status: 'warn', detail: 'No external AAA server profile found. Admins may be local only.' };
  }
  if (vendor === 'Fortinet') {
    const F = pdtForti(text);
    const labels = [];
    [['user radius', 'RADIUS'], ['user tacacs+', 'TACACS+'], ['user ldap', 'LDAP']].forEach(([cfg, label]) => {
      if (F.edits(cfg).some(({ e }) => pdtV(e.sets, 'server', ''))) labels.push(label);
    });
    if (F.get('system saml').some(({ node }) => pdtV(node.sets, 'status', 'disable') === 'enable')) labels.push('SAML SSO');
    const admins = F.edits('system admin');
    const remote = admins.filter(({ e }) => pdtV(e.sets, 'remote-auth', 'disable') === 'enable' || pdtV(e.sets, 'wildcard', 'disable') === 'enable').map(({ e }) => `"${e.id}"`);
    if (!admins.length && !labels.length) return { status: 'na', detail: 'No admin accounts or authentication servers in this file.' };
    if (labels.length && remote.length)
      return { status: 'pass', detail: `Centralised authentication configured (${labels.join(', ')}) and used by admin ${pdtList(remote, 3)}; ${admins.length - remote.length} local admin account(s).` };
    if (labels.length) return { status: 'warn', detail: `${labels.join(', ')} server defined, but no admin account uses remote authentication. Admins log in with local accounts.` };
    if (remote.length) return { status: 'warn', detail: `Admin ${pdtList(remote, 3)} set to remote authentication, but no RADIUS/TACACS+/LDAP server is defined in this file.` };
    return { status: 'fail', detail: 'No centralised authentication configured. Only local accounts are used.' };
  }
  if (vendor === 'Cisco ASA') {
    const groups = {};
    for (const m of text.matchAll(/^aaa-server\s+(\S+)\s+protocol\s+(\S+)/gim)) groups[m[1]] = m[2].toLowerCase();
    const remoteGroups = Object.keys(groups).filter(g => /tacacs|radius|ldap|kerberos|sdi/.test(groups[g]));
    const auth = [...text.matchAll(/^aaa authentication\s+(ssh|http|telnet|serial|enable)\s+console\s+(\S+)/gim)];
    const used = auth.filter(m => remoteGroups.includes(m[2]));
    if (used.length) return { status: 'pass', detail: `Centralised authentication configured: ${pdtList([...new Set(used.map(m => `${m[1]} → ${m[2]} (${groups[m[2]].toUpperCase()})`))], 4)}.` };
    if (remoteGroups.length) return { status: 'warn', detail: `AAA server group ${pdtList(remoteGroups)} defined, but management logins (aaa authentication ... console) do not use it.` };
    if (auth.length) return { status: 'warn', detail: 'AAA configured but uses LOCAL only, with no central TACACS+ or RADIUS.' };
    return { status: 'fail', detail: 'No centralised authentication configured. Only local accounts are used.' };
  }
  if (!/^aaa new-model\b/im.test(text)) return { status: 'fail', detail: 'AAA not enabled (no "aaa new-model"). VTY logins use line passwords or local accounts.' };
  const lists = [...text.matchAll(/^aaa authentication login\s+(\S+)\s+(.+)$/gim)].map(m => ({ name: m[1], methods: m[2] }));
  const vty = pdtCiscoBlocks(text, /^line vty\b/);
  const vtyLists = vty.length ? vty.map(b => ((b.body.find(l => /^login authentication\s+\S+/.test(l)) || '').split(/\s+/)[2]) || 'default') : ['default'];
  const central = lists.filter(l => /\bgroup\b/i.test(l.methods));
  const used = central.filter(l => vtyLists.includes(l.name));
  const localVty = vty.filter((b, i) => !central.some(l => l.name === vtyLists[i])).map(b => b.head.trim());
  if (used.length && !localVty.length) return { status: 'pass', detail: `VTY logins authenticate via ${pdtList(used.map(l => `${l.name}: ${l.methods.trim()}`), 3)}.` };
  if (used.length) return { status: 'warn', detail: `Some VTY lines use a server group (${pdtList(used.map(l => l.name))}), but ${pdtList(localVty)} log in with local accounts only.` };
  if (central.length) return { status: 'warn', detail: `Method list ${pdtList(central.map(l => l.name))} uses a server group, but the VTY lines do not use it.` };
  if (lists.length) return { status: 'warn', detail: 'AAA configured but uses LOCAL only, with no central TACACS+ or RADIUS.' };
  return { status: 'fail', detail: 'No centralised authentication configured. Only local accounts are used.' };
}

// Permit rules should log allowed traffic.
function fwCheckUnloggedPermit(rules) {
  const active = activeRules(rules);
  if (!active.length) return { status: 'na', detail: 'No rules parsed.' };
  const permits = active.filter(r => r.action === 'permit');
  if (!permits.length) return { status: 'na', detail: 'No permit rules to evaluate.' };
  const unlogged = permits.filter(r => !r.log);
  if (!unlogged.length) return { status: 'pass', detail: 'All permit rules log.' };
  const utmOnly = unlogged.filter(r => r.logtraffic === 'utm').length;
  const hint = utmOnly ? ` ${utmOnly} use "Security events" logging (logtraffic utm) without a security profile, which records nothing for allowed traffic.` : '';
  if (unlogged.length === permits.length)
    return { status: 'warn', detail: `None of the ${unlogged.length} permit rule(s) log traffic. First: ${pdtRuleRef(unlogged[0])}.${hint}` };
  return { status: 'warn', detail: `${unlogged.length} of ${permits.length} permit rule(s) don't log traffic. First: ${pdtRuleRef(unlogged[0])}.${hint}` };
}

const FIREWALL_CHECKS = [
  { id: 'fw-default-deny',     name: 'Default Deny Policy',           severity: 'crit', run: (text, rules, vendor) => fwCheckDefaultDeny(rules, text, vendor) },
  { id: 'fw-allow-any',        name: 'Permit Any-Any Rules',          severity: 'crit', run: (text, rules, vendor) => fwCheckAllowAny(rules) },
  { id: 'fw-wide-srcdst',      name: 'Wide Source/Destination',       severity: 'warn', run: (text, rules, vendor) => fwCheckWideSrcDst(rules) },
  { id: 'fw-any-service',      name: 'Any/IP Service in Permits',     severity: 'warn', run: (text, rules, vendor) => fwCheckAnyService(rules) },
  { id: 'fw-least-privilege',  name: 'Explicit Least-Privilege Rules', severity: 'crit', run: (text, rules, vendor) => fwCheckLeastPrivilege(rules) },
  { id: 'fw-anti-spoofing',    name: 'Anti-Spoofing / Egress Filtering (RPF)', severity: 'crit', run: (text, rules, vendor) => fwCheckAntiSpoofing(text, vendor) },
  { id: 'fw-insecure-mgmt',    name: 'Insecure Mgmt Protocols',       severity: 'crit', run: (text, rules, vendor) => fwCheckInsecureProtocols(text, vendor) },
  { id: 'fw-syslog',           name: 'Syslog / FortiAnalyzer',        severity: 'warn', run: (text, rules, vendor) => fwCheckSyslog(text, vendor) },
  { id: 'fw-auth',             name: 'Authentication (AAA)',          severity: 'crit', run: (text, rules, vendor) => fwCheckAuthentication(text, vendor) },
  { id: 'fw-admin-timeout',    name: 'Admin Session Timeout',         severity: 'warn', run: (text, rules, vendor) => fwCheckAdminTimeout(text, vendor) },
  { id: 'fw-strong-crypto',    name: 'Strong Cryptography',           severity: 'warn', run: (text, rules, vendor) => fwCheckStrongCrypto(text, vendor) },
  { id: 'fw-trusted-hosts',    name: 'Admin Trusted Hosts / Mgmt ACL', severity: 'crit', run: (text, rules, vendor) => fwCheckAdminTrustedHosts(text, vendor) },
  { id: 'fw-unlogged-permit',  name: 'Logging on Permit Rules',       severity: 'info', run: (text, rules, vendor) => fwCheckUnloggedPermit(rules) },
  { id: 'fw-unused-rules',     name: 'Unused Rules (Zero Hits)',      severity: 'info', run: (text, rules, vendor) => fwCheckUnusedRules(rules) }
];

// Unsupported vendors get N/A on every check rather than a misleading pass.
function auditFirewallConfig(filename, text) {
  const vendor   = detectFirewallVendor(text);
  const hostname = extractFirewallHostname(text);
  const model    = extractFirewallModel(text);
  const version  = extractFirewallVersion(text);
  const rules    = parseFirewallRules(text, vendor);
  const FW_SUPPORTED = ['Fortinet', 'Palo Alto', 'Cisco ASA', 'Cisco IOS'];
  const results  = FW_SUPPORTED.includes(vendor)
    ? FIREWALL_CHECKS.map(c => ({
        id: c.id, name: c.name, severity: c.severity,
        ...c.run(text, rules, vendor)
      }))
    : FIREWALL_CHECKS.map(c => ({
        id: c.id, name: c.name, severity: c.severity, status: 'na',
        detail: `Not analysed: ${vendor === 'Unknown' ? 'file format not recognised' : vendor + ' is not supported yet'}. Supported: FortiGate, Palo Alto PAN-OS, Cisco ASA / IOS.`
      }));
  const stats = {
    pass: results.filter(r => r.status === 'pass').length,
    fail: results.filter(r => r.status === 'fail').length,
    warn: results.filter(r => r.status === 'warn').length,
    na:   results.filter(r => r.status === 'na').length
  };
  const meta = rules.meta || {};
  const isForti = vendor === 'Fortinet';
  const dis = rules.filter(r => r.disabled).length;
  const extra = [];
  if ((meta.unresolved || []).length) extra.push(`${meta.unresolved.length} object(s) not defined in the file: ${pdtList(meta.unresolved, 4)}`);
  if ((meta.unboundAcls || []).length) extra.push(`${meta.unboundAcls.length} ACL(s) not applied to an interface were not assessed: ${pdtList(meta.unboundAcls, 4)}`);
  const diag = {
    vendor, model, version,
    policyCount: rules.length,
    disabledCount: dis,
    hasSystemGlobal: /^[ \t]*config system global\b/im.test(text),
    hasSystemAdmin: /^[ \t]*config system admin\b/im.test(text),
    vdom: /^\s*config vdom\b/im.test(text),
    withHits: rules.filter(r => r.hitcnt != null).length,
    unresolved: meta.unresolved || [],
    note: (isForti
      ? (rules.length ? `Parsed ${rules.length} FortiGate policies (${dis} disabled).`
                      : 'FortiGate detected but no policies parsed. Check the config contains a "config firewall policy" block.')
      : vendor === 'Palo Alto'
        ? (rules.length ? `Parsed ${rules.length} PAN-OS security rules (${dis} disabled). Hit counts aren't present in the config XML.`
                        : 'Palo Alto detected but no security rules parsed. Verify the XML contains a rulebase/security/rules section.')
        : (vendor === 'Cisco ASA' || vendor === 'Cisco IOS')
          ? (rules.length ? `Parsed ${rules.length} ${vendor} access-list entries (${dis} inactive).`
                          : `${vendor} detected but no extended access-list entries parsed.`)
          : `Detected as ${vendor}. Supported: FortiGate, Palo Alto PAN-OS, Cisco ASA / IOS.`)
      + (extra.length ? ' ' + extra.join('. ') + '.' : '')
  };
  return {
    filename,
    hostname: hostname || filename.replace(/\.(txt|cfg|conf|log|xml)$/i, ''),
    vendor, model, version,
    rules, results, stats, diag, text
  };
}
