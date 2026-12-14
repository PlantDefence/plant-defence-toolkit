# Plant Defence Toolkit

Free OT security tools that run entirely on your own machine. Each tool is a single HTML file you open in your browser: no installation, no server, no uploads.

## Tools

| Tool | File | What it does |
|---|---|---|
| Firewall Review | [`firewall-review.html`](firewall-review.html) | Reviews firewall configurations for permissive rules, insecure management access, weak authentication and missing logging. Exports CSV and a PDF report. |
| Switch Review | [`switch-review.html`](switch-review.html) | Reviews managed switch configurations for insecure management access, weak password settings, SNMP v1/v2c, VLAN 1 use, time synchronisation and logging. Exports CSV and a PDF report. |
| GPO Review | [`gpo-review.html`](gpo-review.html) | Compares the password, account lockout and audit policy of Windows systems with a baseline you set in the tool. Exports CSV and a PDF report. |
| NIS2 Self-Assessment | [`nis2-self-assessment.html`](nis2-self-assessment.html) | Self-assessment of the OT environment of a site against the NIS2 Directive: 45 questions in 15 areas, with check questions that test a Yes. Exports CSV and a PDF report. |
| Bahrain Baseline Self-Assessment | [`bahrain-baseline-self-assessment.html`](bahrain-baseline-self-assessment.html) | Self-assessment of the OT environment of a site against the Baseline Cybersecurity Controls of the NCSC of the Kingdom of Bahrain: 55 questions in 18 areas, with check questions that test a Yes. Exports CSV and a PDF report. |
| Saudi OTCC Self-Assessment | [`saudi-otcc-self-assessment.html`](saudi-otcc-self-assessment.html) | Self-assessment of the OT environment of a facility against the Operational Technology Cybersecurity Controls (OTCC-1:2022) of the NCA of Saudi Arabia, by facility level: 84 questions at L1, 66 at L2 and 37 at L3, with check questions that test a Yes. Exports CSV and a PDF report. |
| OT Security Barriers Self-Assessment | [`ot-barriers-self-assessment.html`](ot-barriers-self-assessment.html) | Generic self-assessment of the OT environment of a site against 13 security barriers, from governance to backup and restore: 50 questions, with check questions that test a Yes and references to IEC 62443, NIST SP 800-82r3 and CISA CPG 2.0. Not tied to a country or regulation. Exports CSV and a PDF report. |

## Download and run offline

These tools are meant to run on your own machine, not on a website. Configurations and policy reports contain sensitive information, so nothing here asks you to upload them anywhere.

