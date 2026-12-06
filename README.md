# Plant Defence Toolkit

Free OT security tools that run entirely on your own machine. Each tool is a single HTML file you open in your browser: no installation, no server, no uploads.

## Tools

| Tool | File | What it does |
|---|---|---|
| Firewall Review | [`firewall-review.html`](firewall-review.html) | Reviews firewall configurations for permissive rules, insecure management access, weak authentication and missing logging. Exports CSV and a PDF report. |
| Switch Review | [`switch-review.html`](switch-review.html) | Reviews managed switch configurations for insecure management access, weak password settings, SNMP v1/v2c, VLAN 1 use, time synchronisation and logging. Exports CSV and a PDF report. |

## Download and run offline

These tools are meant to run on your own machine, not on a website. Firewall and switch configurations contain sensitive information, so nothing here asks you to upload them anywhere.

1. Download the tool you need (`firewall-review.html` or `switch-review.html`) from the latest release on the **Releases** page (on the right of this repository).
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

## Privacy

- Files are read and analysed inside your browser and are never transmitted.
- Each page has a Content Security Policy that blocks all network connections (`connect-src 'none'`). You can confirm this in your browser's developer tools.
- Only the day/night mode choice is stored in the browser.

## Limitations

These are static reviews of configuration text. They do not test reachability, routing, NAT, the traffic that actually flows or the devices connected to a port. Results support, but do not replace, review by an engineer who knows the site and its zone and conduit model. Provided as-is, without warranty.

## Building from source

`firewall-review.html` and `switch-review.html` in the repository root are generated. To change a tool, edit its files under `src/<tool>/` and rebuild all tools, or one:

```
python3 build.py
python3 build.py switch-review
```

`src/<tool>/template.html` holds the page, `styles.css` the styling, `js/*.js` the code (concatenated in file-name order) and `vendor/*.js` third-party libraries, all inlined into one file. After a rebuild, update `SHA256SUMS.txt` before publishing a release.

To check the analysis after a change (needs Python Playwright):

- `python3 tests/test_checks.py` runs the firewall samples in `tests/configs/` (FortiGate full and compact, Cisco ASA, Cisco IOS-XE and PAN-OS) and compares every check with `tests/configs/expected.json`.
- `python3 tests/test_switch_checks.py` runs the switch samples in `tests/configs/switch/` (Cisco IOS-XE and IOS, a Cisco router, Arista EOS, Junos in both formats, NX-OS and Aruba) and compares every check with `tests/configs/switch/expected.json`.

## Questions and ideas

A result that looks wrong, a firewall or switch you would like supported, or an idea for a new check? Get in touch through the Plant Defence website: [plantdefence.net](https://plantdefence.net). Please don't send configuration files. Describe the problem, or share a short excerpt with addresses and names removed.

## Changes

See [CHANGELOG.md](CHANGELOG.md).

## Third-party software

See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
