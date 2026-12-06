// Demo reports. All names and values are invented.
function demoSection(title, rows, gpoCol) {
  const head = gpoCol ? '<tr><th>Policy</th><th>Setting</th><th>Winning GPO</th></tr>' : '<tr><th>Policy</th><th>Setting</th></tr>';
  return `<div class="he4h"><span class="sectionTitle" tabindex="0">${title}</span><a class="expando" href="#"></a></div>
<div class="container"><div class="he4i"><table class="info3" cellpadding="0" cellspacing="0">${head}
${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td>${gpoCol ? `<td>${r[2] || ''}</td>` : ''}</tr>`).join('\n')}
</table></div></div>`;
}
function demoGpresult(host, s) {
  return `<html dir="ltr"><head><meta http-equiv="Content-Type" content="text/html; charset=UTF-16"><title>SITE-A\\${host}</title></head><body>
<table class="title" cellpadding="0" cellspacing="0"><tr><td colspan="2" class="gpotype">Group Policy Results</td></tr>
<tr><td colspan="2" class="rsopname">SITE-A\\${host}</td></tr><tr><td id="dtstamp">Data collected on: 11/24/2026 10:12:41 AM</td><td></td></tr></table>
${s.noComputer ? '' : `<div class="he0_expanded"><span class="sectionTitle" tabindex="0">Computer Details</span></div>
<div class="container"><div class="he1"><span class="sectionTitle" tabindex="0">General</span></div>
<div class="container"><table class="info" cellpadding="0" cellspacing="0">
<tr><td scope="row">Name</td><td>SITE-A\\${host}</td></tr><tr><td scope="row">Domain</td><td>site-a.example</td></tr>
<tr><td scope="row">Site</td><td>Plant-Site-A</td></tr><tr><td scope="row">Organizational Unit</td><td>site-a.example/OT/${s.ou || 'Servers'}</td></tr></table></div>
<div class="he1h"><span class="sectionTitle" tabindex="0">Settings</span></div>
<div class="he2"><span class="sectionTitle" tabindex="0">Policies</span></div>
<div class="he3"><span class="sectionTitle" tabindex="0">Windows Settings</span></div>
<div class="he4"><span class="sectionTitle" tabindex="0">Security Settings</span></div>
${s.password ? demoSection('Account Policies/Password Policy', s.password, true) : ''}
${s.lockout ? demoSection('Account Policies/Account Lockout Policy', s.lockout, true) : ''}
${demoSection('Account Policies/Kerberos Policy', [['Maximum lifetime for user ticket', '10 hours', 'Default Domain Policy']], true)}
${s.audit ? demoSection('Local Policies/Audit Policy', s.audit, true) : ''}
${demoSection('Local Policies/User Rights Assignment', [['Access this computer from the network', 'BUILTIN\\Administrators', 'OT Baseline Policy']], true)}
${s.advanced ? `<div class="he4"><span class="sectionTitle" tabindex="0">Advanced Audit Configuration</span></div>
${Object.entries(s.advanced).map(([cat, rows]) => demoSection(cat, rows, true)).join('\n')}` : ''}
</div>`}
<div class="he0_expanded"><span class="sectionTitle" tabindex="0">User Details</span></div>
<div class="container"><div class="he1"><span class="sectionTitle" tabindex="0">General</span></div>
<table class="info"><tr><td scope="row">Name</td><td>SITE-A\\operator</td></tr><tr><td scope="row">Domain</td><td>site-a.example</td></tr></table></div>
</body></html>`;
}
function demoGpmc(name, s) {
  return `<html dir="ltr"><head><meta http-equiv="Content-Type" content="text/html; charset=UTF-16"><title>${name}</title></head><body>
