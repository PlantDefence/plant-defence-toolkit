"""Run every GPO sample report through gpo-review.html and compare each setting with expected.json.

Reads the files as raw bytes, so the UTF-16 decoding is tested too.
Needs Python Playwright (pip install playwright; playwright install chromium)."""
import base64, json, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
CHROME = pathlib.Path("/usr/bin/google-chrome")
CFG = ROOT / "tests" / "configs" / "gpo"
HTML = next(p for p in (ROOT / "gpo-review.html", ROOT / "dist" / "gpo-review.html") if p.exists())
spec = json.loads((CFG / "expected.json").read_text())
RUN = """([name, b64, change]) => {
  const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const rep = parseGpoReport(gpoDecode(bytes.buffer), name);
  const base = gpoDefaultBaseline();
  Object.entries(change || {}).forEach(([k, v]) => { base[k] = v; });
  return { kind: rep.kind, system: rep.system, rows: gpoEvaluate(rep, base).map(r => [r.id, r.status, r.actual, r.detail]) };
}"""
fails = 0
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=str(CHROME)) if CHROME.exists() else p.chromium.launch()
    pg = b.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(HTML.as_uri())
    for name, exp in spec["files"].items():
        res = pg.evaluate(RUN, [name, base64.b64encode((CFG / name).read_bytes()).decode(), None])
        print(f"\n=== {name}: {res['kind']} / {res['system']}")
        for k in ("kind", "system"):
            if res[k] != exp[k]: print(f"  !! {k}: got {res[k]!r}, expected {exp[k]!r}"); fails += 1
        for sid, st, actual, det in res["rows"]:
            want = exp.get(sid); mark = "  " if want == st else "!!"
            if want != st: fails += 1
            print(f"  {mark} {sid:13s} {st:5s} (want {want}) {actual or '-'} | {det}")
    print("\n=== baseline changes")
    for case in spec["baseline_cases"]:
        res = pg.evaluate(RUN, [case["file"], base64.b64encode((CFG / case["file"]).read_bytes()).decode(), case["change"]])
        got = {sid: st for sid, st, _, _ in res["rows"]}
        for sid, want in case["expect"].items():
            ok = got.get(sid) == want
            if not ok: fails += 1
            print(f"  {'  ' if ok else '!!'} {case['file']} {sid}: {got.get(sid)} (want {want})")
    print("\npage errors:", errs)
    fails += len(errs)
    b.close()
print("\nMISMATCHES:", fails)
sys.exit(1 if fails else 0)
