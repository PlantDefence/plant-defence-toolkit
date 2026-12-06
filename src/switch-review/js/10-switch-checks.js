// Switch Review: vendor detection, configuration parsing and the 12 checks.

// Detects the vendor from the file content. Most specific patterns first.
function detectSwitchVendor(text) {
  const setLines = (text.match(/^set (system|interfaces|protocols|vlans|snmp|chassis|version|routing-options|groups|apply-groups)\b/gm) || []).length;
  if (setLines >= 3) return 'Juniper Junos';
  if (/^(system|interfaces|vlans|protocols)\s*\{/m.test(text) && /^\s*host-name\s+\S+;/m.test(text)) return 'Juniper Junos';
  if (/\bArista\b|^! device: [^\n]*EOS-|^! Command: show running-config/im.test(text)) return 'Arista EOS';
  if (/Cisco Nexus|\bNX-OS\b|^!Command: show running-config|^feature (ssh|telnet|interface-vlan|nxapi|lacp|vpc|bgp|ospf)\b/im.test(text)) return 'Cisco NX-OS';
  if (/Hirschmann|\bHiOS\b|GREYHOUND|\bBOBCAT\b|^!?\s*System Description\s+"[^"]*?(?:Hirschmann|GRS\d|BRS\d|RSP|EAGLE|MACH\d)/im.test(text)) return 'Hirschmann HiOS';
  if (/Emerson|DeltaV|\bRM\d{2,3}[-\s]?(?:Base|Module|RP|LP)|\bDSS-\d/i.test(text)) return 'Emerson DeltaV';
  if (/Cisco IOS Software|Cisco IOS XE Software|Cisco Internetwork Operating|cisco\s+(?:WS-C|C\d{4})|Cisco\s+Catalyst|^Current configuration : \d+ bytes/im.test(text)) return 'Cisco IOS';
  if (/aruba|^module \d+ type|HP_Aruba|HP-Aruba|ProCurve|Configuration Editor; Created on release|^sysname /im.test(text)) return 'HPE Aruba';
  if (/^enable secret|^service password-encryption|^line vty/m.test(text)) return 'Cisco IOS';
  return 'Unknown';
}

// Vendors whose configurations are analysed. Others are listed with N/A on every check.
const SW_SUPPORTED = ['Cisco IOS', 'Arista EOS', 'Juniper Junos'];
const SW_SUPPORTED_TEXT = 'Supported: Cisco IOS / IOS-XE, Arista EOS and Juniper Junos (display set).';

// Hostname, version and model come from the configuration or from show version output in the same file.
function extractSwitchHostname(text, vendor) {
  let m;
  if (vendor === 'Juniper Junos') {
    m = text.match(/^set (?:groups \S+ )?system host-name "?([^"\s]+)"?/m) || text.match(/^\s*host-name\s+"?([^";\s]+)"?;/m);
    return m ? m[1] : null;
  }
  if (vendor === 'Hirschmann HiOS' || vendor === 'Emerson DeltaV') {
    m = text.match(/!\s*System Name\s+"([^"]+)"/i) || text.match(/^\s*system\s+name\s+"?([^"\s]+)"?/im);
    if (m) return m[1];
  }
  m = text.match(/^\s*hostname "?([^"\s]+)"?/m) || text.match(/^\s*sysname (\S+)/m) || text.match(/^switchname (\S+)/m);
  return m ? m[1] : null;
}

function extractSwitchVersion(text, vendor) {
  let m;
  if (vendor === 'Cisco IOS') {
    m = text.match(/Cisco IOS[ -]XE Software,?[^\n]*?Version ([^\s,]+)/i) || text.match(/Cisco IOS Software[^\n]*?Version ([^\s,]+)/i) || text.match(/^version (\S+)/m);
    return m ? m[1] : '';
  }
  if (vendor === 'Arista EOS') {
    m = text.match(/^! device: \S+ \([^,)]*,\s*EOS-([^)\s]+)\)/m) || text.match(/Software image version:\s*(\S+)/i);
    return m ? 'EOS ' + m[1] : '';
  }
  if (vendor === 'Juniper Junos') {
    m = text.match(/^set version "?([^"\s]+)"?/m) || text.match(/^version "?([^";\s]+)"?;/m) || text.match(/^Junos:\s*(\S+)/m);
    return m ? 'Junos ' + m[1] : '';
  }
  if (vendor === 'Hirschmann HiOS') {
    m = text.match(/!?\s*System Software,\s*Version\s*:?\s*(\S+)/i) || text.match(/\bHiOS[- ]?(?:2A|2S|2E)?[- ]?v?(\d+\.\d+\.\d+)/i);
    if (m) return 'HiOS ' + m[1].replace(/[;,"]+$/, '');
  }
  m = text.match(/^\s*version (\S+)/m);
  return m ? m[1].replace(/[;,]$/, '') : '';
}

function extractSwitchModel(text, vendor) {
  let m;
  if (vendor === 'Cisco IOS' || vendor === 'Cisco NX-OS') {
    m = text.match(/^[\s!]*Model\s+(?:[Nn]umber|ID)\s*:\s*(\S+)/m);
    if (m) return cleanCiscoModel(m[1].replace(/[,;]+$/, ''));
    m = text.match(/\bcisco\s+(WS-C[\w-]+|C\d{4}[\w-]*|IE-\d{4}[\w-]*)\s/i);
    if (m) return cleanCiscoModel(m[1]);
    m = text.match(/Cisco IOS Software,?\s+(C\d{4}[\w-]*)\s+Software/i);
    if (m) return cleanCiscoModel(m[1]);
    m = text.match(/Cisco\s+(Catalyst\s+\d+(?:\s+\d+[A-Z]+)?)/i);
    return m ? m[1].trim() : '';
  }
  if (vendor === 'Arista EOS') {
    m = text.match(/^! device: \S+ \(([^,)]+)/m) || text.match(/^Arista (DCS-\S+|CCS-\S+)/m);
    return m ? m[1].trim() : '';
  }
  if (vendor === 'Juniper Junos') {
    m = text.match(/^Model:\s*(\S+)/m);
    return m ? m[1] : '';
  }
  if (vendor === 'Hirschmann HiOS') {
    m = text.match(/System Description\s+"([^"]+)"/i);
    if (m) {
      const sub = m[1].match(/(GREYHOUND\s+GRS\d+\S*|GRS\d+\S*|BOBCAT\s+BRS\d+\S*|BRS\d+\S*|RSP\S*|EAGLE\d*\S*|MACH\d+\S*|RS\d+\S*)/i);
      return sub ? sub[1].replace(/\s+/g, ' ').trim() : m[1].replace(/^Hirschmann\s+/i, '').trim();
    }
    return '';
  }
  m = text.match(/^\s*Model\s*:\s*(\S+)/im);
  return m ? m[1] : '';
}