<table class="title" cellpadding="0" cellspacing="0"><tr><td colspan="2" class="gpotype">${name}</td></tr><tr><td id="dtstamp">Data collected on: 11/24/2026 10:20:05 AM</td><td></td></tr></table>
<div class="he0_expanded"><span class="sectionTitle" tabindex="0">General</span></div>
<div class="he1"><span class="sectionTitle" tabindex="0">Details</span></div>
<table class="info"><tr><td scope="row">Domain</td><td>site-a.example</td></tr><tr><td scope="row">Owner</td><td>SITE-A\\Domain Admins</td></tr><tr><td scope="row">GPO Status</td><td>Enabled</td></tr></table>
<div class="he1"><span class="sectionTitle" tabindex="0">Links</span></div>
<table class="info3"><tr><th>Location</th><th>Enforced</th><th>Link Status</th><th>Path</th></tr><tr><td>site-a</td><td>No</td><td>Enabled</td><td>site-a.example</td></tr></table>
<div class="he1"><span class="sectionTitle" tabindex="0">Security Filtering</span></div>
<table class="info"><tr><td>NT AUTHORITY\\Authenticated Users</td></tr></table>
<div class="he0_expanded"><span class="sectionTitle" tabindex="0">Computer Configuration (Enabled)</span></div>
<div class="he1h"><span class="sectionTitle" tabindex="0">Policies</span></div>
<div class="he2"><span class="sectionTitle" tabindex="0">Windows Settings</span></div>
<div class="he3"><span class="sectionTitle" tabindex="0">Security Settings</span></div>
${demoSection('Account Policies/Password Policy', s.password, false)}
${demoSection('Account Policies/Account Lockout Policy', s.lockout, false)}
<div class="he0_expanded"><span class="sectionTitle" tabindex="0">User Configuration (Enabled)</span></div>
<div class="he1"><span>No settings defined.</span></div>
</body></html>`;
}

const DEMO_GPO_REPORTS = (() => {
  const OT = 'OT Baseline Policy', DD = 'Default Domain Policy';
  const goodAudit = [
    ['Audit account logon events', 'Success, Failure', OT], ['Audit account management', 'Success, Failure', OT],
    ['Audit directory service access', 'Failure', OT], ['Audit logon events', 'Success, Failure', OT],
    ['Audit object access', 'Failure', OT], ['Audit policy change', 'Success, Failure', OT],
    ['Audit privilege use', 'Success, Failure', OT], ['Audit process tracking', 'Success', OT],
    ['Audit system events', 'Success, Failure', OT]];
  return [
    { name: 'HMI-01_RSOP.html', text: demoGpresult('HMI-01', { ou: 'HMI',
      password: [['Enforce password history', '24 passwords remembered', DD], ['Maximum password age', '365 days', DD], ['Minimum password age', '1 days', DD],
                 ['Minimum password length', '15 characters', OT], ['Password must meet complexity requirements', 'Enabled', DD], ['Store passwords using reversible encryption', 'Disabled', DD]],
      lockout: [['Account lockout duration', '30 minutes', OT], ['Account lockout threshold', '5 invalid logon attempts', OT], ['Reset account lockout counter after', '15 minutes', OT]],
      audit: goodAudit }) },
    { name: 'EWS-01_RSOP.html', text: demoGpresult('EWS-01', { ou: 'Engineering',
      password: [['Maximum password age', '0 days', 'EWS Local Exceptions'], ['Minimum password age', '0 days', 'EWS Local Exceptions'],
                 ['Minimum password length', '8 characters', 'EWS Local Exceptions'], ['Password must meet complexity requirements', 'Disabled', 'EWS Local Exceptions']],
      lockout: [['Account lockout duration', 'Not Applicable', 'EWS Local Exceptions'], ['Account lockout threshold', '0 invalid logon attempts', 'EWS Local Exceptions'], ['Reset account lockout counter after', 'Not Applicable', 'EWS Local Exceptions']],
      audit: [['Audit account logon events', 'Success, Failure', OT], ['Audit account management', 'No auditing', 'EWS Local Exceptions'],
              ['Audit logon events', 'Success', 'EWS Local Exceptions'], ['Audit object access', 'Failure', OT], ['Audit policy change', 'Success, Failure', OT],
              ['Audit system events', 'Success, Failure', OT]] }) },
    { name: 'HIST-01_RSOP.html', text: demoGpresult('HIST-01', { ou: 'Servers',
      password: [['Maximum password age', '90 days', DD], ['Minimum password age', '1 days', DD], ['Minimum password length', '14 characters', DD], ['Password must meet complexity requirements', 'Enabled', DD]],
      lockout: [['Account lockout duration', '15 minutes', DD], ['Account lockout threshold', '5 invalid logon attempts', DD], ['Reset account lockout counter after', '15 minutes', DD]],
      advanced: {
        'Account Logon': [['Audit Credential Validation', 'Success and Failure', 'OT Server Audit']],
        'Account Management': [['Audit Security Group Management', 'Success', 'OT Server Audit'], ['Audit User Account Management', 'Success and Failure', 'OT Server Audit']],
        'Detailed Tracking': [['Audit Process Creation', 'Success', 'OT Server Audit']],
        'Logon/Logoff': [['Audit Account Lockout', 'Failure', 'OT Server Audit'], ['Audit Logoff', 'Success', 'OT Server Audit'], ['Audit Logon', 'Success and Failure', 'OT Server Audit'], ['Audit Special Logon', 'Success', 'OT Server Audit']],
        'Policy Change': [['Audit Audit Policy Change', 'Success and Failure', 'OT Server Audit']],
        'Privilege Use': [['Audit Sensitive Privilege Use', 'Success and Failure', 'OT Server Audit']],
        'System': [['Audit Security State Change', 'Success', 'OT Server Audit'], ['Audit System Integrity', 'Success and Failure', 'OT Server Audit']]
      } }) },
    { name: 'EWS-02_RSOP.html', text: demoGpresult('EWS-02', { noComputer: true }) },
    { name: 'Default Domain Policy.html', text: demoGpmc(DD, {
      password: [['Enforce password history', '24 passwords remembered'], ['Maximum password age', '42 days'], ['Minimum password age', '1 days'],
                 ['Minimum password length', '14 characters'], ['Password must meet complexity requirements', 'Enabled'], ['Store passwords using reversible encryption', 'Disabled']],
      lockout: [['Account lockout duration', '15 minutes'], ['Account lockout threshold', '10 invalid logon attempts'], ['Reset account lockout counter after', '15 minutes']] }) }
  ];
})();
