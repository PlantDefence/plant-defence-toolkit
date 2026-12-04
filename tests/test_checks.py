"""Run every test config through firewall-review.html and compare each check with expected.json.

Needs Python Playwright (pip install playwright; playwright install chromium)."""
import json, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
CHROME = pathlib.Path("/usr/bin/google-chrome")
CFG = ROOT / "tests" / "configs"
expected = json.loads((CFG / "expected.json").read_text())
fails = 0
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=str(CHROME)) if CHROME.exists() else p.chromium.launch()
    pg = b.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto((ROOT / "firewall-review.html").as_uri())
    for name, exp in expected.items():
        text = (CFG / name).read_text()
        res = pg.evaluate("""([n, t]) => { const a = auditFirewallConfig(n, t);
          return { vendor: a.vendor, hostname: a.hostname, rules: a.rules.length, note: a.diag.note,
                   hits: Object.fromEntries(a.rules.filter(r => r.hitcnt != null).map(r => [r.acl === 'policy' ? String(r.line) : r.acl + '/' + r.line, r.hitcnt])),
                   results: a.results.map(r => [r.id, r.status, r.detail]) }; }""", [name, text])
        print(f"\n=== {name}: {res['vendor']} / {res['hostname']} / {res['rules']} rules")
        print("    diag:", res["note"])
        for k in ("vendor", "hostname", "rules"):
            if res[k] != exp[k]: print(f"  !! {k}: got {res[k]!r}, expected {exp[k]!r}"); fails += 1
        if "hits" in exp:
            for k, v in exp["hits"].items():
                if res["hits"].get(k) != v: print(f"  !! hits[{k}]: got {res['hits'].get(k)!r}, expected {v}"); fails += 1
        for cid, st, det in res["results"]:
            want = exp.get(cid)
            mark = "  " if want == st else "!!"
            if want != st: fails += 1
            print(f"  {mark} {cid:20s} {st:5s} (want {want}) {det}")
    print("\npage errors:", errs)
    b.close()
print("\nMISMATCHES:", fails)
sys.exit(1 if fails else 0)