function cleanCiscoModel(raw) {
  if (!raw) return raw;
  const ws = raw.match(/^WS-C(\d+[A-Z]*)-?(.+)?$/i);
  if (ws) return `Catalyst ${ws[1]}${ws[2] ? ' ' + ws[2] : ''}`.trim();
  const bare = raw.match(/^C(\d{4})(?:-?(.+))?$/);
  if (bare && parseInt(bare[1], 10) < 9000) return `Catalyst ${bare[1]}${bare[2] ? ' ' + bare[2] : ''}`.trim();
  return raw;
}

function swList(items, max = 5) {
  const a = [...items];
  return a.length <= max ? a.join(', ') : `${a.slice(0, max).join(', ')} and ${a.length - max} more`;
}
function swPlural(n, one, many) { return `${n} ${n === 1 ? one : (many || one + 's')}`; }
// Short interface names for the results (GigabitEthernet1/0/5 becomes Gi1/0/5).
function swShortIf(n) {
  return n.replace(/^GigabitEthernet/i, 'Gi').replace(/^FastEthernet/i, 'Fa').replace(/^TenGigabitEthernet/i, 'Te')
    .replace(/^TwoGigabitEthernet/i, 'Tw').replace(/^FiveGigabitEthernet/i, 'Fi').replace(/^TwentyFiveGigE/i, 'Twe')
    .replace(/^FortyGigabitEthernet/i, 'Fo').replace(/^HundredGigE/i, 'Hu').replace(/^Port-channel/i, 'Po').replace(/^Ethernet/, 'Et');
}
function swMinutes(sec) {
  if (sec === 0) return 'never';
  const m = Math.floor(sec / 60), s = sec % 60;
  return s ? `${m} min ${s} s` : `${m} min`;
}
function swExpandVlans(list) {
  const out = [];
  String(list).split(',').forEach(part => {
    const r = part.trim().match(/^(\d+)(?:-(\d+))?$/);
    if (!r) return;
    const a = +r[1], b = r[2] ? +r[2] : a;
    if (b < a || b - a > 4094) return;
    for (let v = a; v <= b; v++) if (v >= 1 && v <= 4094) out.push(v);
  });
  return out;
}
function swUnquote(s) { return String(s || '').replace(/^"(.*)"$/, '$1'); }
const swPass = detail => ({ status: 'pass', detail });
const swFail = detail => ({ status: 'fail', detail });
const swWarn = detail => ({ status: 'warn', detail });
const swNa   = detail => ({ status: 'na', detail });
// The worst status wins: fail, then warn, then pass.
function swCombine(parts, passDetail) {
  const fails = parts.filter(p => p.s === 'fail'), warns = parts.filter(p => p.s === 'warn');
  if (fails.length) return swFail([...fails, ...warns].map(p => p.t).join(' '));
  if (warns.length) return swWarn(warns.map(p => p.t).join(' '));
  return swPass(passDetail);
}

// Keep only the running-config when show output precedes it.
function swConfigSection(text, vendor) {
  const start = vendor === 'Arista EOS'
    ? text.search(/^! Command: show running-config/m)
    : text.search(/^(Building configuration\.\.\.|Current configuration : \d+ bytes)/m);
  return start > 0 ? text.slice(start) : text;
}

// Banner text can look like commands, so banners are cut out before parsing.
function swStripBanners(text, vendor) {
  const lines = text.split(/\r?\n/), out = [], banners = [];
  for (let i = 0; i < lines.length; i++) {
    const m = /^banner (motd|login|exec|incoming|slip-ppp|prompt-timeout|config-save)\b\s?(.*)$/i.exec(lines[i]);
    if (!m) { out.push(lines[i]); continue; }
    const type = m[1].toLowerCase(), rest = m[2];
    let body = '';
    if (rest === '' || vendor === 'Arista EOS') {
      if (rest) body = rest + '\n';
      while (++i < lines.length && !/^EOF\s*$/.test(lines[i])) body += lines[i] + '\n';
    } else {
      const delim = rest.startsWith('^C') ? '^C' : rest[0];
      const after = rest.slice(delim.length);
      const end = after.indexOf(delim);
      if (end >= 0) body = after.slice(0, end);
      else {
        body = after + '\n';
        while (++i < lines.length) {
          const k = lines[i].indexOf(delim);
          if (k >= 0) { body += lines[i].slice(0, k); break; }
          body += lines[i] + '\n';
        }
      }
    }
    banners.push({ type, text: body.trim() });
    out.push('banner ' + type);
  }
  return { text: out.join('\n'), banners };
}

