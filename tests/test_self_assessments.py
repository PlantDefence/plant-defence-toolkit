"""Check the self-assessment modules: question banks, sources, scoring rules, example answers and the saved-file filter.

Covers nis2-self-assessment.html, bahrain-baseline-self-assessment.html, saudi-otcc-self-assessment.html
and ot-barriers-self-assessment.html.
For the OTCC it also checks the facility levels against tests/data/otcc_levels.json, read from the NCA PDF.
Needs Python Playwright (pip install playwright; playwright install chromium)."""
import json, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
CHROME = pathlib.Path("/usr/bin/google-chrome")

MODULES = {
    "nis2-self-assessment.html": {
        "areas": 15, "questions": 45, "checks": 20,
        "per_area": [2, 3, 2, 4, 3, 3, 4, 3, 3, 3, 2, 4, 3, 4, 2],
        "cases": [("6.3", {"a": "yes"}, "unverified", 0.5), ("6.3", {"a": "yes", "c": "recent"}, "verified", 1),
                  ("6.3", {"a": "yes", "c": "older"}, "unverified", 0.5), ("6.3", {"a": "partly"}, "partly", 0.5),
                  ("6.3", {"a": "no"}, "no", 0), ("6.3", {"a": "na"}, "na", None), ("6.3", {}, "open", None),
                  ("1.1", {"a": "yes"}, "yes", 1)],
        "example": {"overall": 0.539, "counts": [45, 10, 3, 11, 15, 8, 1], "gaps": ["6.2", "4.2", "5.2"]},
        "scope_bad": {"entityType": "Other", "memberState": "Atlantis"},
    },
    "bahrain-baseline-self-assessment.html": {
        "areas": 18, "questions": 55, "checks": 24,
        "per_area": [1, 2, 4, 2, 3, 2, 1, 5, 4, 4, 1, 3, 4, 6, 3, 1, 6, 3],
        "cases": [("3.3.1", {"a": "yes", "c": "recent"}, "verified", 1), ("3.3.1", {"a": "yes", "c": "older"}, "unverified", 0.5),
                  ("6.5", {"a": "yes", "c": "no"}, "verified", 1), ("6.5", {"a": "yes", "c": "yes"}, "unverified", 0.5),
                  ("6.5", {"a": "partly"}, "partly", 0.5), ("6.5", {"a": "no"}, "no", 0), ("5.2.1", {"a": "na"}, "na", None),
                  ("4.1.2", {"a": "yes"}, "yes", 1)],
        "example": {"overall": 0.542, "counts": [55, 13, 5, 16, 15, 10, 1], "gaps": ["1.3.4", "1.5.4", "2.1.4"]},
        "scope_bad": {"entityType": "Other", "sector": "Space"},
    },
    "saudi-otcc-self-assessment.html": {
        "areas": 23, "questions": 84, "checks": 26,
        "per_area": [2, 2, 4, 2, 3, 3, 1, 3, 3, 7, 9, 9, 2, 3, 1, 2, 2, 2, 5, 6, 6, 4, 3],
        "cases": [("2-2-1-7", {"a": "yes", "c": "all"}, "verified", 1), ("2-2-1-7", {"a": "yes", "c": "some"}, "unverified", 0.5),
                  ("1-3-1-4", {"a": "yes", "c": "approved"}, "verified", 1), ("1-6-2", {"a": "yes", "c": "recent"}, "verified", 1),
                  ("2-4-1-4", {"a": "na"}, "na", None), ("2-12-1-1", {"a": "yes"}, "yes", 1), ("REV", {"a": "partly"}, "partly", 0.5)],
        "example": {"overall": 0.558, "counts": [84, 31, 8, 17, 20, 15, 1], "gaps": ["1-3-1-5", "1-5-3-5", "1-6-2"]},
        "scope_bad": {"level": "L4, very high", "orgType": "Other"},
        "levels": True,
    },
    "ot-barriers-self-assessment.html": {
        "areas": 13, "questions": 50, "checks": 29,
        "per_area": [4, 3, 4, 5, 4, 4, 4, 4, 3, 4, 4, 3, 4],
        "cases": [("13.3", {"a": "yes", "c": "recent"}, "verified", 1), ("13.3", {"a": "yes", "c": "older"}, "unverified", 0.5),
                  ("1.1", {"a": "yes", "c": "recent"}, "verified", 1), ("2.1", {"a": "yes", "c": "outdated"}, "unverified", 0.5),
                  ("4.1", {"a": "yes", "c": "found"}, "unverified", 0.5), ("4.4", {"a": "na"}, "na", None), ("7.2", {"a": "yes"}, "yes", 1),
                  ("6.3", {"a": "partly"}, "partly", 0.5), ("6.3", {"a": "no"}, "no", 0), ("6.3", {}, "open", None)],
        "example": {"overall": 0.522, "counts": [50, 13, 6, 13, 14, 10, 0], "gaps": ["2.2", "3.4", "5.4"]},
        "scope_bad": {"sector": "Space", "sis": "Maybe"},
    },
}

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
    for name, spec in MODULES.items():
        html = next(x for x in (ROOT / name, ROOT / "dist" / name) if x.exists())
        pg.goto(html.as_uri())
        print(f"\n=== {name}")
        bank = pg.evaluate("""() => ({ areas: QB_AREAS.length, questions: QB_QUESTIONS.length,
          checks: QB_QUESTIONS.filter(q => q.check).length,
          perArea: QB_AREAS.map(a => QB_QUESTIONS.filter(q => q.area === a.id).length),
          everyCheckCanPass: QB_QUESTIONS.filter(q => q.check).every(q => q.check.options.some(o => o.ok || (o.okAt && o.okAt.length))),
          missing: QB_QUESTIONS.filter(q => !q.q || !q.help || !q.action || !q.art || !q.title).map(q => q.id),
          source: (s => [!!s.title, /^https:\\/\\//.test(s.url), !!s.date, !!s.checked, !!s.cover])(QB_META.sources[0]) })""")
        check("areas", bank["areas"], spec["areas"])
        check("questions", bank["questions"], spec["questions"])
        check("check questions", bank["checks"], spec["checks"])
        check("questions per area", bank["perArea"], spec["per_area"])
        check("every check has a passing option", bank["everyCheckCanPass"], True)
        check("questions with missing text", bank["missing"], [])
        check("primary source has title, https link, date, last checked, cover text", bank["source"], [True] * 5)
        for qid, ans, state, score in spec["cases"]:
            got = pg.evaluate("([id, a]) => { State.answers = { [id]: a }; const r = qbResult(Q_BY_ID[id]); return [r.state, r.score]; }", [qid, ans])
            check(f"{qid} {json.dumps(ans)}", got, [state, score])
        ex = pg.evaluate("""() => { State.answers = JSON.parse(JSON.stringify(EXAMPLE_ANSWERS)); const s = qbSummary();
          return { overall: Math.round(s.overall * 1000) / 1000, counts: [s.answered, s.yes, s.verified, s.unverified, s.partly, s.no, s.na],
            gaps: qbGaps(s).slice(0, 3).map(g => g.q.id) }; }""")
        check("example overall", ex["overall"], spec["example"]["overall"])
        check("example counts", ex["counts"], spec["example"]["counts"])
        check("largest gaps first", ex["gaps"], spec["example"]["gaps"])
        got = pg.evaluate("""(bad) => { const first = QB_QUESTIONS[0], withCheck = QB_QUESTIONS.find(q => q.check);
          applySnapshot({ tool: SAVE_TOOL_ID, answers: { [first.id]: { a: 'maybe' }, '99.9': { a: 'yes' },
            [withCheck.id]: { a: 'yes', c: 'bogus', e: 'x'.repeat(500) } }, scope: bad });
          return { ids: Object.keys(State.answers), c: State.answers[withCheck.id].c || null, ev: State.answers[withCheck.id].e.length,
            scope: Object.keys(bad).map(k => State.scope[k]) }; }""", spec["scope_bad"])
        check("unknown questions and answers dropped", len(got["ids"]), 1)
        check("unknown check option dropped", got["c"], None)
        check("evidence capped at 200 characters", got["ev"], 200)
        check("unknown scope values dropped", got["scope"], [""] * len(spec["scope_bad"]))
        rejected = pg.evaluate("() => { try { applySnapshot({ tool: 'other', answers: {} }); return false; } catch (e) { return true; } }")
        check("file from another tool rejected", rejected, True)
        if spec.get("levels"):
            fx = json.loads((ROOT / "tests" / "data" / "otcc_levels.json").read_text())["levels"]
            got = pg.evaluate("""(fx) => { const seen = {}, bad = [];
              QB_QUESTIONS.forEach(q => q.covers.forEach(c => {
                if (!fx[c]) bad.push('not in the standard: ' + c);
                else if (fx[c].join() !== q.levels.join()) bad.push(q.id + ' covers ' + c + ' at ' + fx[c].join() + ' but is ' + q.levels.join());
                if (seen[c]) bad.push(c + ' covered twice'); seen[c] = 1; }));
              Object.keys(fx).forEach(c => { if (!seen[c]) bad.push('not covered: ' + c); });
              return bad; }""", fx)
            check("every control covered once, at the levels marked in the standard", got, [])
            got = pg.evaluate("""() => { const opts = QB_META.scope.find(f => f.key === QB_META.levelKey).options;
              const at = v => { State.scope = scopeEmpty(); State.scope.level = v; return [qbQuestions().length, qbAreas().length, levelAssumed()]; };
              return [at(''), at(opts[0]), at(opts[1]), at(opts[2])]; }""")
            check("questions, areas and assumed level at none, L1, L2, L3", got, [[84, 23, True], [84, 23, False], [66, 23, False], [37, 21, False]])
            got = pg.evaluate("""() => { const opts = QB_META.scope.find(f => f.key === QB_META.levelKey).options;
              return ['3m', '6m', '12m', 'older'].map(c => opts.map(v => { State.scope.level = v; State.answers = { '2-9-1-1': { a: 'yes', c } };
                return qbResult(Q_BY_ID['2-9-1-1']).state === 'verified'; })); }""")
            check("assessment window by level (3, 6, 12 months)", got, [[True, True, True], [False, True, True], [False, False, True], [False, False, False]])
            got = pg.evaluate("""() => { const opts = QB_META.scope.find(f => f.key === QB_META.levelKey).options;
              return opts.map(v => { State.scope.level = v; return checkQ(Q_BY_ID['2-10-1-3']); }); }""")
            check("check question names the level window", [g.split('At ')[1] for g in got],
                  ["L1 the standard asks for one every 3 months.", "L2 the standard asks for one every 6 months.", "L3 the standard asks for one every 12 months."])
            got = pg.evaluate("""() => { const opts = QB_META.scope.find(f => f.key === QB_META.levelKey).options;
              return opts.map(v => { State.scope = scopeEmpty(); State.scope.level = v; State.answers = JSON.parse(JSON.stringify(EXAMPLE_ANSWERS));
                const s = qbSummary(); return [Math.round(s.overall * 1000) / 1000, s.total, s.answered]; }); }""")
            check("example at L1, L2, L3", got, [[0.558, 84, 84], [0.623, 66, 66], [0.689, 37, 37]])
    print("\npage errors:", errs)
    fails += len(errs)
    b.close()
print("\nMISMATCHES:", fails)
sys.exit(1 if fails else 0)
