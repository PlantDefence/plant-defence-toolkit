# Changelog

## OT Security Barriers Self-Assessment 1.0 (2026-12-14)

- First version. Generic self-assessment of the OT environment of a site against 13 security barriers, from governance and policy to backup and restore: 50 questions, one area per barrier. Not tied to a country or regulation.
- 29 questions have a check question after Yes. Where a check asks about a date, the window is 12 months, two years for the review of the policy, and three months for the offline copy of the backups.
- Each question cites NIST SP 800-82r3 by section, CISA CPG 2.0 by goal title and IEC 62443 by part and requirement number only. The questions are written in our own words, and the US origin of two of the references is stated on the Help page, in the PDF report and on the website.
- Scope on the Setup page: sector, and whether the site has safety instrumented systems.
- Same scoring, PDF layout, saving and privacy model as the other self-assessments. It is also built into the Plant Defence website.

## Saudi OTCC Self-Assessment 1.0 (2026-12-14)

- First version. Self-assessment of the OT environment of a facility against the Operational Technology Cybersecurity Controls (OTCC-1:2022) of the National Cybersecurity Authority (NCA) of Saudi Arabia: 84 questions in the 23 subdomains of the standard, covering all 150 controls and subcontrols that carry a level.
- By facility level: choose L1, L2 or L3 on the Setup page and only the questions of that level are shown and scored (84, 66 and 37). Without a level, the module uses L1 and the report says so. The levels were read from the marks in the official PDF; they add up to 150, 120 and 60, while Table 1 of the OTCC gives 151, 117 and 56.
- 26 questions have a check question after Yes. The windows for vulnerability assessments and penetration tests follow the level: every 3, 6 or 12 months at L1, L2 or L3.
- The level is shown on the cover, in the summary and method of the PDF report, and in the CSV export, which also lists the levels of each question.
- Source details (title, reference, publisher, version, date, link and last checked) on the Help page, under the page title, in the CSV export and in the PDF report. The ECC is listed as a prerequisite that is not assessed here.
- Same scoring, PDF layout, saving and privacy model as the other self-assessments. It is also built into the Plant Defence website.

## Bahrain Baseline Self-Assessment 1.0 (2026-12-07)

- First version. Self-assessment of the OT environment of a site against the Baseline Cybersecurity Controls (NCSC-CP-D22-0001, January 2022) of the National Cyber Security Center of the Kingdom of Bahrain: 55 questions in 18 areas that follow the subdomains of the standard.
- Covers 74 of the 81 controls. Left out, because they do not reach OT: 3.2.7, 3.4.2, 3.6.1 to 3.6.3, 5.2.3 and 5.2.4. The CNI Cybersecurity Controls and sector controls are not included, because no public copy was available.
- 24 questions have a check question after Yes. Where a check asks about a date, the window is three months for vulnerability assessments (control 3.3.1) and 12 months elsewhere.
- Scope on the Setup page: entity type (CNI entity or other entity) and CNI sector.
- Source details (title, reference, publisher, version, date, link and last checked) on the Help page, under the page title, in the CSV export and in the PDF report.
- Same scoring, PDF layout, saving and privacy model as the NIS2 Self-Assessment. It is also built into the Plant Defence website.

## NIS2 Self-Assessment 1.0 (2026-12-07)

- First version. Self-assessment of the OT environment of a site against the NIS2 Directive: 45 questions in 15 areas, based on Articles 3, 20, 21, 23, 32 and 33.
- 20 questions have a check question after Yes, such as the date of the last restore test. When the check does not confirm the Yes, it counts as Partly and is shown as Not evidenced.
- Score per area and overall, gaps listed largest first with what to do, and an optional evidence reference for each question.
- Report details and scope (entity type, Member State, sector) on the Setup page. PDF report with a cover, summary, gaps and actions, every answer by area, and the method and sources. CSV export.
- Answers can be saved to a JSON file and opened again. Keeping them in the browser is optional and off by default.
- Sources: the NIS2 Directive, with the Annex of Implementing Regulation (EU) 2024/2690 and IEC 62443 as guidance. Their details (title, reference, publisher, version, date, link and last checked) are shown on the Help page, under the page title, in the CSV export and in the PDF report.
- Same look, report details, PDF layout and privacy model as the other tools. It is also built into the Plant Defence website, with the same questions, checks, scoring and PDF report.

## GPO Review 1.0 (2026-12-06)