// Cisco IOS and Arista EOS: a line at the left margin starts a block, indented lines belong to it.
function swParseIosLike(text, vendor) {
  const section = swConfigSection(text, vendor);
  const { text: clean, banners } = swStripBanners(section, vendor);
  const blocks = [];
  let cur = null;
  for (const raw of clean.split(/\r?\n/)) {
    const line = raw.replace(/\s+$/, '');
    if (!line.trim()) continue;
    if (/^\S/.test(line)) {
      if (line.startsWith('!')) { cur = null; continue; }
      cur = { head: line.trim(), body: [] };
      blocks.push(cur);
      continue;
    }
    const t = line.trim();
    if (cur && !t.startsWith('!')) cur.body.push(t);
  }
  const globals = blocks.map(b => b.head);
  const has = re => globals.some(g => re.test(g));
  const find = re => { for (const g of globals) { const m = re.exec(g); if (m) return m; } return null; };
  const all = re => globals.map(g => re.exec(g)).filter(Boolean);
  const block = re => blocks.filter(b => re.test(b.head));

  const isArista = vendor === 'Arista EOS';
  const physRe = isArista ? /^Ethernet\d/ : /^(FastEthernet|GigabitEthernet|TwoGigabitEthernet|FiveGigabitEthernet|TenGigabitEthernet|TwentyFiveGigE|FortyGigabitEthernet|HundredGigE|Ethernet)\d/i;
  const lagRe = /^Port-?channel\d+$/i;
  const switchCfg = isArista || blocks.some(b => b.body.some(l => /^switchport\b/.test(l))) || has(/^vlan \d/) || has(/^interface Vlan\d+$/i);
  const ifaces = block(/^interface \S+/i).map(b => {
    const name = b.head.replace(/^interface\s+/i, '');
    const L = b.body;
    const shut = L.includes('shutdown');
    const phys = physRe.test(name) && (isArista || name.includes('/')), lag = lagRe.test(name);
    const svi = /^Vlan(\d+)$/i.exec(name);
    const explicitL2 = L.some(l => /^switchport\b/.test(l));
    const routed = L.includes('no switchport') || L.some(l => /^(ip )?vrf forwarding\b/.test(l))
      || (!isArista && !explicitL2 && L.some(l => /^ip address \d/.test(l)));
    const trunk = L.some(l => /^switchport mode trunk\b/.test(l));
    const member = L.some(l => /^channel-group \d+/.test(l));
    const acc = L.map(l => /^switchport access vlan (\d+)$/.exec(l)).find(Boolean);
    const voice = L.map(l => /^switchport voice vlan (\d+)$/.exec(l)).find(Boolean);
    const access = switchCfg && (phys || lag) && !routed && !trunk && !member;
    const sviIp = !!svi && L.some(l => /^ip address \d/.test(l));
    return { name, shut, svi: svi ? +svi[1] : null, sviIp, access, accessVlan: acc ? +acc[1] : 1, implicitVlan: !acc,
             voiceVlan: voice ? +voice[1] : null, routed, trunk, phys, lag };
  });
  const lines = block(/^line (con|console|vty|aux)\b/i).map(b => ({
    name: b.head, kind: /^line (con|console)/i.test(b.head) ? 'con' : /^line vty/i.test(b.head) ? 'vty' : 'aux', body: b.body
  }));
  return { vendor, text, blocks, globals, has, find, all, block, ifaces, lines, banners, switchCfg };
}

// Statements in applied groups count; deactivated statements do not.
function swParseJunos(text) {
  const sets = [], deact = [];
  text.split(/\r?\n/).forEach(raw => {
    const l = raw.trim(); let m;
    if ((m = /^set (.+)$/.exec(l))) sets.push(m[1]);
    else if ((m = /^deactivate (.+)$/.exec(l))) deact.push(m[1]);
  });
  const inactive = p => deact.some(d => p === d || p.startsWith(d + ' '));
  const applied = new Set(sets.map(s => /^apply-groups (.+)$/.exec(s)).filter(Boolean).map(m => swUnquote(m[1])));
  const lines = [];
  let fromGroups = 0, skipped = 0;
  sets.forEach(s => {
    if (inactive(s)) { skipped++; return; }
    if (/^apply-groups /.test(s)) return;
    const g = /^groups (\S+) (.+)$/.exec(s);
    if (g) {
      const name = swUnquote(g[1]);
      if (applied.has(name) || (applied.has('${node}') && /^node\d+$/.test(name))) { lines.push(g[2]); fromGroups++; }
      return;
    }
    lines.push(s);
  });
  const has = re => lines.some(l => re.test(l));
  const all = re => lines.map(l => re.exec(l)).filter(Boolean);
  return { vendor: 'Juniper Junos', text, lines, has, all, setCount: sets.length, deactivated: skipped, fromGroups };
}

