# Plant Defence Toolkit

Free OT security tools that run entirely on your own machine. Each tool is a single HTML file you open in your browser: no installation, no server, no uploads.

## Tools

| Tool | File | What it does |
|---|---|---|
| Firewall Review | [`firewall-review.html`](firewall-review.html) | Reviews firewall configurations for permissive rules, insecure management access, weak authentication and missing logging. Exports CSV and a PDF report. |

## Download and run offline

These tools are meant to run on your own machine, not on a website. Firewall configurations contain sensitive information, so nothing here asks you to upload them anywhere.

1. Download `firewall-review.html` from the latest release on the **Releases** page (on the right of this repository).
2. Check that the file has not been altered. Compare its SHA-256 hash with the value in `SHA256SUMS.txt` from the same release:
   - Windows PowerShell: `Get-FileHash .\firewall-review.html -Algorithm SHA256`
   - Windows command prompt: `certutil -hashfile firewall-review.html SHA256`
   - macOS / Linux: `shasum -a 256 firewall-review.html`
3. Copy it to the machine you want to use (an offline engineering workstation is fine) and open it in Chrome or Edge.

The file needs nothing else: the PDF library and all styling are built in, and it makes no network connections.

## Firewall Review

### Supported firewalls

| Vendor | Support | Export to upload |
|---|---|---|
| Fortinet FortiGate (FortiOS) | Supported | `show full-configuration` (.conf / .txt), including VDOM configurations |
| Palo Alto Networks (PAN-OS) | Supported | XML configuration export from the firewall or Panorama (.xml) |
| Cisco ASA | Best effort | `show running-config` plus `show access-list` (.txt / .cfg) |
| Cisco IOS / IOS-XE | Best effort | `show running-config` plus `show access-lists` (.txt / .cfg) |
| Check Point, Juniper SRX, Sophos, SonicWall, WatchGuard, others | Not supported yet | Files are listed, but every check shows N/A |

Address and service objects and groups are resolved before rules are judged, so a group that contains `all`, a `/8` network object or a `1024-65535` service is reported. Cisco ACLs are assessed only when they are applied to traffic (`access-group` / `ip access-group`); VPN, NAT and other selector ACLs are left out. The Cisco parsers are marked best effort because they have been tested on sample exports, not yet on a wide range of real ones.

**Hit counts** (for the unused-rule check): on FortiGate, append the output of `diagnose firewall iprope show 100004` to the configuration file; on Cisco, include `show access-list` (ASA) or `show access-lists` (IOS) output in the same file. PAN-OS XML exports carry no hit counts.

### Checks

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
| Unused rules (zero hits) | Info | Permit rules with zero hits since the counters were reset. Needs hit counts in the file. |

### Try it

Open the file, go to **Data Sources** and click **Load** on *Demo Configurations*. The demo files are synthetic: invented names and private or documentation IP ranges.

## Privacy

- Files are read and analysed inside your browser and are never transmitted.
- Each page has a Content Security Policy that blocks all network connections (`connect-src 'none'`). You can confirm this in your browser's developer tools.
- Only the day/night mode choice is stored in the browser.

## Limitations

This is a static review of configuration text. It does not test reachability, routing, NAT or the traffic that actually flows. Results support, but do not replace, review by an engineer who knows the site and its zone and conduit model. Provided as-is, without warranty.

## Building from source

`firewall-review.html` in the repository root is generated. To change a tool, edit its files under `src/<tool>/` and rebuild:

```
python3 build.py
```

`src/<tool>/template.html` holds the page, `styles.css` the styling, `js/*.js` the code (concatenated in file-name order) and `vendor/*.js` third-party libraries, all inlined into one file. After a rebuild, update `SHA256SUMS.txt` before publishing a release.

To check the analysis after a change, run `python3 tests/test_checks.py` (needs Python Playwright). It runs the sample configurations in `tests/configs/` (FortiGate full and compact, Cisco ASA, Cisco IOS-XE and PAN-OS) and compares every check with `tests/configs/expected.json`.

## Questions and ideas

A result that looks wrong, a firewall you would like supported, or an idea for a new check? Get in touch through the Plant Defence website: [plantdefence.net](https://plantdefence.net). Please don't send configuration files. Describe the problem, or share a short excerpt with addresses and names removed.

## Changes

See [CHANGELOG.md](CHANGELOG.md).

## Third-party software

See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## Licence

The code is released under the MIT licence (see LICENSE). The Plant Defence name and logo are not covered by this licence.