- First version. Compares the password, account lockout and audit policy of Windows systems with a baseline: 16 settings, from minimum password length to audit privilege use.
- Reads gpresult /h reports (effective policy per system, with the GPO that set each value) and GPMC GPO reports, in UTF-16 or UTF-8.
- Baseline page: change any value or switch a setting off. The baseline is saved in the browser and can be exported and imported as a JSON file. The PDF report lists the baseline that was applied.
- A setting that is stricter than the baseline counts as compliant. A setting that Group Policy does not set shows N/A, because the report cannot show its local value.
- gpresult reports without computer settings, GPOs that are disabled or not linked, and basic audit settings that advanced audit policy overrides all show N/A with the reason.
- Same look, report details, PDF report, CSV export and privacy model as the other tools; only the baseline and the day or night mode are kept in the browser.

## Firewall Review 1.3.1 (2026-12-06)

- Removed leftover code and unused styles that were not part of this tool. No change to the checks, the results or the look of the page.
- The PDF report now points to the CSV export when a device has more findings than fit on the page.

## Switch Review 1.0 (2026-12-05)

- First version. Reviews switch configurations with 12 checks: idle timeout, password policy, login banner, Telnet and HTTP, password encryption, SNMP v1/v2c, default VLAN usage, configured VLAN count, NTP, timezone, syslog and log timestamps.
- Cisco IOS and IOS-XE (`show running-config`, with or without `show version` before it), Arista EOS (`show running-config`) and Juniper Junos (`display set`, 7 of 12 checks). Other vendors are recognised and show N/A.
- Each vendor is checked with its own commands, and settings missing from the file are judged by their platform default.
- Shut-down ports, vty lines with `transport input none` and deactivated Junos statements are skipped. Statements in applied Junos groups count.
- Community strings and passwords are never shown in the results.
- Same look, report details, PDF report, CSV export and privacy model as Firewall Review.

## Firewall Review 1.3 (2026-12-04)

- Removed the Unused rules (zero hits) check. Firewall Review now runs 13 checks.
- Hit counts are no longer read. FortiGate files no longer need `diagnose firewall iprope show 100004` output, and Cisco ASA and IOS need only `show running-config`. Files that still contain `show access-list` output are read as before.

## Firewall Review 1.2 (2026-12-04)

Analysis
- Address and service objects and groups are resolved for FortiGate, Cisco and PAN-OS. A group that contains `all`, a network of /16 or wider and a range of 1,000+ ports are now reported.
- FortiGate configurations are read as a tree, so nested blocks (VDOMs, per-interface IPv6, per-admin dashboards) no longer cut a section short.
- FortiGate: a policy without `set action` is a deny (the FortiOS default); `logtraffic utm` without a security profile counts as not logging; settings left at their defaults in `show` are treated as their default values.
- FortiGate: anti-spoofing no longer fails on the default `strict-src-check disable`; tunnel, loopback, down and unaddressed interfaces are not assessed; `asymroute` is reported.
- FortiGate: syslog passes when any syslog or FortiAnalyzer target is enabled (a disabled syslog block no longer hides an enabled FortiAnalyzer).
- Authentication: a server definition alone no longer passes. Administrators must log in through it (FortiGate `remote-auth`/wildcard admin, ASA `aaa authentication ... console`, IOS vty login lists, PAN-OS authentication profile).
- Hit counts from `diagnose firewall iprope show 100004` (FortiGate) and `show access-list` / `show access-lists` (Cisco). New check: Unused rules (zero hits).
- Cisco ASA: `show access-list` expansion lines are not counted twice; only ACLs bound with `access-group` are assessed; `inactive` and `log disable` are honoured; uRPF, management sources, SSH timeout and cipher level use ASA commands. `http server enable` (ASDM over HTTPS) is no longer reported as plain HTTP.
- Cisco IOS: sequence numbers, wildcard masks and object-groups; `exec-timeout 0 0` fails; vty lines without central authentication or an access-class are reported.
- PAN-OS: zone protection must be applied to zones; the management port's own Telnet/HTTP settings and interface management profiles are checked.

Look and feel
- Plant Defence logo in the sidebar, browser tab and PDF report.
- Report details are entered and printed in the order Organisation, Site / station, Reviewer, Document classification. "Assessor" is now "Reviewer".
- The top bar and Help link to plantdefence.net for questions and ideas.
- Plainer page and finding texts. The "100% local" indicator is removed; the Help still explains that nothing leaves the machine.
- Help lists what each check looks at.

## Firewall Review 1.1 (2026-12-03)

- First version.