// 1. Idle timeout. IOS defaults to 10 minutes; EOS and Junos have no timeout unless one is set.
function swCheckIdleTimeout(c) {
  if (c.vendor === 'Juniper Junos') {
    const classT = {};
    c.all(/^system login class (\S+) idle-timeout (\d+)/).forEach(m => { classT[swUnquote(m[1])] = +m[2]; });
    const users = c.all(/^system login user (\S+) class (\S+)/).map(m => ({ user: swUnquote(m[1]), cls: swUnquote(m[2]) }));
    if (!users.length) {
      const vals = Object.values(classT);
      if (!vals.length) return swFail('No login class has an idle-timeout. Junos sessions never time out by default.');
      const max = Math.max(...vals);
      return max > 10 ? swWarn(`Login classes time out after up to ${max} min. Use 10 minutes or less.`) : swPass(`Login classes time out within ${max} min.`);
    }
    const none = users.filter(u => classT[u.cls] == null);
    const long = users.filter(u => classT[u.cls] > 10);
    if (none.length) return swFail(`${swPlural(none.length, 'user')} without an idle timeout: ${swList(none.map(u => `${u.user} (class ${u.cls})`), 4)}. Junos has no idle timeout by default, and the built-in classes cannot take one. Use a custom login class with idle-timeout 10.`);
    if (long.length) return swWarn(`${swPlural(long.length, 'user')} ${long.length === 1 ? 'times' : 'time'} out after more than 10 minutes: ${swList(long.map(u => `${u.user} (${classT[u.cls]} min)`), 4)}.`);
    return swPass(`All ${swPlural(users.length, 'local user')} time out within ${Math.max(...users.map(u => classT[u.cls]))} min.`);
  }
  if (c.vendor === 'Arista EOS') {
    const get = re => { const b = c.block(re)[0]; if (!b) return null; const m = b.body.map(l => /^idle-timeout (\d+)/.exec(l)).find(Boolean); return m ? +m[1] : null; };
    const items = [['SSH', get(/^management ssh$/)], ['console', get(/^management console$/)]];
    const never = items.filter(([, v]) => !v), long = items.filter(([, v]) => v > 10);
    const who = never.map(([k]) => k).join(' and ');
    if (never.length) return swFail(`${who.charAt(0).toUpperCase() + who.slice(1)} sessions never time out (idle-timeout 0 or not set; the EOS default is 0). Set idle-timeout 10 under ${never.map(([k]) => 'management ' + k.toLowerCase()).join(' and ')}.`);
    if (long.length) return swWarn(`${long.map(([k, v]) => `${k === 'SSH' ? 'SSH' : 'The console'} times out after ${v} min`).join('; ')}. Use 10 minutes or less.`);
    return swPass(`SSH and console sessions time out within 10 minutes (SSH ${items[0][1]} min, console ${items[1][1]} min).`);
  }
  const lines = c.lines.filter(l => !(l.body.includes('transport input none') && l.kind !== 'con') && !(l.kind === 'aux' && l.body.includes('no exec')));
  if (!c.lines.length) return swNa('No line con or line vty blocks in the file, so the idle timeout cannot be read.');
  if (!lines.length) return swPass('No console or remote line accepts logins.');
  const v = lines.map(l => {
    const m = l.body.map(x => /^exec-timeout (\d+)(?:\s+(\d+))?/.exec(x)).find(Boolean);
    return { name: l.name, sec: m ? (+m[1]) * 60 + (+(m[2] || 0)) : 600, def: !m };
  });
  const never = v.filter(x => x.sec === 0), long = v.filter(x => x.sec > 600);
  if (never.length) return swFail(`Sessions never time out on ${swList(never.map(x => x.name), 4)} (exec-timeout 0 0). Set exec-timeout 10 0 or lower.`);
  if (long.length) return swWarn(`${swList(long.map(x => `${x.name} times out after ${swMinutes(x.sec)}`), 4)}. Use 10 minutes or less.`);
  return swPass(`All console and vty lines time out within 10 minutes: ${swList(v.map(x => `${x.name.replace(/^line /, '')}: ${swMinutes(x.sec)}${x.def ? ' (default)' : ''}`), 6)}.`);
}

// 2. Password policy: minimum length 8 or more and a lockout after failed logins.
function swCheckPasswordPolicy(c) {
  let minLen = null, lock = null, central;
  if (c.vendor === 'Arista EOS') {
    const sec = c.block(/^management security$/)[0];
    const m = sec && sec.body.map(l => /^(?:password )?minimum length (\d+)/.exec(l)).find(Boolean);
    if (m) minLen = +m[1];
    const lk = c.find(/^aaa authentication policy lockout failure (\d+)/);
    if (lk) lock = `lockout after ${lk[1]} failed logins`;
    central = c.has(/^aaa authentication login (default|console) .*\bgroup\b/);
  } else {
    const m = c.find(/^security passwords min-length (\d+)/);
    if (m) minLen = +m[1];
    const cc = c.block(/^aaa common-criteria policy \S+/).map(b => b.body.map(l => /^min-length (\d+)/.exec(l)).find(Boolean)).find(Boolean);
    if (minLen == null && cc) minLen = +cc[1];
    const lk = c.find(/^aaa local authentication attempts max-fail (\d+)/);
    const bf = c.find(/^login block-for (\d+) attempts (\d+) within (\d+)/);
    if (lk) lock = `lockout after ${lk[1]} failed logins`;
    else if (bf) lock = `logins blocked for ${bf[1]} s after ${bf[2]} failures`;
    central = c.has(/^aaa authentication login \S+ .*\bgroup\b/);
  }
  const p = [];
  const cmd = c.vendor === 'Arista EOS' ? 'password minimum length 8 under management security' : 'security passwords min-length 8';
  if (minLen == null) p.push({ s: central ? 'warn' : 'fail', t: central
    ? `No local minimum password length. Logins use central AAA, but local fallback accounts accept passwords of any length (set ${cmd}).`
    : `No minimum password length, so local passwords of any length are accepted. Set ${cmd}.` });
  else if (minLen < 8) p.push({ s: 'fail', t: `Minimum password length is ${minLen}, below 8.` });
  if (!lock) p.push({ s: 'warn', t: c.vendor === 'Arista EOS'
    ? 'No lockout after failed logins (aaa authentication policy lockout).'
    : 'No lockout after failed logins (aaa local authentication attempts max-fail or login block-for).' });
  return swCombine(p, `Minimum password length ${minLen}; ${lock}.`);
}

