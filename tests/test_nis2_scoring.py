"""Check the NIS2 self-assessment question bank, the scoring rules and the saved-file filter in nis2-self-assessment.html.

Needs Python Playwright (pip install playwright; playwright install chromium)."""
import json, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
CHROME = pathlib.Path("/usr/bin/google-chrome")
HTML = next(p for p in (ROOT / "nis2-self-assessment.html", ROOT / "dist" / "nis2-self-assessment.html") if p.exists())

# Each case: answers for one question, then the expected state and score.
CASES = [
    ("6.3", {"a": "yes"}, "unverified", 0.5),
    ("6.3", {"a": "yes", "c": "recent"}, "verified", 1),
    ("6.3", {"a": "yes", "c": "older"}, "unverified", 0.5),
    ("6.3", {"a": "yes", "c": "never"}, "unverified", 0.5),
    ("6.3", {"a": "partly"}, "partly", 0.5),
    ("6.3", {"a": "no"}, "no", 0),
    ("6.3", {"a": "na"}, "na", None),
    ("6.3", {}, "open", None),
    ("1.1", {"a": "yes"}, "yes", 1),
    ("13.1", {"a": "yes", "c": "none"}, "verified", 1),
    ("13.1", {"a": "yes", "c": "some"}, "unverified", 0.5),
]
fails = 0
def check(label, got, want):
    global fails
    ok = got == want
    if not ok: fails += 1
    print(f"  {'  ' if ok else '!!'} {label}: {got!r} (want {want!r})")

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=str(CHROME)) if CHROME.exists() else p.chromium.launch()
    pg = b.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(HTML.as_uri())

    print("=== question bank")
    bank = pg.evaluate("""() => ({ areas: NIS2_AREAS.length, questions: NIS2_QUESTIONS.length,
      checks: NIS2_QUESTIONS.filter(q => q.check).length,
      perArea: NIS2_AREAS.map(a => NIS2_QUESTIONS.filter(q => q.area === a.id).length),
      everyCheckCanPass: NIS2_QUESTIONS.filter(q => q.check).every(q => q.check.options.some(o => o.ok)),
      missing: NIS2_QUESTIONS.filter(q => !q.q || !q.help || !q.action || !q.art || !q.title).map(q => q.id) })""")
    check("areas", bank["areas"], 15)
    check("questions", bank["questions"], 45)
    check("check questions", bank["checks"], 20)
    check("questions per area", bank["perArea"], [2, 3, 2, 4, 3, 3, 4, 3, 3, 3, 2, 4, 3, 4, 2])
    check("every check has a passing option", bank["everyCheckCanPass"], True)
    check("questions with missing text", bank["missing"], [])

    print("=== scoring rules")
    for qid, ans, state, score in CASES:
        got = pg.evaluate("([id, a]) => { State.answers = { [id]: a }; const r = nis2Result(Q_BY_ID[id]); return [r.state, r.score]; }", [qid, ans])
        check(f"{qid} {json.dumps(ans)}", got, [state, score])

    print("=== example answers")
    ex = pg.evaluate("""() => { State.answers = JSON.parse(JSON.stringify(EXAMPLE_ANSWERS)); const s = nis2Summary();
      return { overall: Math.round(s.overall * 1000) / 1000, answered: s.answered, yes: s.yes, verified: s.verified,
        unverified: s.unverified, partly: s.partly, no: s.no, na: s.na,
        area14: Math.round(s.areas[13].score * 1000) / 1000, firstGaps: nis2Gaps(s).slice(0, 3).map(g => g.q.id) }; }""")
    check("overall", ex["overall"], 0.539)
    check("counts", [ex[k] for k in ("answered", "yes", "verified", "unverified", "partly", "no", "na")], [45, 10, 3, 11, 15, 8, 1])
    check("area 14 leaves N/A out", ex["area14"], 0.333)
    check("largest gaps first (No, key measure first)", ex["firstGaps"], ["6.2", "4.2", "5.2"])

    print("=== saved file filter")
    got = pg.evaluate("""() => { applySnapshot({ tool: SAVE_TOOL_ID, answers: { '1.1': { a: 'maybe' }, '99.9': { a: 'yes' },
      '6.3': { a: 'yes', c: 'bogus' }, '2.1': { a: 'yes', c: 'recent', e: 'x'.repeat(500) } },
      scope: { entityType: 'Other', memberState: 'Atlantis' } });
      return { ids: Object.keys(State.answers).sort(), c63: State.answers['6.3'].c || null, ev: State.answers['2.1'].e.length,
        scope: [State.scope.entityType, State.scope.memberState] }; }""")
    check("unknown questions and answers dropped", got["ids"], ["2.1", "6.3"])
    check("unknown check option dropped", got["c63"], None)
    check("evidence capped at 200 characters", got["ev"], 200)
    check("unknown scope values dropped", got["scope"], ["", ""])
    rejected = pg.evaluate("() => { try { applySnapshot({ tool: 'other', answers: {} }); return false; } catch (e) { return true; } }")
    check("file from another tool rejected", rejected, True)

    print("\npage errors:", errs)
    fails += len(errs)
    b.close()
print("\nMISMATCHES:", fails)
sys.exit(1 if fails else 0)
