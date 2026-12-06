"""Run every switch test config through switch-review.html and compare each check with expected.json.

Needs Python Playwright (pip install playwright; playwright install chromium)."""
import json, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
CHROME = pathlib.Path("/usr/bin/google-chrome")
CFG = ROOT / "tests" / "configs" / "switch"
HTML = next(p for p in (ROOT / "switch-review.html", ROOT / "dist" / "switch-review.html") if p.exists())
expected = json.loads((CFG / "expected.json").read_text())
fails = 0
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=str(CHROME)) if CHROME.exists() else p.chromium.launch()
    pg = b.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(HTML.as_uri())
    for name, exp in expected.items():
        text = (CFG / name).read_text()
        res = pg.evaluate("""([n, t]) => { const a = auditSwitchConfig(n, t);
          return { vendor: a.vendor, hostname: a.hostname, model: a.model, version: a.version, note: a.diag.note,
                   results: a.results.map(r => [r.id, r.status, r.detail]) }; }""", [name, text])
        print(f"\n=== {name}: {res['vendor']} / {res['hostname']} / {res['model'] or '-'} / {res['version'] or '-'}")
        print("    diag:", res["note"])
        for k in ("vendor", "hostname", "model", "version"):
            if res[k] != exp[k]: print(f"  !! {k}: got {res[k]!r}, expected {exp[k]!r}"); fails += 1
        got = {cid for cid, _, _ in res["results"]}
        want = {k for k in exp if k.startswith("sw-")}
        if got != want: print(f"  !! check list differs: missing {sorted(want - got)}, extra {sorted(got - want)}"); fails += 1
        for cid, st, det in res["results"]:
            want = exp.get(cid)
            mark = "  " if want == st else "!!"
            if want != st: fails += 1
            print(f"  {mark} {cid:16s} {st:5s} (want {want}) {det}")
    print("\npage errors:", errs)
    fails += len(errs)
    b.close()
print("\nMISMATCHES:", fails)
sys.exit(1 if fails else 0)