// 3. Login banner, shown before login.
function swCheckBanner(c) {
  if (c.vendor === 'Juniper Junos') {
    if (c.has(/^system login message \S/)) return swPass('A login message is shown before login (system login message).');
    if (c.has(/^system login announcement \S/)) return swWarn('Only an announcement is set, which is shown after login. Add system login message for a warning before login.');
    return swFail('No login banner. Add system login message with an authorised use warning.');
  }
  const pre = c.banners.filter(b => (b.type === 'motd' || b.type === 'login') && b.text);
  if (pre.length) return swPass(`A banner is shown before login (banner ${pre.map(b => b.type).join(' and ')}).`);
  const post = c.banners.filter(b => b.text);
  if (post.length) return swWarn(`Only banner ${post.map(b => b.type).join(', ')} is set, which is not shown before login. Add banner login or banner motd.`);
  return swFail('No login banner. Add banner login or banner motd with an authorised use warning.');
}

// 4. Telnet and plain HTTP management are off.
function swCheckTelnetHttp(c) {
  if (c.vendor === 'Juniper Junos') {
    const p = [];
    if (c.has(/^system services telnet\b/)) p.push({ s: 'fail', t: 'Telnet is enabled (system services telnet).' });
    if (c.has(/^system services web-management http\b(?!s)/)) p.push({ s: 'fail', t: 'Plain HTTP web management is enabled (system services web-management http).' });
    return swCombine(p, 'Telnet and plain HTTP management are not enabled.');
  }
  if (c.vendor === 'Arista EOS') {
    const p = [];
    const tel = c.block(/^management telnet$/)[0];
    if (tel && tel.body.includes('no shutdown')) p.push({ s: 'fail', t: 'Telnet is enabled (management telnet, no shutdown).' });
    const api = c.block(/^management api http-commands$/)[0];
    const srv = c.block(/^management http-server$/)[0];
    const httpOn = [api, srv].some(b => b && b.body.includes('protocol http'));
    if (api && api.body.includes('no shutdown') && httpOn) p.push({ s: 'fail', t: 'The HTTP API accepts plain HTTP (protocol http). Use protocol https only.' });
    return swCombine(p, 'Telnet is off and the HTTP API does not accept plain HTTP.');
  }
  const vty = c.lines.filter(l => l.kind === 'vty' && !l.body.includes('transport input none'));
  const httpOn = c.has(/^ip http server$/);
  const httpMsg = 'The plain HTTP server is enabled (ip http server). Use no ip http server and, if needed, ip http secure-server.';
  if (!c.lines.some(l => l.kind === 'vty')) {
    if (httpOn) return swFail(httpMsg + ' No line vty blocks in the file, so Telnet could not be checked.');
    return swNa('No line vty blocks in the file, so Telnet access cannot be checked.');
  }
  const p = [];
  const tel = vty.filter(l => l.body.some(x => /^transport input\b.*\b(telnet|all)\b/.test(x)));
  const dflt = vty.filter(l => !l.body.some(x => /^transport input\b/.test(x)));
  if (tel.length) p.push({ s: 'fail', t: `Telnet is allowed on ${swList(tel.map(l => l.name), 4)}.` });
  if (httpOn) p.push({ s: 'fail', t: httpMsg });
  if (dflt.length) p.push({ s: 'warn', t: `${swList(dflt.map(l => l.name), 4)} ${dflt.length === 1 ? 'has' : 'have'} no transport input, so the platform default applies, which allows Telnet on older releases. Set transport input ssh.` });
  return swCombine(p, 'Remote lines accept SSH only and the plain HTTP server is off.');
}

