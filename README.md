# Plant Defence Toolkit

Free OT security tools that run entirely on your own machine. Each tool is a single HTML file you open in your browser: no installation, no server, no uploads.

## Tools

| Tool | File | What it does |
|---|---|---|
| Firewall Review | [`firewall-review.html`](firewall-review.html) | Reviews firewall configurations for permissive rules, insecure management access, weak authentication and missing logging. Exports CSV and a PDF report. |
| Switch Review | [`switch-review.html`](switch-review.html) | Reviews managed switch configurations for insecure management access, weak password settings, SNMP v1/v2c, VLAN 1 use, time synchronisation and logging. Exports CSV and a PDF report. |
| GPO Review | [`gpo-review.html`](gpo-review.html) | Compares the password, account lockout and audit policy of Windows systems with a baseline you set in the tool. Exports CSV and a PDF report. |
| NIS2 Self-Assessment | [`nis2-self-assessment.html`](nis2-self-assessment.html) | Self-assessment of the OT environment of a site against the NIS2 Directive: 45 questions in 15 areas, with check questions that test a Yes. Exports CSV and a PDF report. |

## Download and run offline

These tools are meant to run on your own machine, not on a website. Configurations and policy reports contain sensitive information, so nothing here asks you to upload them anywhere.

The NIS2 Self-Assessment is also built into the [Plant Defence website](https://plantdefence.net), with the same questions, checks, scoring and PDF report. The download is recommended: your answers describe your site's security gaps, and offline they never leave your machine.

1. Each tool has its own releases. On the **Releases** page (on the right of this repository), open the newest release of the tool you need and download its HTML file (`firewall-review.html`, `switch-review.html`, `gpo-review.html` or `nis2-self-assessment.html`).
2. Check that the file has not been altered. Compare its SHA-256 hash with the value in `SHA256SUMS.txt` from the same release, for example:
   - Windows PowerShell: `Get-FileHash .\switch-review.html -Algorithm SHA256`
   - Windows command prompt: `certutil -hashfile switch-review.html SHA256`
   - macOS / Linux: `shasum -a 256 switch-review.html`
3. Copy it to the machine you want to use (an offline engineering workstation is fine) and open it in Chrome or Edge.

The file needs nothing else: the PDF library and all styling are built in, and it makes no network connections.

## Firewall Review

### Supported firewalls

| Vendor | Support | Export to upload |
|---|---|---|
| Fortinet FortiGate (FortiOS) | Supported | `show full-configuration` (.conf / .txt), including VDOM configurations |
| Palo Alto Networks (PAN-OS) | Supported | XML configuration export from the firewall or Panorama (.xml) |
| Cisco ASA | Best effort | `show running-config` (.txt / .cfg) |
| Cisco IOS / IOS-XE | Best effort | `show running-config` (.txt / .cfg) |
| Check Point, Juniper SRX, Sophos, SonicWall, WatchGuard, others | Not supported yet | Files are listed, but every check shows N/A |

Address and service objects and groups are resolved before rules are judged, so a group that contains `all`, a `/8` network object or a `1024-65535` service is reported. Cisco ACLs are assessed only when they are applied to traffic (`access-group` / `ip access-group`); VPN, NAT and other selector ACLs are left out. The Cisco parsers are marked best effort because they have been tested on sample exports, not yet on a wide range of real ones.

### Checks

Each firewall is run through 13 checks.

| Check | Severity | What is checked |
|---|---|---|
| Default deny policy | Critical | Traffic that no rule allows is dropped. FortiGate and PAN-OS deny by default; each Cisco ACL should end with `deny ip any any log`. |
| Permit any-any rules | Critical | No permit rule from any source to any destination for any service. |
| Wide source/destination | Medium | Permit rules with any, or a network of /16 or wider, as source or destination. A NAT-outbound rule may use destination any. |
| Any/IP service in permits | Medium | Permit rules that allow any protocol, or 1,000 or more ports. |
| Explicit least-privilege rules | Critical | Every permit rule names its source, destination and service. Any source or service fails; broad values warn. |
| Anti-spoofing / egress filtering | Critical | Forged source addresses are dropped: src-check (FortiGate), uRPF (Cisco), zone protection (PAN-OS). |
| Insecure management protocols | Critical | No Telnet, plain HTTP or SNMP v1/v2c for management. |
| Syslog / FortiAnalyzer | Medium | Logs are sent to a syslog server, FortiAnalyzer or Panorama. |
| Authentication (AAA) | Critical | Administrators log in through RADIUS, TACACS+, LDAP or SAML. A server definition alone is not enough. |
| Admin session timeout | Medium | Idle management sessions close within 10 minutes. |
| Strong cryptography | Medium | Weak ciphers and TLS 1.0/1.1 are refused for management. |
| Admin trusted hosts / management ACL | Critical | Management access is limited to known source addresses. |
| Logging on permit rules | Info | Permit rules log allowed traffic. |

### Try it

Open the file, go to **Data Sources** and click **Load** on *Demo Configurations*. The demo files are synthetic: invented names and private or documentation IP ranges.

## Switch Review

### Supported switches

| Vendor | Support | Export to upload |
|---|---|---|
| Cisco IOS / IOS-XE | Supported, all 12 checks | `show running-config` (.txt / .cfg). `show version` output before it is fine and gives the model and version. |
| Arista EOS | Best effort, all 12 checks | `show running-config` (.txt / .cfg) |
| Juniper Junos | Best effort, 7 of 12 checks | `show configuration \| display set` (.txt / .set) |
| Cisco NX-OS, Hirschmann HiOS, Emerson DeltaV, HPE Aruba, others | Not supported yet | Files are listed, but every check shows N/A |

Each vendor is checked with its own commands. Settings left at their platform default are often missing from `show running-config`, so the checks judge the default value: an IOS console or vty line without `exec-timeout` times out after 10 minutes, EOS and Junos sessions have no idle timeout unless one is set, an access port without `switchport access vlan` is in VLAN 1, and a switch without a timezone keeps UTC. Only active elements count: shut-down ports, vty lines with `transport input none` and deactivated Junos statements are skipped, and statements in applied Junos groups are included. When the file does not hold enough to decide, the check shows N/A rather than a pass. Junos files in the hierarchical format (with braces) are recognised but not analysed; export them with `display set`. Arista and Juniper are marked best effort because they have been tested on sample exports, not yet on a wide range of real ones.

### Checks

Each switch is run through 12 checks. Junos is checked for idle timeout, login banner, Telnet and HTTP, password encryption, NTP, timezone and syslog.

| Check | Severity | What is checked |
|---|---|---|
| Idle timeout | Critical | Idle management sessions close within 10 minutes. `exec-timeout 0 0` (never) fails. |
| Password policy | Critical | A minimum password length of at least 8, and a lockout after failed logins. |
| Login banner | Medium | A warning banner is shown before login. |
| Telnet and HTTP disabled | Critical | Management uses SSH and HTTPS only: no Telnet and no plain HTTP. |
| Password encryption | Critical | No clear-text or reversible passwords and no accounts without a password. IOS: `service password-encryption` and an `enable secret`. |
| SNMP v1/v2c disabled | Critical | No SNMP v1 or v2c community strings or trap hosts. Community strings are never shown in the results. |
| Default VLAN usage | Critical | No active access ports in VLAN 1. |
| Configured VLAN count | Info | How many VLANs are defined or in use. One or none gives a warning. |
| NTP enabled | Critical | The clock synchronises with an NTP or SNTP server. |
| Timezone configured | Medium | A timezone is set. Without one the switch keeps UTC, which gives a warning. |
| Syslog enabled | Critical | Logs are sent to a remote syslog server. |
| Log timestamps | Critical | Log and debug messages carry the date and time. |

### Try it

Open `switch-review.html`, go to **Data Sources** and click **Load** on *Demo Configurations*: two Cisco IOS switches, one Arista EOS and one Juniper Junos, all with invented names and private IP ranges.

## GPO Review

### Supported reports

| Report | Support | How to export |
|---|---|---|
| Effective policy per system (recommended) | Supported | `gpresult /h <hostname>_RSOP.html /scope computer`, run from an elevated command prompt on each system |
| GPO report | Supported | Group Policy Management Console: right-click the GPO, **Save Report**, HTML |
| Reports in other languages than English, XML reports (`gpresult /x`) | Not supported yet | Files are listed, but every setting shows N/A |

Reports from gpresult and GPMC are usually saved as UTF-16; the tool reads that as well as UTF-8. A setting that Group Policy does not set is not in the report: the system then uses its local value, which the report does not show, so the result is N/A (check it on the system with `net accounts` or `auditpol /get /category:*`). Only settings that apply count: gpresult run without administrator rights has no computer settings, and a GPO whose computer settings are disabled, or that is not linked anywhere, gives N/A. When a report contains advanced audit policy, Windows applies it instead of the basic audit policy, so the basic audit settings show N/A with the advanced values listed. Zero has its own meaning: a maximum password age of 0 never expires and a lockout threshold of 0 never locks (both weakest), while a lockout duration of 0 keeps an account locked until an administrator unlocks it (strictest).

### Baseline

Every report is compared with a baseline that you can change on the **Baseline** page of the tool: edit a value, or switch a setting off to leave it out. A setting that is stricter than the baseline counts as compliant. The baseline is saved in your browser, and **Export baseline** / **Import baseline** move it between computers as a JSON file. The PDF report lists the baseline that was applied.

| Setting | Default baseline |
|---|---|
| Minimum password length | 14 characters |
| Maximum password age | 365 days |
| Minimum password age | 1 day |
| Password must meet complexity requirements | Enabled |
| Account lockout threshold | 5 invalid logon attempts |
| Account lockout duration | 15 minutes |
| Reset account lockout counter after | 15 minutes |
| Audit account logon events, account management, logon events, policy change, privilege use, system events | Success, Failure |
| Audit object access, directory service access | Failure |
| Audit process tracking | No auditing |

### Try it

Open `gpo-review.html`, go to **Data Sources** and click **Load** on *Demo Reports*: four systems from gpresult (one of them run without administrator rights) and one GPO report, all with invented names.

## NIS2 Self-Assessment

### What it covers

45 questions on the NIS2 duties that reach the OT environment of a site, in 15 areas. Answer them for OT specifically: an IT policy that does not cover the plant does not count.

| Area | NIS2 | Questions | Check questions |
|---|---|---|---|
| 1. Scope and registration | Art. 3 | 2 | 0 |
| 2. Management approval and oversight | Art. 20(1) | 3 | 2 |
| 3. Management and staff training | Art. 20(2) | 2 | 1 |
| 4. Risk analysis and security policies | Art. 21(1), 21(2)(a) | 4 | 2 |
| 5. Incident handling | Art. 21(2)(b) | 3 | 2 |
| 6. Business continuity, backup and crisis management | Art. 21(2)(c) | 3 | 2 |
| 7. Supply chain security | Art. 21(2)(d), 21(3) | 4 | 1 |
| 8. Secure acquisition, development and maintenance | Art. 21(2)(e) | 3 | 1 |
| 9. Effectiveness of measures and corrective action | Art. 21(2)(f), 21(4) | 3 | 2 |
| 10. Cyber hygiene and training | Art. 21(2)(g) | 3 | 3 |
| 11. Cryptography | Art. 21(2)(h) | 2 | 0 |
| 12. HR security, access control and asset management | Art. 21(2)(i) | 4 | 2 |
| 13. MFA and secured communications | Art. 21(2)(j) | 3 | 1 |
| 14. Incident reporting | Art. 23 | 4 | 1 |
| 15. Ready for supervision | Art. 32, 33 | 2 | 0 |

### Scoring

- Yes counts 100%, Partly 50% and No 0%. N/A is left out of the score.
- 20 questions have a check question that appears after Yes and asks for something concrete, such as when a restore was last tested. When the check does not confirm the Yes, or is not answered, the Yes counts as Partly and is shown as *Not evidenced*. Where a check asks about a date, the window is 12 months.
- Each area scores the average of its answered questions, and the overall score is the average of the areas. Areas score 80% or more as *Largely in place*, 50% to 79% as *Partly in place* and below 50% as *Major gaps*.
- Gaps are listed largest first: No, then Yes not evidenced, then Partly. Key measures, such as backups that can be restored, multi-factor authentication for remote access and the asset inventory, come first within each group. Each gap comes with what to do.

### Sources

- Directive (EU) 2022/2555 (NIS2), the official text on EUR-Lex. Every question cites the article it comes from.
- The Annex of Commission Implementing Regulation (EU) 2024/2690, as guidance only. Legally it applies to digital providers such as cloud, data centre and managed service providers, not to plants, but it describes the Article 21 measures in detail.
- IEC 62443, as cross-references on how to meet a measure in an industrial environment.

All sources are official EU texts and an international standard; no vendor or consultancy material is used. NIS2 applies through national law, which can add requirements or set different details.

### Report and saving

Fill in the report details (organisation, site, reviewer, document classification) and, if you like, the entity type, Member State and sector on the **Setup** page. They appear on the cover of the PDF report, which also holds a summary with the score per area, the gaps with what to do, every answer by area with its check and evidence reference, and the method and sources. **Save answers** downloads a JSON file that **Open saved answers** loads again; keeping the answers in the browser is optional and off by default.

### Try it

Open `nis2-self-assessment.html`, go to **Setup** and click **Load** on *Example answers*: a made-up set of answers for a fictional site.

## Privacy

- Files and answers are read and analysed inside your browser and are never transmitted.
- Each page has a Content Security Policy that blocks all network connections (`connect-src 'none'`). You can confirm this in your browser's developer tools.
- Only the day/night mode choice is stored in the browser, plus the baseline in GPO Review. The NIS2 Self-Assessment stores answers only when you switch on *Keep answers in this browser*.

## Limitations

These are static reviews of configuration text. They do not test reachability, routing, NAT, the traffic that actually flows or the devices connected to a port. Results support, but do not replace, review by an engineer who knows the site and its zone and conduit model.

The NIS2 Self-Assessment is based on the answers given. It is not an audit, a certification or legal advice, and it does not decide whether NIS2 applies to you or whether you comply.

Provided as-is, without warranty.

## Building from source

`firewall-review.html`, `switch-review.html`, `gpo-review.html` and `nis2-self-assessment.html` in the repository root are generated. To change a tool, edit its files under `src/<tool>/` and rebuild all tools, or one:

```
python3 build.py
python3 build.py switch-review
```

`src/<tool>/template.html` holds the page, `styles.css` the styling, `js/*.js` the code (concatenated in file-name order) and `vendor/*.js` third-party libraries, all inlined into one file. After a rebuild, update `SHA256SUMS.txt` before publishing a release.

To check the analysis after a change (needs Python Playwright):

- `python3 tests/test_checks.py` runs the firewall samples in `tests/configs/` (FortiGate full and compact, Cisco ASA, Cisco IOS-XE and PAN-OS) and compares every check with `tests/configs/expected.json`.
- `python3 tests/test_switch_checks.py` runs the switch samples in `tests/configs/switch/` (Cisco IOS-XE and IOS, a Cisco router, Arista EOS, Junos in both formats, NX-OS and Aruba) and compares every check with `tests/configs/switch/expected.json`.
- `python3 tests/test_gpo_checks.py` runs the Group Policy samples in `tests/configs/gpo/` (gpresult reports in UTF-16 and UTF-8, with basic and advanced audit policy, without administrator rights and in German; GPMC reports that are linked, not linked and disabled; an unrelated page) and compares every setting with `tests/configs/gpo/expected.json`, also after baseline changes.
- `python3 tests/test_nis2_scoring.py` checks the NIS2 question bank (45 questions, 20 checks, 15 areas), the scoring rules, the example answers and the filter that is applied to a saved answers file.

## Questions and ideas

A result that looks wrong, a firewall, switch or report you would like supported, a NIS2 question that reads unclearly, or an idea for a new check? Get in touch through the Plant Defence website: [plantdefence.net](https://plantdefence.net). Please don't send configuration files. Describe the problem, or share a short excerpt with addresses and names removed.

## Changes

See [CHANGELOG.md](CHANGELOG.md).

## Third-party software

See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