The NIS2, Bahrain Baseline, Saudi OTCC and OT Security Barriers self-assessments are also built into the [Plant Defence website](https://plantdefence.net), with the same questions, checks, scoring and PDF report. The download is recommended: your answers describe your site's security gaps, and offline they never leave your machine.

1. Each tool has its own releases. On the **Releases** page (on the right of this repository), open the newest release of the tool you need and download its HTML file (`firewall-review.html`, `switch-review.html`, `gpo-review.html`, `nis2-self-assessment.html`, `bahrain-baseline-self-assessment.html`, `saudi-otcc-self-assessment.html` or `ot-barriers-self-assessment.html`).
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

| Source | Reference and version | Publisher | Date | Last checked |
|---|---|---|---|---|
| [Directive (EU) 2022/2555 (NIS2 Directive)](https://eur-lex.europa.eu/eli/dir/2022/2555/oj), primary source | OJ L 333, 27.12.2022, pp. 80 to 152, as published, with the corrigendum of 22.12.2023 | European Parliament and Council of the European Union | 14 December 2022 | 7 December 2026 |
| [Commission Implementing Regulation (EU) 2024/2690, Annex](https://eur-lex.europa.eu/eli/reg_impl/2024/2690/oj), guidance only | ELI reg_impl/2024/2690, as published | European Commission | 17 October 2024 | 7 December 2026 |
| [IEC 62443 series](https://webstore.iec.ch/), cross-references | | International Electrotechnical Commission (IEC) | | |

Every question cites the NIS2 article it comes from. The Implementing Regulation legally applies to digital providers such as cloud, data centre and managed service providers, not to plants, but it describes the Article 21 measures in detail. IEC 62443 is shown as guidance on how to meet a measure in an industrial environment. The tool shows the same source details on its Help page and in the PDF report.

All sources are official EU texts and an international standard; no vendor or consultancy material is used. NIS2 applies through national law, which can add requirements or set different details.

### Report and saving

Fill in the report details (organisation, site, reviewer, document classification) and, if you like, the entity type, Member State and sector on the **Setup** page. They appear on the cover of the PDF report, which also holds a summary with the score per area, the gaps with what to do, every answer by area with its check and evidence reference, and the method and sources. **Save answers** downloads a JSON file that **Open saved answers** loads again; keeping the answers in the browser is optional and off by default.

### Try it

Open `nis2-self-assessment.html`, go to **Setup** and click **Load** on *Example answers*: a made-up set of answers for a fictional site.

## Bahrain Baseline Self-Assessment

### What it covers

55 questions on the Baseline Cybersecurity Controls of the National Cyber Security Center (NCSC) of the Kingdom of Bahrain, applied to the OT environment of a site, in 18 areas that follow the subdomains of the standard. Answer them for OT specifically: an IT policy that does not cover the plant does not count. The questions cover 74 of the 81 controls.

| Area | Controls | Questions | Check questions |
|---|---|---|---|
| 1.1 Cybersecurity goals | 1.1.1 to 1.1.3 | 1 | 1 |
| 1.2 Roles and responsibilities | 1.2.1 to 1.2.3 | 2 | 0 |
| 1.3 Risk management | 1.3.1 to 1.3.5 | 4 | 2 |
| 1.4 Policies, standards and procedures | 1.4.1 to 1.4.4 | 2 | 1 |
| 1.5 Business continuity management | 1.5.1 to 1.5.5 | 3 | 1 |
| 2.1 Cybersecurity training | 2.1.1 to 2.1.4 | 2 | 1 |
| 2.2 Cybersecurity awareness | 2.2.1, 2.2.2 | 1 | 0 |
| 3.1 Asset management | 3.1.1 to 3.1.5 | 5 | 1 |
| 3.2 Access control | 3.2.1 to 3.2.6 | 4 | 2 |
| 3.3 Vulnerability management and penetration testing | 3.3.1 to 3.3.5 | 4 | 2 |
| 3.4 Encryption | 3.4.1 | 1 | 0 |
| 3.5 Physical security | 3.5.1 to 3.5.3 | 3 | 1 |
| 4.1 Log management | 4.1.1 to 4.1.4 | 4 | 1 |
| 4.2 Incident management | 4.2.1 to 4.2.9 | 6 | 2 |
| 5.1 Third-party cybersecurity | 5.1.1 to 5.1.3 | 3 | 2 |
| 5.2 Cloud cybersecurity | 5.2.1, 5.2.2 | 1 | 0 |
| 6 Cybersecurity for OT and IoT | 6.1 to 6.6 | 6 | 6 |
| 7 Internal and external audit | 7.1 to 7.4 | 3 | 1 |

Left out, because they do not reach OT: 3.2.7 (email filtering and DMARC), 3.4.2 (encryption key management), 3.6.1 to 3.6.3 (social media accounts), and 5.2.3 and 5.2.4 (encryption and logs of cloud storage).

Not included: the NCSC CNI Cybersecurity Controls and the sector controls, because no public copy was available when the source was last checked.

### Scoring

Scoring works as in the NIS2 Self-Assessment, with 24 check questions. Where a check asks about a date, the window follows the control: three months for vulnerability assessments (control 3.3.1) and 12 months elsewhere, including the yearly penetration test (3.3.4) and internal audit (7.3).

### Sources

| Source | Reference and version | Publisher | Date | Last checked |
|---|---|---|---|---|
| [Baseline Cybersecurity Controls](https://www.ncsc.gov.bh/assets/images/baseline_cybersecurity_controls_v1_80828fdb7d.pdf), primary source | NCSC-CP-D22-0001, published as version 1; the cover reads Draft v 0.2 | National Cyber Security Center (NCSC), Ministry of Interior, Kingdom of Bahrain | January 2022 | 7 December 2026 |
| [IEC 62443 series](https://webstore.iec.ch/), cross-references | | International Electrotechnical Commission (IEC) | | |

The controls are mandatory for entities in the Critical National Infrastructure (CNI) sectors, and other entities are encouraged to follow them. Every question cites the control it comes from. The controls come from the Government of Bahrain and IEC 62443 is an international standard; no vendor or consultancy material is used. The tool shows the same source details on its Help page and in the PDF report.

### Report and saving

The same as the NIS2 Self-Assessment. The scope fields on the **Setup** page are the entity type (CNI entity or other entity) and the CNI sector.

### Try it

Open `bahrain-baseline-self-assessment.html`, go to **Setup** and click **Load** on *Example answers*: a made-up set of answers for a fictional site.

## Saudi OTCC Self-Assessment

### What it covers

Questions on the Operational Technology Cybersecurity Controls (OTCC-1:2022) of the National Cybersecurity Authority (NCA) of Saudi Arabia, for the OT environment of one facility, in 23 areas that follow the subdomains of the standard. The 84 questions cover all 150 controls and subcontrols that carry a level. Where a question covers several controls, they all apply at the same levels.

### Facility levels

The OTCC assigns every control to one or more facility levels, and a facility applies the controls of its own level. Choose the level on the **Setup** page first: only the questions of that level are shown and scored. Without a level, the module uses L1, the strictest level, and the report says so.

| Level | Criticality of the facility | Controls and subcontrols | Questions |
|---|---|---|---|
| L1 | High | 150, including those of L2 and L3 | 84 |
| L2 | Moderate | 120, including those of L3 | 66 |
| L3 | Low | 60 | 37 |

The level comes from the NCA Facility Level Identification Tool, and a facility takes the level of its most critical system. The level also sets how often vulnerability assessments and penetration tests are needed (every 3, 6 or 12 months at L1, L2 or L3), and the check questions for those two use the window of the chosen level.

The levels were read from the marks printed against each control in the official PDF and checked page by page; they are in [`tests/data/otcc_levels.json`](tests/data/otcc_levels.json) with the hash of the PDF. The marks add up to 150, 120 and 60, while Table 1 of the OTCC gives 151, 117 and 56. The module follows the marks.

### Areas

| Area | Controls | Questions at L1 / L2 / L3 | Check questions |
|---|---|---|---|
| 1-1 Cybersecurity policies and procedures | 1-1-1 to 1-1-3 | 2 / 2 / 2 | 1 |
| 1-2 Cybersecurity roles and responsibilities | 1-2-1 | 2 / 2 / 1 | 1 |
| 1-3 Cybersecurity risk management | 1-3-1 | 4 / 3 / 3 | 3 |
| 1-4 Cybersecurity in ICS project management | 1-4-1, 1-4-2 | 2 / 2 / 1 | 1 |
| 1-5 Cybersecurity in change management | 1-5-1 to 1-5-4 | 3 / 3 / 1 | 0 |
| 1-6 Periodical cybersecurity review and audit | 1-6-1, 1-6-2 | 3 / 3 / 2 | 3 |
| 1-7 Cybersecurity in human resources | 1-7-1 | 1 / 1 / 0 | 1 |
| 1-8 Cybersecurity awareness and training | 1-8-1, 1-8-2 | 3 / 3 / 1 | 0 |
| 2-1 Asset management | 2-1-1 | 3 / 2 / 1 | 1 |
| 2-2 Identity and access management | 2-2-1 | 7 / 4 / 1 | 3 |
| 2-3 System and processing facilities protection | 2-3-1 | 9 / 7 / 2 | 3 |
| 2-4 Networks security management | 2-4-1 | 9 / 8 / 5 | 2 |
| 2-5 Mobile devices security | 2-5-1 | 2 / 1 / 0 | 0 |
| 2-6 Data and information protection | 2-6-1 | 3 / 2 / 1 | 0 |
| 2-7 Cryptography | 2-7-1 | 1 / 1 / 1 | 0 |
| 2-8 Backup and recovery management | 2-8-1 | 2 / 2 / 2 | 1 |
| 2-9 Vulnerabilities management | 2-9-1 | 2 / 1 / 1 | 1 |
| 2-10 Penetration testing | 2-10-1, 2-10-2 | 2 / 1 / 1 | 1 |
| 2-11 Cybersecurity event logs and monitoring management | 2-11-1 | 5 / 3 / 2 | 1 |
| 2-12 Cybersecurity incident and threat management | 2-12-1 | 6 / 4 / 3 | 1 |
| 2-13 Physical security | 2-13-1 | 6 / 5 / 3 | 0 |
| 3-1 Cybersecurity resilience aspects of business continuity management | 3-1-1 | 4 / 4 / 2 | 1 |
| 4-1 Third-party cybersecurity | 4-1-1 | 3 / 2 / 1 | 1 |

Most subdomains end with a control that asks for its requirements to be reviewed and their effectiveness measured. These 17 controls apply at L1 and L2 and are asked as one question, REV, in area 1-6. The review control for penetration testing (2-10-2) applies at L1 only and is part of a question in area 2-10.

### Scoring

Scoring works as in the NIS2 Self-Assessment, with 26 check questions, counting only the questions of the chosen level. Where a check asks about a date, the window follows the control: vulnerability assessments and penetration tests every 3, 6 or 12 months at L1, L2 or L3 (controls 2-9-1-3 and 2-10-1-3), the independent review every three years (1-6-2), and 12 months elsewhere.

### Sources

| Source | Reference and version | Publisher | Date | Last checked |
|---|---|---|---|---|
| [Operational Technology Cybersecurity Controls](https://cdn.nca.gov.sa/ar/otcc_en.pdf), primary source | OTCC-1:2022, version 1 of 2022, English text; the Arabic text is binding | National Cybersecurity Authority (NCA), Kingdom of Saudi Arabia | 2022, PDF dated 31 March 2022 | 14 December 2026 |
| [OTCC Methodology and Mapping Annex](https://nca.gov.sa/en/regulatory-documents/controls-list/otcc/), facility levels | OTCCMM-1:2022 | National Cybersecurity Authority (NCA) | 2022 | 14 December 2026 |
| [Essential Cybersecurity Controls](https://nca.gov.sa/en/regulatory-documents/controls-list/ecc/), prerequisite, not assessed | ECC-2:2024; the OTCC refers to the numbering of ECC-1:2018 | National Cybersecurity Authority (NCA) | 2024 | 14 December 2026 |
| [IEC 62443 series](https://webstore.iec.ch/), cross-references | | International Electrotechnical Commission (IEC) | | |

The OTCC extends the Essential Cybersecurity Controls (ECC), and compliance with the ECC is a mandatory prerequisite; this module does not assess the ECC. It is not the NCA Assessment and Compliance Tool. The controls come from the Government of Saudi Arabia and IEC 62443 is an international standard; no vendor or consultancy material is used. The tool shows the same source details on its Help page and in the PDF report.

### Report and saving

The same as the NIS2 Self-Assessment. The scope fields on the **Setup** page are the facility level and the organisation type. The report shows the level on the cover and in the summary, and the CSV lists the levels of each question.

### Try it

Open `saudi-otcc-self-assessment.html`, go to **Setup** and click **Load** on *Example answers*: a made-up set of answers for a fictional facility. Change the facility level to see the questions and the score change.

## OT Security Barriers Self-Assessment

### What it covers

50 questions on 13 security barriers for the OT environment of a site, from governance and policy to backup and restore. The barriers and questions are written for this module and are not tied to a country or a regulation, so the module suits a first baseline, a comparison between sites, or a site where no national OT framework applies. Physical security, change management, training and the security of safety instrumented systems are covered inside the barriers.

| Area (barrier) | NIST SP 800-82r3 sections | Questions | Check questions |
|---|---|---|---|
| 1 Governance and policy | 6.1.2, 6.2.2 | 4 | 3 |
| 2 Risk management | 4.1, 6.1.3, 6.1.4 | 3 | 2 |
| 3 Asset inventory | 6.1.1 | 4 | 2 |
| 4 Network segmentation and boundary protection | 5.2.3, 6.2.9 | 5 | 3 |
| 5 Remote access | 6.2.10 | 4 | 3 |
| 6 Accounts, passwords and privileges | 6.2.1 | 4 | 2 |
| 7 System hardening | 5.2.2, 6.2.4, 6.2.6 | 4 | 2 |
| 8 Patching and vulnerability management | 6.2.11, 6.1.3 | 4 | 2 |
| 9 Malware protection and removable media | 5.2.5, 6.2.7, 6.3.2 | 3 | 2 |
| 10 Logging and monitoring | 6.2.12, 6.3.1, 6.3.2 | 4 | 2 |
| 11 Incident response | 6.4.1 to 6.4.5 | 4 | 2 |
| 12 Third parties and suppliers | 4.2.1, 6.1.5, 6.2.5 | 3 | 1 |
| 13 Backup and restore | 6.2.4, 6.5.1 | 4 | 3 |

Each question cites the sections of NIST SP 800-82r3, the goals of CISA CPG 2.0 by title, and IEC 62443 by part and requirement number, where you can read more. 14 questions are marked as key measures.

### Scoring

Scoring works as in the NIS2 Self-Assessment, with 29 check questions. Where a check asks about a date, the window is 12 months, two years for the review of the policy, and three months for the offline copy of the backups. These windows are common practice chosen for this module; the references do not set them.

### Sources

| Source | Reference and version | Publisher | Date | Last checked |
|---|---|---|---|---|
| [Guide to Operational Technology (OT) Security](https://csrc.nist.gov/pubs/sp/800/82/r3/final), cited by section | NIST SP 800-82r3 | National Institute of Standards and Technology (NIST), United States | September 2023 | 14 December 2026 |
| [Cross-Sector Cybersecurity Performance Goals](https://www.cisa.gov/resources-tools/resources/cpg-20-report), cited by goal title | CPG 2.0, which replaces version 1.0.1 of March 2023 | Cybersecurity and Infrastructure Security Agency (CISA), United States | 11 December 2025 | 14 December 2026 |
| [IEC 62443 series](https://webstore.iec.ch/), cited by part and requirement number | Parts 2-1 (edition 2, 2024), 2-3, 2-4, 3-2 and 3-3 | International Electrotechnical Commission (IEC) | | 14 December 2026 |

Two of the three references are United States government publications. They are free and widely used, but their wording, priorities and examples reflect US practice and US policy for critical infrastructure. IEC 62443 is an international standard, developed through the IEC by national committees from many countries; only part and requirement numbers are cited, and the questions are written in our own words. The links from questions to CPG goals and IEC 62443 requirements are our own and are not endorsed by NIST, CISA or the IEC. No vendor or consultancy material is used. Where a national framework applies, such as NIS2 in the EU or the controls of a national cyber authority, that framework comes first.

### Report and saving

The same as the NIS2 Self-Assessment. The scope fields on the **Setup** page are the sector and whether the site has safety instrumented systems. The PDF report and the CSV export list the three references.

### Try it

Open `ot-barriers-self-assessment.html`, go to **Setup** and click **Load** on *Example answers*: a made-up set of answers for a fictional site.

## Privacy

- Files and answers are read and analysed inside your browser and are never transmitted.
- Each page has a Content Security Policy that blocks all network connections (`connect-src 'none'`). You can confirm this in your browser's developer tools.
- Only the day/night mode choice is stored in the browser, plus the baseline in GPO Review. The self-assessments store answers only when you switch on *Keep answers in this browser*.

## Limitations

These are static reviews of configuration text. They do not test reachability, routing, NAT, the traffic that actually flows or the devices connected to a port. Results support, but do not replace, review by an engineer who knows the site and its zone and conduit model.

The self-assessments are based on the answers given. They are not an audit, a certification or legal advice, and they do not decide whether NIS2, the Bahrain controls or the Saudi OTCC apply to you or whether you comply. The OT Security Barriers Self-Assessment does not show compliance with any law, regulation or standard, including IEC 62443. The Saudi OTCC Self-Assessment does not set the facility level. They do not represent approval by any regulator.

Provided as-is, without warranty.

## Building from source

`firewall-review.html`, `switch-review.html`, `gpo-review.html`, `nis2-self-assessment.html`, `bahrain-baseline-self-assessment.html`, `saudi-otcc-self-assessment.html` and `ot-barriers-self-assessment.html` in the repository root are generated. To change a tool, edit its files under `src/<tool>/` and rebuild all tools, or one:

```
python3 build.py
python3 build.py switch-review
```

`src/<tool>/template.html` holds the page, `styles.css` the styling, `js/*.js` the code (concatenated in file-name order) and `vendor/*.js` third-party libraries, all inlined into one file. After a rebuild, update `SHA256SUMS.txt` before publishing a release.

To check the analysis after a change (needs Python Playwright):

- `python3 tests/test_checks.py` runs the firewall samples in `tests/configs/` (FortiGate full and compact, Cisco ASA, Cisco IOS-XE and PAN-OS) and compares every check with `tests/configs/expected.json`.
- `python3 tests/test_switch_checks.py` runs the switch samples in `tests/configs/switch/` (Cisco IOS-XE and IOS, a Cisco router, Arista EOS, Junos in both formats, NX-OS and Aruba) and compares every check with `tests/configs/switch/expected.json`.
- `python3 tests/test_gpo_checks.py` runs the Group Policy samples in `tests/configs/gpo/` (gpresult reports in UTF-16 and UTF-8, with basic and advanced audit policy, without administrator rights and in German; GPMC reports that are linked, not linked and disabled; an unrelated page) and compares every setting with `tests/configs/gpo/expected.json`, also after baseline changes.
- `python3 tests/test_self_assessments.py` checks the four question banks (NIS2: 45 questions, 20 checks, 15 areas; Bahrain Baseline: 55 questions, 24 checks, 18 areas; Saudi OTCC: 84 questions, 26 checks, 23 areas; OT Security Barriers: 50 questions, 29 checks, 13 areas), their sources, the scoring rules, the example answers and the filter that is applied to a saved answers file. For the Saudi OTCC it also checks that every control is covered once at the levels in `tests/data/otcc_levels.json`, the questions per level, and the assessment windows per level.

## Questions and ideas

A result that looks wrong, a firewall, switch or report you would like supported, a self-assessment question that reads unclearly, or an idea for a new check? Get in touch through the Plant Defence website: [plantdefence.net](https://plantdefence.net). Please don't send configuration files. Describe the problem, or share a short excerpt with addresses and names removed.

## Changes

See [CHANGELOG.md](CHANGELOG.md).

## Third-party software

See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