// 5. No clear-text or reversible passwords, and no accounts without a password.
function swCheckPasswordEncryption(c) {
  if (c.vendor === 'Juniper Junos') {
    if (c.has(/\bplain-text-password\b/)) return swFail('A plain-text password statement is in the configuration.');
    const hashes = c.all(/^system (?:root-authentication|login user \S+ authentication) encrypted-password "?([^"\s]+)"?/).map(m => m[1]);
    if (!hashes.length) return swNa('No local account passwords in the file.');
    const md5 = hashes.filter(h => h.startsWith('$1$'));
    if (md5.length) return swWarn(`${swPlural(md5.length, 'local password')} ${md5.length === 1 ? 'is' : 'are'} stored as MD5 ($1$). Use set system login password format sha512 and set the passwords again.`);
    if (c.has(/^system login password format md5\b/)) return swWarn('New passwords are stored as MD5 (system login password format md5). Use sha512.');
    return swPass(`${swPlural(hashes.length, 'local password')} stored as SHA hashes.`);
  }
  if (c.vendor === 'Arista EOS') {
    const p = [];
    const nopw = c.all(/^username (\S+) .*\bnopassword\b/).map(m => m[1]);
    if (nopw.length) p.push({ s: 'fail', t: `${swPlural(nopw.length, 'local account')} without a password: ${swList(nopw, 4)}.` });
    const md5 = c.all(/^username (\S+) .*\bsecret 5 /).map(m => m[1]);
    if (md5.length) p.push({ s: 'warn', t: `${swPlural(md5.length, 'account')} ${md5.length === 1 ? 'uses an MD5 hash' : 'use MD5 hashes'} (secret 5): ${swList(md5, 4)}. Set ${md5.length === 1 ? 'it' : 'them'} again so EOS stores SHA-512.` });
    if (!c.has(/^enable (password|secret) /)) p.push({ s: 'warn', t: 'No enable password is set.' });
    return swCombine(p, 'EOS stores local passwords as hashes. Every local account has a password and an enable password is set.');
  }
  const p = [];
  const clear = [];
  c.all(/^enable password (?:level \d+ )?(\S+)/).forEach(m => { if (!/^[5789]$/.test(m[1])) clear.push('enable password'); });
  c.all(/^username (\S+) .*?\bpassword (\S+)/).forEach(m => { if (m[2] !== '7') clear.push(`username ${m[1]}`); });
  c.lines.forEach(l => l.body.forEach(x => { const m = /^password (\S+)/.exec(x); if (m && m[1] !== '7') clear.push(l.name); }));
  const nopw = c.all(/^username (\S+) .*\bnopassword\b/).map(m => m[1]);
  const type7 = c.all(/^username (\S+) .*?\bpassword 7 /).map(m => m[1]);
  const spe = c.has(/^service password-encryption$/);
  if (clear.length) p.push({ s: 'fail', t: `${swPlural(clear.length, 'password')} stored in clear text: ${swList(clear, 4)}.` });
  if (nopw.length) p.push({ s: 'fail', t: `${swPlural(nopw.length, 'account')} without a password: ${swList(nopw, 4)}.` });
  if (!spe) p.push({ s: 'fail', t: 'service password-encryption is not set, so passwords and keys are shown in clear text.' });
  if (!c.has(/^enable secret /)) p.push({ s: 'warn', t: 'No enable secret is set.' });
  if (type7.length) p.push({ s: 'warn', t: `${swPlural(type7.length, 'account')} ${type7.length === 1 ? 'uses' : 'use'} a reversible type 7 password: ${swList(type7, 4)}. Use username ... secret.` });
  return swCombine(p, 'service password-encryption is on, the enable secret is set and no clear-text passwords were found.');
}

// 6. No SNMP v1/v2c. Community strings are counted, never shown.
function swCheckSnmp(c) {
  const comms = c.all(/^snmp-server community (\S+)/).map(m => m[1]);
  const defaults = [...new Set(comms.filter(x => /^(public|private)$/i.test(x)).map(x => x.toLowerCase()))];
  const v3 = c.all(/^snmp-server group (\S+) v3 (noauth|auth|priv)\b/);
  const traps = c.all(/^snmp-server host (\S+)(.*)$/).filter(m => !/\bversion 3\b/.test(m[2])).map(m => m[1]);
  const p = [];
  if (comms.length) p.push({ s: 'fail', t: `${swPlural(comms.length, 'SNMP v1/v2c community string')} configured${defaults.length ? `, including the default ${defaults.map(d => `"${d}"`).join(' and ')}` : ''}. Remove ${comms.length === 1 ? 'it' : 'them'} and use SNMPv3 with auth and priv.` });
  const noauth = v3.filter(m => m[2] === 'noauth').map(m => m[1]);
  if (noauth.length) p.push({ s: 'warn', t: `SNMPv3 group ${swList(noauth, 3)} uses noauth.` });
  if (traps.length) p.push({ s: 'warn', t: `Traps are sent with SNMP v1/v2c to ${swList(traps, 3)}.` });
  if (!c.has(/^snmp-server /)) return swPass('SNMP is not configured.');
  return swCombine(p, v3.length ? `No SNMP v1/v2c communities. SNMPv3 is used (${[...new Set(v3.map(m => m[2]))].join(', ')}).` : 'No SNMP v1/v2c communities.');
}

// 7. No active access ports in VLAN 1. A port without switchport access vlan is in VLAN 1.
function swCheckDefaultVlan(c) {
  if (!c.switchCfg) return swNa('No switch ports in the file (no switchport configuration). This looks like a router configuration.');
  const acc = c.ifaces.filter(i => i.access);
  if (!acc.length) return swNa('No access ports in the file, so VLAN 1 use on access ports cannot be checked.');
  const v1 = acc.filter(i => i.accessVlan === 1);
  const live = v1.filter(i => !i.shut), shut = v1.filter(i => i.shut);
  const implicit = live.filter(i => i.implicitVlan).length;
  const shutNote = shut.length ? ` ${swPlural(shut.length, 'shut-down port')} in VLAN 1 ${shut.length === 1 ? 'was' : 'were'} not counted.` : '';
  if (live.length) return swFail(`${swPlural(live.length, 'active access port')} in VLAN 1: ${swList(live.map(i => swShortIf(i.name)), 6)}${implicit ? ` (${implicit} without switchport access vlan, so in VLAN 1 by default)` : ''}. Move ${live.length === 1 ? 'it' : 'them'} to a dedicated VLAN and shut down unused ports.${shutNote}`);
  const used = new Set(acc.filter(i => !i.shut).map(i => i.accessVlan));
  c.ifaces.forEach(i => { if (i.sviIp && !i.shut) used.add(i.svi); });
  c.all(/^vlan (\d[\d,-]*)$/).forEach(m => swExpandVlans(m[1]).forEach(v => used.add(v)));
  used.delete(1);
  if (!used.size) return swWarn(`No VLAN other than VLAN 1 is defined or assigned.${shutNote}`);
  return swPass(`No active access ports in VLAN 1. Access ports use ${swPlural(new Set(acc.filter(i => !i.shut).map(i => i.accessVlan)).size, 'VLAN')}.${shutNote}`);
}

// 8. Number of VLANs defined or in use. One or none means a flat network.
function swCheckVlanCount(c) {
  if (!c.switchCfg) return swNa('No switch ports in the file (no switchport configuration). This looks like a router configuration.');
  const defined = new Set();
  c.all(/^vlan (\d[\d,-]*)$/).forEach(m => swExpandVlans(m[1]).forEach(v => defined.add(v)));
  const used = new Set(defined);
  c.ifaces.forEach(i => {
    if (i.access && !i.shut) { used.add(i.accessVlan); if (i.voiceVlan) used.add(i.voiceVlan); }
    if (i.sviIp && !i.shut) used.add(i.svi);
  });
  const vtp = c.find(/^vtp mode (\S+)/);
  const vtpNote = (c.vendor === 'Cisco IOS' && !defined.size && !(vtp && /^(transparent|off)$/i.test(vtp[1])))
    ? ' VLAN definitions are not in the running-config in VTP server or client mode, so VLANs were counted from port and SVI assignments.' : '';
  const list = [...used].sort((a, b) => a - b);
  if (list.length <= 1) return swWarn(`${list.length ? `Only VLAN ${list[0]} is in use` : 'No VLANs found'}: one flat layer 2 network.${vtpNote}`);
  return swPass(`${list.length} VLANs defined or in use: ${swList(list, 12)}.${vtpNote}`);
}

// 9. NTP or SNTP server.
function swCheckNtp(c) {
  const servers = c.vendor === 'Juniper Junos'
    ? c.all(/^system ntp server (\S+)/).map(m => m[1])
    : [...c.all(/^ntp (?:server|peer) (?:vrf \S+ )?(?:ip |ipv6 )?(\S+)/), ...c.all(/^sntp server (?:vrf \S+ )?(\S+)/)].map(m => m[1]);
  const u = [...new Set(servers)];
  if (u.length) return swPass(`${swPlural(u.length, 'time server')}: ${swList(u, 4)}.`);
  return swFail('No NTP or SNTP server is configured, so the clock is not synchronised and log times drift.');
}

// 10. Timezone. Without one the clock runs on UTC, which is a warning, not a failure.
function swCheckTimezone(c) {
  const os = c.vendor === 'Juniper Junos' ? 'Junos' : c.vendor === 'Arista EOS' ? 'EOS' : 'IOS';
  const m = c.vendor === 'Juniper Junos' ? c.all(/^system time-zone (\S+)/)[0]
    : c.find(/^clock timezone (.+)$/);
  if (m) return swPass(`Timezone set: ${swUnquote(m[1]).trim()}.`);
  return swWarn(`No timezone is set, so the switch keeps time in UTC (the ${os} default). That is fine when all devices and the log server use UTC; otherwise set the timezone.`);
}

// 11. Remote syslog server.
function swCheckSyslog(c) {
  if (c.vendor === 'Juniper Junos') {
    const h = [...new Set(c.all(/^system syslog host (\S+)/).map(m => m[1]))];
    return h.length ? swPass(`Logs are sent to ${swList(h, 4)}.`) : swFail('No remote syslog host, so logs stay on the switch and are lost on reboot.');
  }
  if (c.has(/^no logging on$/)) return swFail('Logging is switched off (no logging on).');
  const h = [...new Set([...c.all(/^logging (?:vrf \S+ )?host (?:ipv6 )?(\S+)/), ...c.all(/^logging (\d{1,3}(?:\.\d{1,3}){3})\b/)].map(m => m[1]))];
  return h.length ? swPass(`Logs are sent to ${swList(h, 4)}.`) : swFail('No remote syslog host, so logs stay on the switch and are lost on reload.');
}

// 12. Date and time stamps on log and debug messages. EOS always stamps them.
function swCheckTimestamps(c) {
  if (c.vendor === 'Arista EOS') return swPass('EOS stamps every log message with the date and time.');
  if (c.has(/^no service timestamps$/)) return swFail('Timestamps are switched off (no service timestamps).');
  const get = kind => {
    if (c.has(new RegExp(`^no service timestamps ${kind}\\b`))) return 'off';
    const m = c.find(new RegExp(`^service timestamps ${kind} (datetime|uptime)\\b`));
    return m ? m[1] : null;
  };
  const log = get('log'), dbg = get('debug');
  if (log === 'datetime' && dbg === 'datetime') return swPass('Log and debug messages are stamped with the date and time.');
  if (log == null && dbg == null) return swWarn('No service timestamps lines in the file. Set service timestamps log datetime msec and service timestamps debug datetime msec.');
  const p = [];
  const say = (kind, v) => v === 'uptime' ? `${kind} messages are stamped with the uptime, not the date and time.`
    : v === 'off' ? `${kind} timestamps are switched off.` : `${kind} messages have no date and time stamp set.`;
  if (log !== 'datetime' && log === dbg) p.push({ s: 'warn', t: say('Log and debug', log) });
  else {
    if (log !== 'datetime') p.push({ s: 'warn', t: say('Log', log) });
    if (dbg !== 'datetime') p.push({ s: 'warn', t: say('Debug', dbg) });
  }
  return swCombine(p, '');
}

// The 12 checks. junos: true marks the 7 that also run for Junos.
const SWITCH_CHECKS = [
  { id: 'sw-idle-timeout',  name: 'Idle Timeout',             severity: 'crit', junos: true,  run: swCheckIdleTimeout },
  { id: 'sw-pw-policy',     name: 'Password Policy',          severity: 'crit', junos: false, run: swCheckPasswordPolicy },
  { id: 'sw-banner',        name: 'Login Banner',             severity: 'warn', junos: true,  run: swCheckBanner },
  { id: 'sw-telnet-http',   name: 'Telnet and HTTP Disabled', severity: 'crit', junos: true,  run: swCheckTelnetHttp },
  { id: 'sw-pw-encrypt',    name: 'Password Encryption',      severity: 'crit', junos: true,  run: swCheckPasswordEncryption },
  { id: 'sw-snmp',          name: 'SNMP v1/v2c Disabled',     severity: 'crit', junos: false, run: swCheckSnmp },
  { id: 'sw-default-vlan',  name: 'Default VLAN Usage',       severity: 'crit', junos: false, run: swCheckDefaultVlan },
  { id: 'sw-vlan-count',    name: 'Configured VLAN Count',    severity: 'info', junos: false, run: swCheckVlanCount },
  { id: 'sw-ntp',           name: 'NTP Enabled',              severity: 'crit', junos: true,  run: swCheckNtp },
  { id: 'sw-timezone',      name: 'Timezone Configured',      severity: 'warn', junos: true,  run: swCheckTimezone },
  { id: 'sw-syslog',        name: 'Syslog Enabled',           severity: 'crit', junos: true,  run: swCheckSyslog },
  { id: 'sw-timestamps',    name: 'Log Timestamps',           severity: 'crit', junos: false, run: swCheckTimestamps }
];

// Unsupported vendors and formats get N/A on every check rather than a misleading pass.
function auditSwitchConfig(filename, text) {
  const vendor   = detectSwitchVendor(text);
  const hostname = extractSwitchHostname(text, vendor);
  const model    = extractSwitchModel(text, vendor);
  const version  = extractSwitchVersion(text, vendor);
  const junosTree = vendor === 'Juniper Junos' && !/^set /m.test(text);
  let parsed = null, note;
  if (SW_SUPPORTED.includes(vendor) && !junosTree) {
    parsed = vendor === 'Juniper Junos' ? swParseJunos(text) : swParseIosLike(text, vendor);
  }
  const results = SWITCH_CHECKS.map(c => {
    const base = { id: c.id, name: c.name, severity: c.severity };
    if (!parsed) {
      const why = junosTree
        ? 'Not analysed: this Junos file is in the hierarchical format. Export it with show configuration | display set.'
        : `Not analysed: ${vendor === 'Unknown' ? 'file format not recognised' : vendor + ' is not supported yet'}. ${SW_SUPPORTED_TEXT}`;
      return { ...base, status: 'na', detail: why };
    }
    if (vendor === 'Juniper Junos' && !c.junos) return { ...base, status: 'na', detail: 'Not checked for Junos in this version.' };
    try { return { ...base, ...c.run(parsed) }; }
    catch (err) { console.error('Switch check failed:', c.id, err); return { ...base, status: 'na', detail: 'Could not be checked: the file could not be read for this check.' }; }
  });
  const stats = {
    pass: results.filter(r => r.status === 'pass').length,
    fail: results.filter(r => r.status === 'fail').length,
    warn: results.filter(r => r.status === 'warn').length,
    na:   results.filter(r => r.status === 'na').length
  };
  if (!parsed) note = junosTree ? 'Junos hierarchical format; display set is needed.' : `Detected as ${vendor}. ${SW_SUPPORTED_TEXT}`;
  else if (vendor === 'Juniper Junos') note = `Read ${parsed.setCount} set lines (${parsed.deactivated} deactivated, ${parsed.fromGroups} from applied groups).`;
  else {
    const sw = parsed.ifaces.filter(i => i.access || i.trunk);
    note = `Read ${parsed.ifaces.length} interfaces (${sw.length} switch ports, ${sw.filter(i => i.shut).length} shut down), ${parsed.lines.length} line blocks and ${parsed.banners.length} banners.`;
  }
  return {
    filename,
    hostname: hostname || filename.replace(/\.(txt|cfg|conf|log|set)$/i, ''),
    vendor, model, version,
    results, stats, diag: { vendor, model, version, note }, text
  };
}
